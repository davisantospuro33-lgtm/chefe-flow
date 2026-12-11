import { z } from "zod";

/**
 * Entrada da atendente pública — ORDEM 12 (§5).
 *
 * Antes, o validador era um cast (`input as {...}`): sem limite de
 * mensagens, sem limite de tamanho e sem validação de tipos. Um chamador
 * anônimo podia enviar milhares de mensagens enormes e queimar crédito de
 * IA (V-09) — e a função ainda lia nomes de clientes para o contexto da IA.
 *
 * Limites: no máximo 20 mensagens, 2000 caracteres cada; distância e
 * duração numéricas e finitas. Papéis restritos a user/assistant/system.
 */
export const AtendenteInputSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string().min(1).max(2000),
      }),
    )
    .min(1)
    .max(20),
  distanceKm: z.number().finite().min(0).max(10000).nullable().optional(),
  durationMin: z.number().finite().min(0).max(10000).nullable().optional(),
});

export type AtendenteInput = z.infer<typeof AtendenteInputSchema>;

/** Esquema das tools da atendente (limites para o que a IA pode inserir). */
export const AtendenteCheckinSchema = z.object({
  name: z.string().min(1).max(80),
  phone: z.string().max(30),
  referencia: z.string().max(120),
  perfil: z.string().max(40),
  qtd: z.number().int().min(1).max(10),
});

export const AtendenteAlertaSchema = z.object({
  resumo: z.string().min(1).max(500),
  cliente_nome: z.string().max(80).optional(),
  urgencia: z.enum(["baixa", "media", "alta"]),
});
