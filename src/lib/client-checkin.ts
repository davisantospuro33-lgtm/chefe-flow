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
