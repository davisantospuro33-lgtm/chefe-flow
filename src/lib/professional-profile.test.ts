import { describe, expect, it } from "vitest";
import {
  buildFirstProfessionalLink,
  validateProfessionalCommercialIdentity,
} from "./professional-profile";

const VALID = {
  displayName: "Studio Davi",
  slug: "studio-davi",
  city: "São Paulo",
  description: "Barbearia do criador.",
  specialty: "barbearia",
  isPublished: false,
};

describe("validateProfessionalCommercialIdentity", () => {
  it("identidade válida passa", () => {
    const result = validateProfessionalCommercialIdentity(VALID);
    expect(result.success).toBe(true);
  });

  it("rejeita nome curto, slug inválido, descrição longa e especialidade desconhecida", () => {
    expect(validateProfessionalCommercialIdentity({ ...VALID, displayName: "A" }).success).toBe(
      false,
    );
    expect(validateProfessionalCommercialIdentity({ ...VALID, slug: "Studio Davi!" }).success).toBe(
      false,
    );
    expect(
      validateProfessionalCommercialIdentity({ ...VALID, description: "x".repeat(501) }).success,
    ).toBe(false);
    expect(
      validateProfessionalCommercialIdentity({ ...VALID, specialty: "delivery" }).success,
    ).toBe(false);
  });

  it("não aceita telefone ou e-mail como campo publicável", () => {
    const result = validateProfessionalCommercialIdentity({
      ...VALID,
      phone: "(11) 99999-9999",
      email: "dono@exemplo.com",
    });
    // Campos extras são ignorados pelo schema: a identidade pública nunca os carrega.
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty("phone");
      expect(result.data).not.toHaveProperty("email");
    }
  });
});

describe("buildFirstProfessionalLink", () => {
  it("parâmetros válidos → link pronto para a ordem de implantação", () => {
    const result = buildFirstProfessionalLink("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
      displayName: "CEO CHEFE — Davi",
      slug: "ceo-chefe-davi",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.link.slug).toBe("ceo-chefe-davi");
    }
  });

  it("user id inválido ou slug inválido → erro, sem link", () => {
    expect(
      buildFirstProfessionalLink("não-um-uuid", {
        displayName: "Studio",
        slug: "studio",
      }).ok,
    ).toBe(false);
    expect(
      buildFirstProfessionalLink("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
        displayName: "Studio",
        slug: "Slug Inválido!",
      }).ok,
    ).toBe(false);
  });
});
