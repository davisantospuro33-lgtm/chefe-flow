import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONFIG_ASSISTANT_TOOL_NAMES } from "./config-ai.functions";

/**
 * Proteção do SQL arbitrário — ORDEM 11 (§11.1).
 *
 * Teste estático do código-fonte: nenhuma solicitação de conversa consegue
 * executar SQL arbitrário porque o módulo não contém mais a tool nem a
 * chamada ao RPC. O RPC `chefe_admin_exec_sql` continua existindo no banco
 * remoto (remoção dele é ação remota, fora desta ordem — ver relatório).
 */
describe("configAssistantChat sem SQL arbitrário", () => {
  it("allowlist de tools: só as três especializadas", () => {
    expect([...CONFIG_ASSISTANT_TOOL_NAMES]).toEqual(["updateProfile", "addReview", "readProfile"]);
  });

  it("o código não define runSQL/listTables nem chama chefe_admin_exec_sql", () => {
    const source = readFileSync(resolve(__dirname, "config-ai.functions.ts"), "utf-8");
    expect(source).not.toContain("runSQL: tool(");
    expect(source).not.toContain("listTables: tool(");
    expect(source).not.toContain('rpc("chefe_admin_exec_sql"');
    expect(source).not.toContain("PODER TOTAL");
  });

  it("a função está bloqueada: FEATURE_DISABLED é a primeira ação do handler", () => {
    const source = readFileSync(resolve(__dirname, "config-ai.functions.ts"), "utf-8");
    expect(source).toContain("FEATURE_DISABLED");
    expect(source).toContain("ORDEM 13 §4");
    // Nenhuma tool é definida nem executada: o handler só lança o erro.
    expect(source).not.toContain("updateProfile: tool(");
    expect(source).not.toContain("addReview: tool(");
    expect(source).not.toContain("readProfile: tool(");
    expect(source).not.toContain("generateText({");
  });
});
