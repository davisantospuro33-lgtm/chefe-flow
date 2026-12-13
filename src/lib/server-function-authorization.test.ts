// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SERVER_FUNCTION_AUTHORIZATION } from "./server-function-authorization";
import { ROLE_PERMISSIONS } from "./identity";

/**
 * Mapa de autorização das server functions — ORDEM 16 (§6).
 *
 * Função nova sem classificação não entra: a varredura dos arquivos
 * `*.functions.ts` precisa casar exatamente com o registro. JWT + PIN
 * não é membership — o estado `dual-session-singleton` é temporário e
 * declarado, e operação bloqueada continua bloqueada.
 */

function exportedServerFunctions(): { name: string; file: string }[] {
  const dir = resolve(__dirname);
  const found: { name: string; file: string }[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".functions.ts"))) {
    const src = readFileSync(resolve(dir, file), "utf-8");
    for (const match of src.matchAll(/export const (\w+) = createServerFn/g)) {
      found.push({ name: match[1]!, file });
    }
  }
  return found;
}

describe("registro de autorização", () => {
  it("toda server function exportada está classificada, sem sobra", () => {
    const exported = exportedServerFunctions();
    const registered = SERVER_FUNCTION_AUTHORIZATION.filter((e) =>
      e.file.endsWith(".functions.ts"),
    ).map((e) => ({ name: e.name, file: e.file }));
    const key = (e: { name: string; file: string }) => `${e.file}:${e.name}`;
    expect(registered.map(key).sort()).toEqual(exported.map(key).sort());
  });

  it("nenhum nome duplicado no registro", () => {
    const names = SERVER_FUNCTION_AUTHORIZATION.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("12 operações destrutivas/privilegiadas + 3 legadas seguem bloqueadas", () => {
    const blocked = SERVER_FUNCTION_AUTHORIZATION.filter((e) => e.state === "blocked");
    expect(blocked).toHaveLength(15);
    for (const entry of blocked) {
      expect(entry.authorization).toContain("membership");
      expect(entry.membershipPermission).not.toBeNull();
    }
  });

  it("painel singleton é temporário e declara o residual", () => {
    const panel = SERVER_FUNCTION_AUTHORIZATION.filter(
      (e) => e.state === "dual-session-singleton" && e.name !== "requestDemoReset",
    );
    expect(panel).toHaveLength(13);
    for (const entry of panel) {
      expect(entry.authorization).toContain("não prova vínculo");
      expect(entry.membershipPermission).not.toBeNull();
    }
  });

  it("públicas são entrada do cliente, sem permissão de negócio", () => {
    const publics = SERVER_FUNCTION_AUTHORIZATION.filter((e) => e.state === "public");
    expect(publics.map((e) => e.name).sort()).toEqual(
      [
        "addQueueEntry",
        "atendentePublicaChat",
        "bookAgendaEntry",
        "quick-reply (rota)",
        "requestFitIn",
        "resolveMediaUrls",
        "subscribePush",
      ].sort(),
    );
    for (const entry of publics) {
      expect(entry.membershipPermission).toBeNull();
    }
  });

  it("PLATFORM_OWNER não opera negócio; negócio não acessa o Laboratório", () => {
    const platform = SERVER_FUNCTION_AUTHORIZATION.filter((e) => e.state === "platform-owner");
    expect(platform.map((e) => e.name)).toEqual(["getCeoAccess"]);
    expect(platform[0]?.membershipPermission).toBeNull();
    // Nenhuma operação de negócio aceita a variável do proprietário como
    // autorização: quem opera negócio é dual-session (temporário) ou
    // está bloqueado até membership.
    for (const entry of SERVER_FUNCTION_AUTHORIZATION) {
      if (entry.membershipPermission !== null) {
        expect(["dual-session-singleton", "blocked"]).toContain(entry.state);
      }
    }
  });

  it("permissões futuras existem no modelo de papéis", () => {
    const all = new Set(Object.values(ROLE_PERMISSIONS).flat());
    for (const entry of SERVER_FUNCTION_AUTHORIZATION) {
      if (entry.membershipPermission) {
        expect(all.has(entry.membershipPermission)).toBe(true);
        // O dono do negócio (owner) precisa poder tudo que o mapa pede.
        expect(ROLE_PERMISSIONS.owner).toContain(entry.membershipPermission);
      }
    }
  });
});
