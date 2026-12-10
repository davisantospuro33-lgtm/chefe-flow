import { z } from "zod";
import { isSpecialtyId } from "./specialties";

/**
 * Identidade comercial de cada profissional — ORDEM 11 (§8).
 *
 * O nome CEO CHEFE é a plataforma; o nome comercial é do profissional.
 * Este schema cobre SÓ o que é publicável (nome, slug, cidade, descrição,
 * especialidade). Telefone, e-mail e dados privados NUNCA entram aqui —
 * eles pertencem ao contexto privado do profissional.
 */

export const ProfessionalCommercialIdentitySchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "O nome comercial precisa de ao menos 2 caracteres.")
    .max(80, "O nome comercial tem no máximo 80 caracteres."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "O identificador usa só letras minúsculas, números e hífens.",
    )
    .min(2)
    .max(60),
  city: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  specialty: z.string().refine(isSpecialtyId, "Especialidade desconhecida."),
  isPublished: z.boolean().default(false),
});

export type ProfessionalCommercialIdentity = z.infer<typeof ProfessionalCommercialIdentitySchema>;

export function validateProfessionalCommercialIdentity(input: unknown) {
  return ProfessionalCommercialIdentitySchema.safeParse(input);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Preparação da vinculação do primeiro profissional — ORDEM 11 (§6).
 *
 * Valida os parâmetros que a ordem de implantação usará para vincular a
 * conta autenticada ao perfil profissional (após a migração aplicada).
 * NÃO executa nada, NÃO atribui dados antigos, NÃO escolhe a conta: o
 * user id vem da sessão validada e da decisão explícita do responsável.
 */
export interface FirstProfessionalLink {
  userId: string;
  displayName: string;
  slug: string;
}

export function buildFirstProfessionalLink(
  userId: string,
  identity: Pick<ProfessionalCommercialIdentity, "displayName" | "slug">,
): { ok: true; link: FirstProfessionalLink } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!UUID_RE.test(userId)) errors.push("userId inválido (precisa ser um UUID).");
  const parsed = z
    .object({
      displayName: ProfessionalCommercialIdentitySchema.shape.displayName,
      slug: ProfessionalCommercialIdentitySchema.shape.slug,
    })
    .safeParse(identity);
  if (!parsed.success) {
    errors.push(...parsed.error.issues.map((i) => i.message));
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    link: { userId, displayName: parsed.data!.displayName, slug: parsed.data!.slug },
  };
}
