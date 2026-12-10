import { describe, expect, it } from "vitest";
import { LAB_MODULES, labModulesFor, labModuleStatusLabel } from "./lab-modules";

describe("lab-modules", () => {
  it("nenhum módulo dependente de migração aparece como pronto", () => {
    const migrationDependent = LAB_MODULES.filter((m) => m.note.includes("migração de identidade"));
    expect(migrationDependent.length).toBeGreaterThan(0);
    for (const mod of migrationDependent) {
      expect(mod.status).not.toBe("ready");
    }
  });

  it("planos e assinaturas são planejados, sem cobrança", () => {
    const plans = LAB_MODULES.find((m) => m.id === "ceo-plans");
    expect(plans?.status).toBe("planned");
    expect(plans?.note).toContain("sem cobrança");
  });

  it("módulos por experiência cobrem as três", () => {
    expect(labModulesFor("ceo").length).toBeGreaterThan(0);
    expect(labModulesFor("professional").length).toBeGreaterThan(0);
    expect(labModulesFor("client").length).toBeGreaterThan(0);
    expect(labModulesFor("ceo").every((m) => m.experience === "ceo")).toBe(true);
  });

  it("rótulos de estado em português", () => {
    expect(labModuleStatusLabel("ready")).toBe("pronto");
    expect(labModuleStatusLabel("not_configured")).toBe("não configurado");
  });
});
