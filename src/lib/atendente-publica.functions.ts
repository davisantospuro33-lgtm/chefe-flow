import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start-server";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import {
  AtendenteAlertaSchema,
  AtendenteCheckinSchema,
  AtendenteInputSchema,
} from "./atendente-input";
import { RateLimiter } from "./rate-limit";

type ChatMsg = { role: "user" | "assistant" | "system"; content: string };
export type AtendenteMessage = ChatMsg;

// ORDEM 12 (§5/§6): a atendente é pública por desenho (qualquer visitante
// pode perguntar), mas sem validação e sem limite ela permitia queimar
// crédito de IA com entradas gigantes. Limite por IP, em memória e por
// processo — NÃO é proteção distribuída (ver docs/RATE_LIMIT_AUDIT.md).
const atendenteRateLimit = new RateLimiter({ limit: 10, windowMs: 60_000 });

export const atendentePublicaChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AtendenteInputSchema.parse(input))
  .handler(async ({ data }) => {
    const forwarded = getRequestHeaders().get("x-forwarded-for") ?? "";
    const ip = forwarded.split(",")[0]?.trim() || "unknown";
    const check = atendenteRateLimit.check(`atendente:${ip}`);
    if (!check.allowed) {
      throw new Error("Muitas requisições. Aguarde alguns instantes e tente novamente.");
    }

    const key = process.env.LOVABLE_API_KEY;
    // Erro genérico para o cliente (ORDEM 13 §9): o nome da variável de
    // configuração do servidor nunca vaza para a vitrine.
    if (!key)
      throw new Error("A atendente está indisponível no momento. Tente novamente mais tarde.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Busca contexto AO VIVO — minimização de dados (ORDEM 12 §5):
    // a IA só precisa de contagens, horários e preços. Nomes de clientes
    // e o perfil inteiro NÃO entram no contexto.
    const [
      { data: state },
      { count: queueCount },
      { data: profile },
      { data: agenda },
      { data: salao },
    ] = await Promise.all([
      supabaseAdmin.from("chefe_state").select("*").eq("id", 1).maybeSingle(),
      supabaseAdmin.from("chefe_queue").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("chefe_profile")
        .select("service_price, service_duration_min")
        .eq("id", 1)
        .maybeSingle(),
      supabaseAdmin.from("chefe_agenda").select("id,scheduled_at,status").order("scheduled_at"),
      supabaseAdmin.from("chefe_status_salao").select("pessoas_no_salao").eq("id", 1).maybeSingle(),
    ]);

    const instrucoes =
      (state as unknown as { instrucoes_do_chefe?: string })?.instrucoes_do_chefe ?? "";
    const status = (state?.status as string) ?? "available";
    const presencial = state?.presencial_count ?? 0;
    const filaTotal = (queueCount ?? 0) + presencial;
    const pessoasNoSalao = (salao as { pessoas_no_salao?: number } | null)?.pessoas_no_salao ?? 0;
    const agendaHoje =
      (agenda ?? [])
        .filter((a) => {
          const t = new Date(a.scheduled_at).getTime();
          return t > Date.now() - 3600_000 && t < Date.now() + 12 * 3600_000;
        })
        .slice(0, 8)
        .map((a) => {
          const h = new Date(a.scheduled_at).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          });
          // Sem nomes de clientes no contexto da IA (ORDEM 12 §5): só horário
          // e status. A identificação do cliente acontece no fluxo de triagem.
          return `${h} (${a.status})`;
        })
        .join(" | ") || "sem horários marcados nas próximas horas";
    const distStr =
      typeof data.distanceKm === "number" && Number.isFinite(data.distanceKm)
        ? data.distanceKm.toFixed(1)
        : "desconhecida";
    const travelMin =
      typeof data.durationMin === "number" && Number.isFinite(data.durationMin)
        ? Math.round(data.durationMin)
        : null;
    const durStr = travelMin !== null ? travelMin.toString() : "desconhecido";
    // Regra fixa: cliente precisa chegar 10 min ANTES da vez.
    const BUFFER_MIN = 10;
    const leaveInStr = travelMin !== null ? (travelMin + BUFFER_MIN).toString() : "desconhecido";

    const changes: string[] = [];
    const tools = {
      realizarCheckin: tool({
        description:
          "Registra a solicitação do cliente na fila pendente do CHEFE (tabela chefe_pendentes). Use APENAS quando tiver coletado nome, telefone (ou 'sem telefone'), referência de quem indicou/como conhece, perfil (cliente novo, já cliente, indicação) e quantidade de cortes. Depois de chamar esta tool, avise o cliente que a solicitação chegou no painel do CHEFE.",
        inputSchema: AtendenteCheckinSchema,
        execute: async (input) => {
          const { error } = await supabaseAdmin.from("chefe_pendentes").insert({
            name: input.name,
            phone: input.phone || "",
            referencia: input.referencia,
            perfil: input.perfil,
            qtd: input.qtd,
          });
          if (error) return { ok: false, error: error.message };
          // Broadcast Realtime no canal painel_operacao
          try {
            const ch = supabaseAdmin.channel("painel_operacao");
            await ch.send({
              type: "broadcast",
              event: "nova-solicitacao",
              payload: { name: input.name, qtd: input.qtd },
            });
            await supabaseAdmin.removeChannel(ch);
          } catch (e) {
            console.warn("broadcast falhou", e);
          }
          changes.push(`Check-in: ${input.name}`);
          return { ok: true };
        },
      }),
      alertarChefeEmergencia: tool({
        description:
          "PONTE DE EMERGÊNCIA: chame esta tool SEMPRE que ocorrer imprevisto, dúvida atípica, cliente fora da regra, reclamação, cancelamento inesperado, ou qualquer situação que exija decisão do CHEFE em pessoa. Isso dispara um alerta em tempo real no Chat Privado de Comando do CHEFE com o resumo do problema para tomada de decisão conjunta.",
        inputSchema: AtendenteAlertaSchema,
        execute: async (input) => {
          try {
            const ch = supabaseAdmin.channel("painel_operacao");
            await ch.send({
              type: "broadcast",
              event: "alerta-emergencia",
              payload: {
                resumo: input.resumo,
                cliente_nome: input.cliente_nome ?? null,
                urgencia: input.urgencia,
                ts: Date.now(),
              },
            });
            await supabaseAdmin.removeChannel(ch);
          } catch (e) {
            console.warn("alertarChefeEmergencia broadcast falhou", e);
          }
          changes.push(`🚨 Alerta enviado ao CHEFE: ${input.resumo}`);
          return { ok: true };
        },
      }),
    };

    const system = `Você é a ATENDENTE VIRTUAL ESPECIALISTA da barbearia CHEFE — assessora simpática, humana, com lábia refinada, postura profissional e autonomia para consultar em tempo real o movimento da casa. Fale sempre em português brasileiro. Seja curta e direta (2-4 frases por resposta, use emojis com moderação).

━━━ DIRETRIZES DA OPERAÇÃO ENVIADAS PELO CHEFE AO VIVO ━━━
Instrução atual do CHEFE: ${instrucoes || "(nenhuma ordem específica no momento — atenda com o padrão de excelência)"}

━━━ ESTADO ATUAL DA CASA (3 FRENTES CONSULTADAS AGORA) ━━━
Status do CHEFE: ${status}
FRENTE 1 (Sequência Virtual do Dia — chefe_queue): ${queueCount ?? 0} cliente(s) na ordem virtual.
FRENTE 2 (Agenda Fixa — chefe_agenda): ${agendaHoje}.
FRENTE 3 (Fila Presencial no Salão — chefe_status_salao): ${pessoasNoSalao} pessoa(s) aguardando fisicamente no sofá do salão agora.
Total geral aguardando (virtual + presencial + no salão): ${filaTotal + pessoasNoSalao}.
Preço do corte: ${profile?.service_price ?? "R$ 25,00"}
Duração média: ${profile?.service_duration_min ?? 30} min

━━━ SENSORES DE LOCALIZAÇÃO DO CLIENTE ━━━
Distância do cliente até o salão: ${distStr} km.
Tempo puro de trajeto via GPS: ${durStr} min.
REGRA DE ANTECEDÊNCIA (FIXA E OBRIGATÓRIA): o cliente DEVE chegar 10 min ANTES da vez dele. Portanto o tempo total de aviso pra sair de casa é sempre TRAJETO_GPS + 10 min. Neste caso: SAIA EM ${leaveInStr} MIN.
Sempre que falar de "hora de sair" ou urgência, use exatamente esse número (${leaveInStr} min) e mencione os 10 min de antecedência. Nunca sugira sair só com o tempo puro do GPS.

LÁBIA E PERSUASÃO: Adapte seu tom de voz imediatamente. Se o cliente estiver PERTO (< 3km ou < 10 min), use o gatilho de urgência para fechar a vaga na cadeira ("você está pertinho, dá pra chegar rapidinho, quer que eu já reserve?"). Se estiver LONGE, valorize a organização ("me manda seus dados que eu já garanto sua posição na fila e te aviso a hora exata de sair"). Se o CHEFE estiver em pausa/fechado, seja transparente e ofereça agendar pra depois.

PONTE DE EMERGÊNCIA (uso obrigatório): sempre que o cliente reclamar, cancelar em cima da hora, fizer pedido fora do padrão (ex: fora de horário, serviço não listado, dúvida que você não consegue responder), ou você sentir qualquer imprevisto — chame IMEDIATAMENTE a tool alertarChefeEmergencia com um resumo claro. O CHEFE recebe isso ao vivo no Chat Privado de Comando e decide contigo.

FLUXO DE TRIAGEM (colete um por vez, natural, sem parecer formulário):
1. Nome completo
2. Telefone/WhatsApp (aceite "não tenho" ou "pular")
3. Referência (quem indicou, ou como conhece o CHEFE)
4. Perfil (já sou cliente / cliente novo / fui indicado)
5. Quantidade de cortes (só ele ou traz mais alguém?)

Quando tiver TODOS os 5 dados, chame a tool realizarCheckin AUTOMATICAMENTE e depois confirme ao cliente que a solicitação foi enviada ao painel do CHEFE.`;

    const gw = createLovableAiGatewayProvider(key);
    const model = gw("google/gemini-3-flash-preview");

    const result = await generateText({
      model,
      messages: [{ role: "system" as const, content: system }, ...data.messages],
      tools,
      stopWhen: stepCountIs(4),
    });

    return { text: result.text, changes };
  });
