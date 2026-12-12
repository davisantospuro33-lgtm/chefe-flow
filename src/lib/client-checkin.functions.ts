import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { RateLimiter } from "./rate-limit";
import {
  AgendaEntrySchema,
  FitInSchema,
  QueueEntrySchema,
  isWithinOperatingHours,
  type OperatingHours,
} from "./client-checkin";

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

export const addQueueEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => QueueEntrySchema.parse(input))
  .handler(async ({ data }) => {
    checkLimit(checkinKey("queue"));
    const admin = await adminClient();
    // ORDEM 15 (§5): sem duplicidade — o mesmo telefone não entra duas
    // vezes na fila. Sem telefone não há chave de duplicidade (a vitrine
    // permite entrar só com o nome); nesse caso só o rate limit protege.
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
    // Corrida de posição (residual, ORDEM 13/14): max+1 em duas operações
    // sem transação nem constraint única — duas chamadas concorrentes
    // podem receber a mesma posição. A correção real exige a migration de
    // identidade (constraint/transação); sem alteração remota, não há como
    // fechar esta corrida no código.
    const position = (last?.position ?? 0) + 1;
    const { data: row, error } = await admin
      .from("chefe_queue")
      .insert({ name: data.name, phone: data.phone ?? null, position })
      .select("id,name,phone,position")
      .maybeSingle();
    if (error || !row) {
      throw new Error(`não foi possível entrar na fila: ${error?.message ?? "sem retorno"}`);
    }
    return row;
  });

export const requestFitIn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => FitInSchema.parse(input))
  .handler(async ({ data }) => {
    checkLimit(checkinKey("fitin"));
    const admin = await adminClient();
    // ORDEM 15 (§5): sem duplicidade — o mesmo nome + referência não pede
    // o mesmo encaixe duas vezes. O encaixe não coleta telefone, então a
    // chave é (nome, referência): fraca contra homônimos, mas bloqueia o
    // duplo clique / reenvio, que é o duplicado real que existe hoje.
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
    const { data: row, error } = await admin
      .from("chefe_pendentes")
      .insert({
        name: data.name,
        phone: "",
        referencia: data.referencia,
        perfil: "encaixe",
        qtd: 1,
      })
      .select("id,name,phone,referencia,perfil,qtd")
      .maybeSingle();
    if (error || !row) {
      throw new Error(`não foi possível pedir o encaixe: ${error?.message ?? "sem retorno"}`);
    }
    return row;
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
    // ORDEM 15 (§5): o horário precisa caber no funcionamento do salão
    // (horas/dias do perfil, lidos no servidor — os mesmos que a vitrine
    // usa para gerar os slots). Se o perfil não existir, o agendamento
    // segue só com as demais validações (nunca bloquear por falta de
    // configuração que o próprio salão não preencheu).
    const { data: profile } = await admin
      .from("chefe_profile")
      .select("service_open_hour,service_close_hour,service_days")
      .eq("id", 1)
      .maybeSingle();
    const hours = profile as unknown as {
      service_open_hour: number;
      service_close_hour: number;
      service_days: number[];
    } | null;
    if (hours) {
      const operating: OperatingHours = {
        openHour: hours.service_open_hour,
        closeHour: hours.service_close_hour,
        days: hours.service_days ?? [],
      };
      if (!isWithinOperatingHours(operating, data.scheduledAt)) {
        throw new Error("Esse horário está fora do funcionamento do salão.");
      }
    }
    // ORDEM 15 (§5): sem duplicidade — o mesmo telefone não reserva o
    // mesmo horário duas vezes.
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
    const { data: row, error } = await admin
      .from("chefe_agenda")
      .insert({
        name: data.name,
        phone: data.phone ?? null,
        scheduled_at: data.scheduledAt,
        status: "pendente",
      })
      .select("id,name,phone,scheduled_at,status,notified_leave")
      .maybeSingle();
    if (error || !row) {
      throw new Error(`não foi possível agendar: ${error?.message ?? "sem retorno"}`);
    }
    return row;
  });
