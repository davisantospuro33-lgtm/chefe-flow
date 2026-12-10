import { createServerFn } from "@tanstack/react-start";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

type ChatMsg = { role: "user" | "assistant" | "system"; content: string };
export type ChatMessage = ChatMsg;

/**
 * Tools permitidas do assistente de configuração — ORDEM 11 (§11.1).
 * runSQL e listTables foram REMOVIDOS: nenhuma solicitação de conversa
 * consegue executar SQL arbitrário (o RPC chefe_admin_exec_sql não é mais
 * chamado por este módulo). FEATURE_DISABLED até existir substituto seguro.
 */
export const CONFIG_ASSISTANT_TOOL_NAMES = ["updateProfile", "addReview", "readProfile"] as const;

export const configAssistantChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { messages: ChatMsg[] })
  .handler(async ({ data }) => {
    const { requireChefeSession } = await import("./chefe-auth.server");
    requireChefeSession();

    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const gw = createLovableAiGatewayProvider(key);
    const model = gw("google/gemini-3-flash-preview");

    const changes: string[] = [];

    const tools = {
      updateProfile: tool({
        description:
          "Atualiza campos do perfil público da barbearia CHEFE. Todos os campos são opcionais; envie apenas os que devem mudar.",
        inputSchema: z.object({
          username: z.string().nullable(),
          bio: z.string().nullable(),
          cuts_count: z.string().nullable(),
          rating: z.string().nullable(),
          service_price: z.string().nullable(),
          service_duration_min: z.number().nullable(),
          phone_official: z.string().nullable(),
          latitude: z.number().nullable(),
          longitude: z.number().nullable(),
          ai_greeting: z.string().nullable(),
        }),
        execute: async (input) => {
          const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
          for (const [k, v] of Object.entries(input)) {
            if (v !== null && v !== undefined) patch[k] = v;
          }
          if (Object.keys(patch).length === 1) return { ok: true, msg: "nenhum campo alterado" };
          const { error } = await supabaseAdmin
            .from("chefe_profile")
            .update(patch as never)
            .eq("id", 1);
          if (error) return { ok: false, error: error.message };
          changes.push(
            `Perfil atualizado: ${Object.keys(patch)
              .filter((k) => k !== "updated_at")
              .join(", ")}`,
          );
          return { ok: true };
        },
      }),
      addReview: tool({
        description: "Adiciona um novo depoimento no perfil público.",
        inputSchema: z.object({
          name: z.string(),
          rating: z.number(),
          comment: z.string(),
        }),
        execute: async (input) => {
          const { error } = await supabaseAdmin.from("chefe_reviews").insert({
            name: input.name,
            rating: input.rating,
            comment: input.comment,
          });
          if (error) return { ok: false, error: error.message };
          changes.push(`Depoimento de ${input.name} adicionado`);
          return { ok: true };
        },
      }),
      readProfile: tool({
        description: "Lê os valores atuais do perfil público.",
        inputSchema: z.object({}),
        execute: async () => {
          const { data } = await supabaseAdmin
            .from("chefe_profile")
            .select("*")
            .eq("id", 1)
            .maybeSingle();
          return data ?? {};
        },
      }),
    };

    const system = `Você é o "CEO CHEFE AI" — a inteligência de configuração do ecossistema CEO CHEFE.
Fale sempre em português brasileiro, tom direto, técnico e confiante, sem enrolação.
Execução de SQL arbitrário: FEATURE_DISABLED. Você NÃO tem nenhuma tool de SQL e NÃO pode criar, alterar ou apagar tabelas, nem ler o schema do banco. Se pedirem mudança de schema ou de dados fora das tools abaixo, responda que isso só acontece por ordem de implantação com backup confirmado.
Tools disponíveis (só estas): updateProfile (campos do perfil público), addReview (depoimento), readProfile (leitura do perfil).
Regras:
- Prefira as tools especializadas quando o pedido couber nelas.
- Você NÃO controla botões de status (Disponível/Pausa/Fechado) — 100% manuais.
- LIMITE TÉCNICO REAL: você opera nos dados do perfil em tempo real, mas NÃO reescreve os arquivos .tsx do front-end em produção (isso passa pelo editor Lovable por segurança de build). Quando o CEO pedir mudança visual/de componente, entregue o texto exato do prompt que ele deve colar no editor Lovable pra completar a parte visual.
- Sempre confirme o que fez em uma frase curta e prática.`;

    const modelMessages = [{ role: "system" as const, content: system }, ...data.messages];

    const result = await generateText({
      model,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(6),
    });

    return { text: result.text, changes };
  });
