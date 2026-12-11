import { createServerFn } from "@tanstack/react-start";

/**
 * Tools permitidas do assistente de configuração — ORDEM 11 (§11.1).
 * runSQL e listTables foram REMOVIDOS: nenhuma solicitação de conversa
 * consegue executar SQL arbitrário (o RPC chefe_admin_exec_sql não é mais
 * chamado por este módulo). FEATURE_DISABLED até existir substituto seguro.
 */
export const CONFIG_ASSISTANT_TOOL_NAMES = ["updateProfile", "addReview", "readProfile"] as const;

type ChatMsg = { role: "user" | "assistant" | "system"; content: string };
export type ChatMessage = ChatMsg;

/**
 * Assistente de configuração do painel — BLOQUEADO (ORDEM 13 §4).
 *
 * O que a função fazia (código removido; histórico em git, commit d618e4f):
 * chamava o gateway de IA com as tools updateProfile / addReview /
 * readProfile e escrevia em chefe_profile e chefe_reviews via
 * supabaseAdmin (service role), com entrada sem validação (cast).
 *
 * Por que foi bloqueada: nenhum fluxo da aplicação a chama (verificado
 * por grep em src/ — só o teste estático importa este módulo). A única
 * proteção era a sessão PIN (30 dias, sem identidade, copiável), que não
 * é autorização suficiente para escrita via service role + custo de IA.
 * Uma chamada direta ao endpoint RPC executava as operações.
 *
 * Para reativar (ordem expressa, após a migração de identidade):
 * identidade Supabase validada, autorização por operação (membership),
 * validação Zod da entrada, rate limit por usuário e auditoria.
 */
export const configAssistantChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { messages: ChatMsg[] })
  .handler(async () => {
    throw new Error(
      "FEATURE_DISABLED: configAssistantChat está desabilitada até a migração de identidade (ORDEM 13 §4).",
    );
  });
