import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { RateLimiter } from "./rate-limit";
import {
  AgendaEntrySchema,
  FitInSchema,
  isMissingColumnError,
  isQueueEnqueueNotFoundError,
  mapCheckinConflict,
  QueueEntrySchema,
  type CheckinOperation,
} from "./client-checkin";
import {
  isWithinOperatingHoursAt,
  resolveSalonTimeZone,
  type OperatingHours,
} from "./salon-timezone";

/**
 * Check-in público via servidor — ORDEM 13 (§5).
 *
 * Antes, a vitrine inseria direto com a chave anônima: qualquer visitante
 * criava entradas falsas na fila, na agenda e nos encaixes pelo console
 * (spam de nomes, sem limite). Agora as três inserções passam por server
 * functions públicas com validação Zod + rate limit de 10/min por IP.
 *
 * Público por desenho: a vitrine permite cliente anônimo (o ClientAuthGate
 * não bloqueia). A proteção é validação + rate limit, nunca sessão.
 * O rate limit é em memória, por processo — mesma limitação documentada
 * da atendente (docs/RATE_LIMIT_AUDIT.md): não é proteção distribuída.
 */
const checkinLimiter = new RateLimiter({ limit: 10, windowMs: 60_000 });

function checkinKey(prefix: string): string {
  const forwarded = getRequestHeaders().get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `${prefix}:${ip}`;
}

