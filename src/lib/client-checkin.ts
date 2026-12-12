import { z } from "zod";

/**
 * Validação do check-in público — ORDEM 13 (§5).
 * O check-in é público por desenho (a vitrine permite cliente anônimo —
 * ClientAuthGate não bloqueia). A proteção é validação estrita + rate
 * limit por IP na server function, nunca confiança no cliente.
 * Limites alinhados com a atendente pública (ORDEM 12 §5).
 */
export const QueueEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).nullable().optional(),
});

export const FitInSchema = z.object({
  name: z.string().trim().min(1).max(80),
  referencia: z.string().trim().max(120),
});

export const AgendaEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).nullable().optional(),
  scheduledAt: z.string().datetime({ offset: true }),
});

export type QueueEntryInput = z.infer<typeof QueueEntrySchema>;
export type FitInInput = z.infer<typeof FitInSchema>;
export type AgendaEntryInput = z.infer<typeof AgendaEntrySchema>;

/**
 * Hora e dia da semana no fuso declarado no próprio ISO — ORDEM 15 (§5).
 *
 * A vitrine gera os slots no horário local do cliente (o mesmo fuso em
 * que o salão opera na prática). O servidor NÃO pode usar `getHours()` do
 * `Date` (fuso do servidor, UTC na VM): ele extrai a hora da parede
 * (`HH`) e o dia da semana da parte de data (`YYYY-MM-DD`) da string.
 * Assim a validação de horário/dia espelha exatamente o que a vitrine
 * ofereceu, sem presumir o fuso do salão (não há coluna de timezone no
 * banco — lacuna documentada em docs/CHECKIN_AUDIT.md).
 */
export function scheduledWallClock(iso: string): { day: number; hour: number } | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const dayOfMonth = Number(m[3]);
  const hour = Number(m[4]);
  const day = new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay();
  return { day, hour };
}

export interface OperatingHours {
  openHour: number;
  closeHour: number;
  days: number[];
}

/** O horário cabe no funcionamento do salão (hora de abertura <= hora <
 * hora de fechamento, dia permitido). */
export function isWithinOperatingHours(hours: OperatingHours, iso: string): boolean {
  const parts = scheduledWallClock(iso);
  if (!parts) return false;
  if (!hours.days.includes(parts.day)) return false;
  return parts.hour >= hours.openHour && parts.hour < hours.closeHour;
}
