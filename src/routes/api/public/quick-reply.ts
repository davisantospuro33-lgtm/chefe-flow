import { createFileRoute } from "@tanstack/react-router";
import { parseQuickReplyBody, quickReplyRateLimitKey } from "@/lib/quick-reply";
import { RateLimiter } from "@/lib/rate-limit";

/**
 * Quick-reply público — ORDEM 11 (§11.2).
 *
 * Uso legítimo: resposta rápida do cliente exibida no painel
 * (EmergencyBanner). Continua público (sem autenticação), mas agora com:
 * - validação de entrada (action curta, sem HTML; tag até 64 caracteres);
 * - rate limit de 5 requisições/min por IP (em memória, por processo);
 * - payload sem dado privado (só action/tag/ts).
 */
const quickReplyLimiter = new RateLimiter({ limit: 5, windowMs: 60_000 });

export const Route = createFileRoute("/api/public/quick-reply")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const rateKey = quickReplyRateLimitKey(request);
          const rate = quickReplyLimiter.check(rateKey);
          if (!rate.allowed) {
            return new Response("too many requests", {
              status: 429,
              headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) },
            });
          }
          const body = await request.json();
          const parsed = parseQuickReplyBody(body);
          if (!parsed.ok) {
            return new Response(`invalid request: ${parsed.errors.join("; ")}`, {
              status: 400,
            });
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const ch = supabaseAdmin.channel("painel_operacao");
          await ch.send({
            type: "broadcast",
            event: "quick-reply",
            payload: {
              action: parsed.data.action,
              tag: parsed.data.tag ?? null,
              ts: Date.now(),
            },
          });
          await supabaseAdmin.removeChannel(ch);
          return new Response(null, { status: 204 });
        } catch {
          return new Response("bad request", { status: 400 });
        }
      },
    },
  },
});