function checkLimit(key: string) {
  const check = checkinLimiter.check(key);
  if (!check.allowed) {
    throw new Error("Muitas requisições. Aguarde alguns instantes e tente novamente.");
  }
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface QueueRow {
  id: string;
  name: string;
  phone: string | null;
  position: number;
}

interface FitInRow {
  id: string;
  name: string;
  phone: string;
  referencia: string;
  perfil: string;
  qtd: number;
}

interface AgendaRow {
  id: string;
  name: string;
  phone: string | null;
  scheduled_at: string;
  status: string;
  notified_leave: boolean;
}

interface SalonProfile {
  service_open_hour: number;
  service_close_hour: number;
  service_days: number[] | null;
  timezone?: string | null;
}

/** Perfil singleton com o fuso oficial. Antes da migration candidata a
 * coluna `timezone` não existe: a leitura repete sem ela e o padrão
 * documentado vale (`resolveSalonTimeZone`). */
async function readSalonProfile(
  admin: Awaited<ReturnType<typeof adminClient>>,
): Promise<SalonProfile | null> {
  const withTz = await admin
    .from("chefe_profile")
    .select("service_open_hour,service_close_hour,service_days,timezone" as never)
    .eq("id", 1)
    .maybeSingle();
  if (!withTz.error) {
    return (withTz.data as unknown as SalonProfile | null) ?? null;
  }
  if (!isMissingColumnError(withTz.error, "timezone")) {
    throw new Error(`não foi possível ler a configuração do salão: ${withTz.error.message}`);
  }
  const withoutTz = await admin
    .from("chefe_profile")
    .select("service_open_hour,service_close_hour,service_days")
    .eq("id", 1)
    .maybeSingle();
  if (withoutTz.error) {
    throw new Error(`não foi possível ler a configuração do salão: ${withoutTz.error.message}`);
  }
  return (withoutTz.data as unknown as SalonProfile | null) ?? null;
}

/**
 * Replay idempotente (ORDEM 16 §4): se a chave já existe, devolve a
 * linha original sem duplicar. Antes da migration candidata a coluna
 * não existe — degradação declarada: retorna null e a checagem prévia
 * de duplicidade é a única proteção (duplo clique, não idempotência
 * garantida no banco).
 */
async function findByIdempotencyKey<T>(
  admin: Awaited<ReturnType<typeof adminClient>>,
  table: "chefe_queue" | "chefe_agenda" | "chefe_pendentes",
  key: string | undefined,
  columns: string,
): Promise<T | null> {
  if (!key) return null;
  const { data, error } = await admin
    .from(table)
    .select(columns as never)
    .eq("idempotency_key" as never, key)
    .limit(1)
    .maybeSingle();
  if (error) {
    if (isMissingColumnError(error, "idempotency_key")) return null;
    throw new Error(`não foi possível verificar a solicitação: ${error.message}`);
  }
  return (data as unknown as T | null) ?? null;
}

/** Insert com a chave de idempotência; sem a coluna (pré-migration),
 * repete sem ela. Conflito de unicidade vira mensagem clara. */
async function insertCheckin<T>(
  admin: Awaited<ReturnType<typeof adminClient>>,
  table: "chefe_queue" | "chefe_agenda" | "chefe_pendentes",
  row: Record<string, unknown>,
  idempotencyKey: string | undefined,
  columns: string,
  operation: CheckinOperation,
  failurePrefix: string,
): Promise<T> {
  const attempt = async (withKey: boolean) =>
    admin
      .from(table)
      .insert(
        (withKey && idempotencyKey ? { ...row, idempotency_key: idempotencyKey } : row) as never,
      )
      .select(columns as never)
      .maybeSingle();
  let { data, error } = await attempt(true);
  if (error && idempotencyKey && isMissingColumnError(error, "idempotency_key")) {
    ({ data, error } = await attempt(false));
  }
  if (error || !data) {
    const conflict = mapCheckinConflict(error, operation);
    throw new Error(conflict ?? `${failurePrefix}: ${error?.message ?? "sem retorno"}`);
  }
  return data as unknown as T;
}

export const addQueueEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => QueueEntrySchema.parse(input))
  .handler(async ({ data }) => {
    checkLimit(checkinKey("queue"));
    const admin = await adminClient();

    // ORDEM 16 (§4): caminho transacional — o RPC candidato serializa
    // enfileiramentos (advisory lock), faz replay por idempotency_key e
    // dedup por telefone dentro da mesma transação. Só a ausência
    // comprovada do RPC (PGRST202) cai para o caminho sequencial; erro
    // interno do RPC nunca vira fallback silencioso.
    const rpc = (await admin.rpc(
      "chefe_queue_enqueue" as never,
      {
        p_name: data.name,
        p_phone: data.phone ?? null,
        p_idempotency_key: data.idempotencyKey ?? null,
      } as never,
    )) as {
      data: unknown;
      error: { code?: string; message?: string } | null;
    };
    if (!rpc.error && rpc.data) {
      const row = rpc.data as unknown as QueueRow;
      return { id: row.id, name: row.name, phone: row.phone, position: row.position };
    }
    if (rpc.error && !isQueueEnqueueNotFoundError(rpc.error)) {
      const conflict = mapCheckinConflict(rpc.error, "queue");
      throw new Error(conflict ?? `não foi possível entrar na fila: ${rpc.error.message}`);
    }

    // Caminho sequencial (RPC ainda não aplicado): replay + checagem
    // prévia de duplicidade. Corrida de posição (residual declarado):
    // max+1 em duas operações sem transação — duas chamadas
    // concorrentes podem receber a mesma posição. Sem o RPC aplicado,
    // não há como fechar esta corrida no código; atomicidade NÃO é
    // afirmada neste caminho.
    const replay = await findByIdempotencyKey<QueueRow>(
      admin,
      "chefe_queue",
      data.idempotencyKey,
      "id,name,phone,position",
    );
    if (replay) return replay;
    if (data.phone) {
      const { data: existing, error: dupError } = await admin
        .from("chefe_queue")
        .select("id")
        .eq("phone", data.phone)
        .limit(1)
        .maybeSingle();
      if (dupError) {
        throw new Error(`não foi possível entrar na fila: ${dupError.message}`);
      }
      if (existing) {
        throw new Error("Você já está na fila. Aguarde sua vez ou fale com o salão.");
      }
    }
    const { data: last } = await admin
      .from("chefe_queue")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const position = (last?.position ?? 0) + 1;
    return insertCheckin<QueueRow>(
      admin,
      "chefe_queue",
      { name: data.name, phone: data.phone ?? null, position },
      data.idempotencyKey,
      "id,name,phone,position",
      "queue",
      "não foi possível entrar na fila",
    );
  });

