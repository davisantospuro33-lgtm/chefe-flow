import { createServerFn } from "@tanstack/react-start";

/**
 * Tradução da instrução diária — BLOQUEADA (ORDEM 13 §4).
 *
 * O que a função fazia (código removido; histórico em git, commit d618e4f):
 * recebia `{ raw: string }` sem validação de tamanho, chamava o gateway
 * de IA e devolvia a instrução reescrita para exibição ao cliente no
 * chat de triagem. Nenhuma leitura/escrita de banco direta; o texto
 * resultante era exibido ao cliente (superfície de injeção de conteúdo)
 * e cada chamada custava IA.
 *
 * Por que foi bloqueada: nenhum fluxo da aplicação a chama (verificado
 * por grep em src/). A única proteção era a sessão PIN, que não é
 * autorização suficiente para uma operação com efeito externo visível
 * ao cliente.
 *
 * Para reativar (ordem expressa, após a migração de identidade):
 * identidade validada, validação Zod (raw máx. 500 caracteres),
 * rate limit por usuário e auditoria.
 */
export const translateDailyInstruction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { raw: string })
  .handler(async () => {
    throw new Error(
      "FEATURE_DISABLED: translateDailyInstruction está desabilitada até a migração de identidade (ORDEM 13 §4).",
    );
  });
