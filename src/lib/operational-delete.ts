import { z } from "zod";

/**
 * Validação das exclusões operacionais — ORDEM 13 (§5).
 * Cada exclusão é uma operação distinta no servidor (tabela fixa no
 * código, nunca escolhida pelo cliente) e exige sessão dupla
 * (Supabase Auth + PIN) na server function.
 */
export const DeleteByIdSchema = z.object({
  id: z.string().uuid(),
});

export type DeleteByIdInput = z.infer<typeof DeleteByIdSchema>;
