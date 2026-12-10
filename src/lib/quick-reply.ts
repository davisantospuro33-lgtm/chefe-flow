import { z } from "zod";

/**
 * Quick-reply público — ORDEM 11 (§11.2).
 *
 * Uso legítimo: uma resposta rápida pré-definida do cliente, exibida no
 * painel do profissional (EmergencyBanner). O endpoint continua público
 * (sem autenticação), mas com validação e rate limit:
 * - `action`: texto curto, só letras/números/espaço/hífen (nada de HTML,
 *   controle ou payload gigante). Não há allowlist fechada porque nenhum
 *   chamador do repositório envia para cá — a lista de ações legítimas
 *   depende do cliente externo e inventá-la quebraria o uso real.
 * - `tag`: opcional, até 64 caracteres.
 * - Nenhum dado privado é transmitido: o payload é só action/tag/ts.
 */
export const QuickReplyBodySchema = z.object({
  action: z
    .string()
    .trim()
    .min(1, "action é obrigatória.")
    .max(32, "action tem no máximo 32 caracteres.")
    .regex(/^[A-Za-z0-9À-ÿ _-]+$/, "action aceita só letras, números, espaço e hífen."),
  tag: z
    .string()
    .trim()
    .max(64, "tag tem no máximo 64 caracteres.")
    .regex(/^[A-Za-z0-9À-ÿ _-]*$/, "tag aceita só letras, números, espaço e hífen.")
    .nullable()
    .optional(),
});

export type QuickReplyBody = z.infer<typeof QuickReplyBodySchema>;

export function parseQuickReplyBody(
  body: unknown,
): { ok: true; data: QuickReplyBody } | { ok: false; errors: string[] } {
  const parsed = QuickReplyBodySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => i.message) };
  }
  return { ok: true, data: parsed.data };
}

/** Chave do rate limit: IP do encaminhador, ou "unknown". */
export function quickReplyRateLimitKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `quick-reply:${ip}`;
}
