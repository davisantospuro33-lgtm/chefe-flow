import { z } from "zod";

/**
 * Validação do check-in público — ORDEM 13 (§5), ORDEM 16 (§4).
 * O check-in é público por desenho (a vitrine permite cliente anônimo —
 * ClientAuthGate não bloqueia). A proteção é validação estrita + rate
 * limit por IP na server function, nunca confiança no cliente.
 * Limites alinhados com a atendente pública (ORDEM 12 §5).
 *
 * ORDEM 16 (§4): schemas `strict` (o cliente não injeta `id`,
 * `professional_id` nem `position`) e `idempotencyKey` opcional — a
 * chave que transforma reenvio em replay da mesma linha quando a
 * migration candidata estiver aplicada. Sem a migration, a chave é
 * ignorada com degradação declarada (só a checagem prévia protege).
 */
const IdempotencyKey = z.string().uuid().optional();

export const QueueEntrySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().trim().max(30).nullable().optional(),
    idempotencyKey: IdempotencyKey,
  })
  .strict();

export const FitInSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    referencia: z.string().trim().max(120),
    idempotencyKey: IdempotencyKey,
  })
  .strict();

export const AgendaEntrySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    phone: z.string().trim().max(30).nullable().optional(),
    scheduledAt: z.string().datetime({ offset: true }),
    idempotencyKey: IdempotencyKey,
  })
  .strict();

export type QueueEntryInput = z.infer<typeof QueueEntrySchema>;
export type FitInInput = z.infer<typeof FitInSchema>;
export type AgendaEntryInput = z.infer<typeof AgendaEntrySchema>;

/** Erro de coluna inexistente (migration candidata ainda não aplicada).
 * O código tolera a ausência com degradação DECLARADA — nunca finge que
 * a garantia existe sem a coluna. */
export function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined,
  column: string,
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return (error.message ?? "").includes(column);
}

/** RPC candidato ainda não aplicado (mesmo critério da ORDEM 14 para o
 * reset: só PGRST202 ou a mensagem exata do PostgREST provam ausência —
 * erro interno do RPC nunca vira fallback silencioso). */
export function isQueueEnqueueNotFoundError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === "PGRST202") return true;
  const msg = error.message ?? "";
  return msg.includes("chefe_queue_enqueue") && /Could not find the function/i.test(msg);
}

export type CheckinOperation = "queue" | "fitin" | "agenda";

const CONFLICT_MESSAGE: Record<CheckinOperation, string> = {
  queue: "Você já está na fila. Aguarde sua vez ou fale com o salão.",
  fitin: "Esse encaixe já foi pedido. Aguarde a resposta do salão.",
  agenda: "Você já tem uma reserva nesse horário.",
};

/**
 * Conflito de unicidade → mensagem clara para a interface (ORDEM 16 §4).
 * Cobre o índice único (23505), o raise do RPC de fila
 * (QUEUE_PHONE_DUPLICATE) e devolve null para qualquer outro erro —
 * erro desconhecido nunca vira "duplicado" disfarçado.
 */
export function mapCheckinConflict(
  error: { code?: string; message?: string } | null | undefined,
  operation: CheckinOperation,
): string | null {
  if (!error) return null;
  const msg = error.message ?? "";
  if (msg.includes("QUEUE_PHONE_DUPLICATE")) return CONFLICT_MESSAGE.queue;
  if (error.code === "23505" || /duplicate key|unique constraint/i.test(msg)) {
    return CONFLICT_MESSAGE[operation];
  }
  return null;
}

// ORDEM 16 (§3): a validação de horário de funcionamento NÃO usa mais o
// offset do ISO do cliente (ele escolhia o fuso). O instante é
// interpretado no fuso oficial do estabelecimento — ver
// `salon-timezone.ts` (`resolveSalonTimeZone`, `isWithinOperatingHoursAt`).
// As funções antigas `scheduledWallClock`/`isWithinOperatingHours`
// (ORDEM 15) foram removidas junto com os testes que as provavam,
// substituídas pela prova do comportamento novo.
