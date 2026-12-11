// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function source(relative: string): string {
  return readFileSync(resolve(__dirname, relative), "utf-8");
}

/**
 * Separação das três experiências — ORDEM 12 (§9, GATE 7).
 *
 * A troca de contexto é SÓ visual: nem o ContextSwitcher nem a simulação
 * do cliente tocam em autenticação, sessão ou banco. Quem prova isso é o
 * código — nenhum desses arquivos importa o cliente Supabase nem chama
 * função de servidor.
 */
describe("separação CEO / profissional / cliente", () => {
  it("ContextSwitcher não altera identidade nem permissões (só UI)", () => {
    const s = source("ContextSwitcher.tsx");
    expect(s).not.toContain("supabase");
    expect(s).not.toContain("getCeoAccess");
    expect(s).not.toContain("getMyAccessContext");
    expect(s).toContain("a identidade autenticada não muda");
  });

  it("simulação do cliente não gera reserva, notificação nem escrita real", () => {
    const s = source("ClientSimulation.tsx");
    expect(s).not.toContain("supabase");
    expect(s).not.toContain(".insert(");
    expect(s).not.toContain(".from(");
    expect(s).toContain("Nenhuma reserva real");
    expect(s).toContain("Simulação");
  });

  it("LabContext não chama autenticação nem banco (só preferência de UI)", () => {
    const s = source("LabContext.tsx");
    expect(s).not.toContain("supabase");
    expect(s).not.toContain("getCeoAccess");
    // A chave de persistência do modo vive no módulo de contexto (lib).
    expect(source("../../lib/lab-context.ts")).toContain("ceo-chefe-lab-mode");
  });
});
