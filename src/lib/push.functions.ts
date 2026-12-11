import { createServerFn } from "@tanstack/react-start";

/**
 * Envio de push — BLOQUEADO (ORDEM 13 §4). Operação de risco elevado.
 *
 * O que a função fazia (código removido; histórico em git, commit d618e4f):
 * recebia `{ title, body, url?, requireInteraction?, tag?, image?,
 * actions?, action_map? }` SEM validação (cast), lia TODAS as inscrições
 * de chefe_push_subscriptions via supabaseAdmin e enviava a notificação
 * para cada uma com web-push (VAPID), apagando as inscrições com 404/410.
 *
 * Por que foi bloqueada:
 * - Destinatário sem delimitação: uma chamada atingia todos os usuários.
 * - Entrada sem validação: título/corpo/URL/imagem arbitrários.
 * - Sem rate limit e sem confirmação: repetição acidental ou maliciosa.
 * - Sem identidade: bastava a sessão PIN (30 dias, copiável).
 * - Nenhum fluxo da aplicação a chama (verificado por grep em src/).
 * - Nenhuma notificação real foi disparada nesta ordem.
 *
 * Para reativar (ordem expressa, após a migração de identidade):
 * identidade validada + membership, destinatário delimitado (por
 * profissional/segmento), validação Zod (título/corpo/URL), confirmação
 * explícita, rate limit por usuário e auditoria com idempotência.
 */
export const broadcastPush = createServerFn({ method: "POST" })
  .inputValidator(
    (input: unknown) =>
      input as {
        title: string;
        body: string;
        url?: string;
        requireInteraction?: boolean;
        tag?: string;
        image?: string;
        actions?: { action: string; title: string; icon?: string }[];
        action_map?: Record<string, string>;
      },
  )
  .handler(async () => {
    throw new Error(
      "FEATURE_DISABLED: broadcastPush está desabilitada até a migração de identidade (ORDEM 13 §4).",
    );
  });
