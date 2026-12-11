// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function repoFile(rel: string): string {
  // __dirname = src/lib → dois ".." até a raiz do repo.
  return readFileSync(resolve(__dirname, "..", "..", rel), "utf-8");
}

describe("operações bloqueadas — regressão estática (ORDEM 14 §3/§4)", () => {
  it("as 10 operações destrutivas passam por server functions bloqueadas", () => {
    const delSrc = repoFile("src/lib/operational-delete.functions.ts");
    const acceptSrc = repoFile("src/lib/pending-accept.functions.ts");
    // Nenhuma das 10 funções apaga nada: sem .delete(), sem insert, sem service_role.
    expect(delSrc).not.toContain(".delete()");
    expect(delSrc).not.toContain("supabaseAdmin");
    expect(acceptSrc).not.toContain(".delete()");
    expect(acceptSrc).not.toContain(".insert(");
    expect(acceptSrc).not.toContain("supabaseAdmin");
    // O store chama a função bloqueada ANTES de qualquer escrita direta.
    const store = repoFile("src/lib/chefe-store.ts");
    for (const [method, fn] of [
      ["aceitarPendente", "acceptPendingRequest"],
      ["completeAndNext", "completeAndNextRequest"],
      ["deletePortfolio", "deletePortfolioEntry"],
      ["deleteStory", "deleteStoryEntry"],
      ["deleteHighlight", "deleteHighlightEntry"],
      ["deleteHighlightMedia", "deleteHighlightMediaEntry"],
    ]) {
      const start = store.indexOf(`${method}: async`);
      expect(start).toBeGreaterThan(-1);
      const end = store.indexOf("\n  },", start);
      const block = store.slice(start, end);
      expect(block).toContain(fn);
      // A chamada bloqueada vem antes de qualquer escrita direta no bloco.
      const fnPos = block.indexOf(fn);
      const directPos = Math.min(
        ...['from("chefe_', ".delete()", ".insert(", "supabase.storage"].map((p) => {
          const i = block.indexOf(p);
          return i === -1 ? Number.POSITIVE_INFINITY : i;
        }),
      );
      expect(fnPos).toBeLessThan(directPos);
    }
  });

  it("o reset só cai para o sequencial quando o RPC NÃO EXISTE (ORDEM 14 §8)", () => {
    const src = repoFile("src/lib/demo-reset.functions.ts");
    // Sinal confiável: código PGRST202 ou a mensagem exata do PostgREST.
    expect(src).toContain("PGRST202");
    expect(src).toContain("Could not find the function");
    // Um "not found" genérico NÃO basta: um erro interno do RPC poderia
    // conter essas palavras e seria mascarado como função inexistente.
    // (RegExp construída por string para não confundir o parser com as
    // barras da expressão que estamos procurando.)
    expect(src).not.toMatch(new RegExp("/not found/i"));
    // Outro erro do RPC joga — sem fallback silencioso.
    expect(src).toContain("resetDemo falhou no RPC");
    // O retorno declara atomicidade só no caminho RPC.
    expect(src).toContain("atomic: true");
    expect(src).toContain("atomic: false");
  });
});

describe("rollback semântico — verificações estáticas (ORDEM 14 §6)", () => {
  it("o rollback restaura os grants de anon em profile e agenda (ORDEM 14 §6)", () => {
    const roll = repoFile("supabase/migrations/20261211000001_rls_closure_candidate.rollback.sql");
    // A candidata faz `revoke all ... from anon` nessas duas tabelas; sem
    // as linhas abaixo o rollback deixaria anon sem acesso a elas.
    expect(roll).toContain("grant select, insert, update, delete on public.chefe_profile to anon");
    expect(roll).toContain("grant select, insert, update, delete on public.chefe_agenda to anon");
    expect(roll).toContain("grant truncate, trigger, references on public.chefe_state");
  });

  it("o escritor de auditoria casa com a tabela candidata (ORDEM 14 §7)", () => {
    // ORDEM 13 deixou um descasamento: o escritor insere `detail`, mas a
    // tabela candidata não tinha a coluna — a auditoria nunca persistiria.
    const migration = repoFile("supabase/migrations/20261211000001_rls_closure_candidate.sql");
    const writer = repoFile("src/lib/server-audit.ts");
    expect(writer).toContain("detail: input.detail");
    const tableStart = migration.indexOf("create table if not exists public.admin_audit_log");
    const tableEnd = migration.indexOf(");", tableStart);
    const table = migration.slice(tableStart, tableEnd);
    expect(table).toContain("detail text");
  });
});