export const requestFitIn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => FitInSchema.parse(input))
  .handler(async ({ data }) => {
    checkLimit(checkinKey("fitin"));
    const admin = await adminClient();
    // ORDEM 16 (§4): replay idempotente antes de qualquer checagem.
    const replay = await findByIdempotencyKey<FitInRow>(
      admin,
      "chefe_pendentes",
      data.idempotencyKey,
      "id,name,phone,referencia,perfil,qtd",
    );
    if (replay) return replay;
    // ORDEM 15 (§5): sem duplicidade — o mesmo nome + referência não pede
    // o mesmo encaixe duas vezes. O encaixe não coleta telefone, então a
    // chave é (nome, referência): fraca contra homônimos, mas bloqueia o
    // duplo clique / reenvio. Com a migration aplicada, o índice único
    // parcial garante no banco e o conflito volta mapeado.
    const { data: existing, error: dupError } = await admin
      .from("chefe_pendentes")
      .select("id")
      .eq("name", data.name)
      .eq("referencia", data.referencia)
      .eq("perfil", "encaixe")
      .limit(1)
      .maybeSingle();
    if (dupError) {
      throw new Error(`não foi possível pedir o encaixe: ${dupError.message}`);
    }
    if (existing) {
      throw new Error("Esse encaixe já foi pedido. Aguarde a resposta do salão.");
    }
    return insertCheckin<FitInRow>(
      admin,
      "chefe_pendentes",
      { name: data.name, phone: "", referencia: data.referencia, perfil: "encaixe", qtd: 1 },
      data.idempotencyKey,
      "id,name,phone,referencia,perfil,qtd",
      "fitin",
      "não foi possível pedir o encaixe",
    );
  });

export const bookAgendaEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AgendaEntrySchema.parse(input))
  .handler(async ({ data }) => {
    checkLimit(checkinKey("agenda"));
    const admin = await adminClient();
    // ORDEM 15 (§5): validação de estado — sem agendamento no passado.
    if (new Date(data.scheduledAt).getTime() <= Date.now()) {
      throw new Error("Escolha um horário no futuro.");
    }
    // ORDEM 16 (§3): o horário precisa caber no funcionamento do salão,
    // interpretado no fuso OFICIAL do estabelecimento — nunca no offset
    // declarado pelo cliente. Perfil ausente não pula a validação:
    // agenda indisponível (fail-closed). A coluna `timezone` é da
    // migration candidata; antes dela, o padrão documentado vale.
    const profile = await readSalonProfile(admin);
    if (!profile) {
      throw new Error(
        "Agenda indisponível: configuração do salão não encontrada. Fale com o estabelecimento.",
      );
    }
    const { timeZone } = resolveSalonTimeZone(profile.timezone);
    const operating: OperatingHours = {
      openHour: profile.service_open_hour,
      closeHour: profile.service_close_hour,
      days: profile.service_days ?? [],
    };
    if (!isWithinOperatingHoursAt(operating, timeZone, data.scheduledAt)) {
      throw new Error(`Esse horário está fora do funcionamento do salão (fuso ${timeZone}).`);
    }
    // ORDEM 16 (§4): replay idempotente — reenvio com a mesma chave
    // devolve a reserva original, sem duplicar nem revalidar estado.
    const replay = await findByIdempotencyKey<AgendaRow>(
      admin,
      "chefe_agenda",
      data.idempotencyKey,
      "id,name,phone,scheduled_at,status,notified_leave",
    );
    if (replay) return replay;
    // ORDEM 15 (§5): sem duplicidade — o mesmo telefone não reserva o
    // mesmo horário duas vezes. Com a migration aplicada, o índice
    // único parcial garante no banco e o conflito volta mapeado.
    if (data.phone) {
      const { data: existing, error: dupError } = await admin
        .from("chefe_agenda")
        .select("id")
        .eq("phone", data.phone)
        .eq("scheduled_at", data.scheduledAt)
        .limit(1)
        .maybeSingle();
      if (dupError) {
        throw new Error(`não foi possível agendar: ${dupError.message}`);
      }
      if (existing) {
        throw new Error("Você já tem uma reserva nesse horário.");
      }
    }
    return insertCheckin<AgendaRow>(
      admin,
      "chefe_agenda",
      {
        name: data.name,
        phone: data.phone ?? null,
        scheduled_at: data.scheduledAt,
        status: "pendente",
      },
      data.idempotencyKey,
      "id,name,phone,scheduled_at,status,notified_leave",
      "agenda",
      "não foi possível agendar",
    );
  });
