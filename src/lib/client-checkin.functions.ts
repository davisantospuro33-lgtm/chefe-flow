import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { RateLimiter } from "./rate-limit";
import { AgendaEntrySchema, FitInSchema, QueueEntrySchema } from "./client-checkin";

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
    const { data: last } = await admin
      .from("chefe_queue")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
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
