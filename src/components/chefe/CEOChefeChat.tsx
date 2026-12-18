import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, BadgeCheck, Smile } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { atendentePublicaChat } from "@/lib/atendente-publica.functions";
import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import type { Missao, EstadoMissao } from "@/lib/missoes";
import { responderRecepcao } from "@/lib/chat-recepcao";
import { avaliarItensRecepcao } from "@/lib/recepcao-itens";
import { MASCOTES } from "@/lib/mascotes";

interface Props {
  open: boolean;
  onClose: () => void;
  contexto?: string;
}

type Msg = { id: string; role: "user" | "assistant"; text: string; time: string };

type Area = "home" | "copiloto" | "mapa" | "painel";

const AREAS: Record<Area, { rotulo: string; saudacao: string; sugestoes: string[] }> = {
  home: {
    rotulo: "Vitrine",
    saudacao:
      "Olá! Seja bem-vindo. Posso apresentar os serviços, consultar disponibilidade e explicar o acompanhamento.",
    sugestoes: [
      "Quais serviços vocês oferecem?",
      "Ver horários disponíveis",
      "Como funciona o atendimento?",
      "Quero solicitar atendimento",
    ],
  },
  copiloto: {
    rotulo: "Atendimento",
    saudacao:
      "Você está no Atendimento. Posso explicar agenda, fila e encaixes e orientar seu próximo passo com os dados disponíveis.",
    sugestoes: [
      "Como está a fila agora?",
      "Qual é o próximo horário disponível?",
      "Como funciona o encaixe?",
      "Qual é a previsão de espera?",
    ],
  },
  mapa: {
    rotulo: "Acompanhar",
    saudacao:
      "Você está em Acompanhar. Vou te ajudar com o estado real do atendimento, sem inventar distância, rota ou previsão.",
    sugestoes: [
      "Qual é o estado do meu atendimento?",
      "Quantas pessoas estão à frente?",
      "Qual é a previsão de espera?",
      "O que acontece quando chegar minha vez?",
    ],
  },
  painel: {
    rotulo: "Painel",
    saudacao:
      "Você está no seu painel. Posso ler sua operação real — status, fila, solicitações e pendências — e orientar a próxima ação, sem inventar dado.",
    sugestoes: [
      "Como está minha operação?",
      "Tenho solicitações pendentes?",
      "O que falta configurar?",
      "Como está a fila agora?",
    ],
  },
};

const areaDe = (contexto?: string): Area =>
  contexto === "copiloto" || contexto === "mapa" || contexto === "painel" ? contexto : "home";

const ROTULO_MISSAO: Record<EstadoMissao, string> = {
  identificada: "Missão identificada",
  analisando: "Analisando",
  "aguardando-informacao": "Aguardando sua informação",
  "aguardando-confirmacao": "Aguardando confirmação",
  executando: "Executando",
  "concluida-com-evidencia": "Concluída com evidência",
  falhou: "Falhou — sem sucesso falso",
  intervencao: "Precisa de intervenção",
};

const EMOJIS = ["😀", "😎", "🔥", "👍", "🙏", "❤️", "🤝", "⏰"];

const now = () =>
  new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function CEOChefeChat({ open, onClose, contexto }: Props) {
  const chat = useServerFn(atendentePublicaChat);
  const profile = useChefeStore((s) => s.profile);
  const statusBruto = useChefeStore((s) => s.status);
  const status = statusEfetivo(statusBruto, new Date(), profile.serviceOpenHour, profile.serviceCloseHour, profile.serviceDays, profile.origemSalva.expediente);
  const presencialCount = useChefeStore((s) => s.presencialCount);
  const queue = useChefeStore((s) => s.queue);
  const pendentes = useChefeStore((s) => s.pendentes);
  const agenda = useChefeStore((s) => s.agenda);
  const area = areaDe(contexto);
  const mascote = profile.mascote || "lobinho";
  const [messages, setMessages] = useState<Msg[]>([
    { id: "welcome", role: "assistant", text: AREAS[area].saudacao, time: now() },
  ]);
  const [input, setInput] = useState("");
  const [missoes, setMissoes] = useState<Missao[]>([]);
  const areaAnterior = useRef<Area>(area);
  // Troca de área atualiza o contexto sem trocar o avatar nem apagar a conversa:
  // conversa nova recebe a saudação da área; conversa em andamento recebe um aviso curto.
  useEffect(() => {
    if (!open) return;
    const mudou = areaAnterior.current !== area;
    areaAnterior.current = area;
    setMessages((m) => {
      if (m.length <= 1) {
        return [{ id: "welcome", role: "assistant", text: AREAS[area].saudacao, time: now() }];
      }
      if (!mudou) return m;
      return [
        ...m,
        {
          id: `ctx-${area}-${Date.now()}`,
          role: "assistant",
          text: `Agora você está em ${AREAS[area].rotulo}. ${AREAS[area].saudacao}`,
          time: now(),
        },
      ];
    });
  }, [open, area]);
  const [typing, setTyping] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250);
  }, [open]);

  // Mensagem de recepção definida no painel vale só para a recepção da Vitrine,
  // sem apagar a orientação contextual de Atendimento/Acompanhar.
  useEffect(() => {
    if (!profile.aiGreeting || area !== "home") return;
    setMessages((prev) =>
      prev.length <= 1
        ? prev.map((m) => (m.id === "welcome" ? { ...m, text: profile.aiGreeting } : m))
        : prev,
    );
  }, [profile.aiGreeting, area]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || typing) return;
    setShowEmoji(false);
    setInput("");
    const userMsg: Msg = { id: `u-${Date.now()}`, role: "user", text, time: now() };
    const history = [...messages, userMsg];
    setMessages(history);
    const missaoId = `m-${Date.now()}`;
    setMissoes((prev) => [...prev, { id: missaoId, objetivo: text, estado: "executando" }]);
    setTyping(true);
    const concluirMissao = (estado: EstadoMissao, evidencia?: string) =>
      setMissoes((prev) =>
        prev.map((m) => (m.id === missaoId ? { ...m, estado, evidencia } : m)),
      );
    try {
      // Intenções conhecidas respondem dos dados reais já carregados, sem
      // depender do provedor generativo (ausente no Preview = missão falhava).
      const local = responderRecepcao(text, {
        marca: profile.brandName || "profissional",
        status,
        servicos: profile.servicosLista,
        servicosSalvos: profile.origemSalva.servicos,
        abre: profile.serviceOpenHour,
        fecha: profile.serviceCloseHour,
        dias: profile.serviceDays,
        expedienteSalvo: profile.origemSalva.expediente,
        presencial: presencialCount,
        encaixe: queue.length,
        // Dados do profissional só entram na conversa do painel, nunca na do cliente.
        ...(area === "painel"
          ? {
              pendentes: pendentes.length,
              agendaHojeConfirmados: agenda.filter((a) => {
                const d = new Date(a.scheduledAt);
                const h = new Date();
                return (
                  a.status === "confirmado" &&
                  d.getFullYear() === h.getFullYear() &&
                  d.getMonth() === h.getMonth() &&
                  d.getDate() === h.getDate()
                );
              }).length,
              pendenciasConfig: avaliarItensRecepcao(profile)
                .filter((i) => i.estado !== "configurado")
                .map((i) => i.rotulo),
            }
          : {}),
      });
      if (local) {
        concluirMissao(local.estado, local.evidencia);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", text: local.texto, time: now() },
        ]);
        return;
      }
      const res = await chat({
        data: {
          contexto: area,
          messages: history
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.text })),
        },
      });
      const textoResposta = res?.text?.trim();
      if (!textoResposta) throw new Error("resposta vazia");
      concluirMissao("concluida-com-evidencia", "resposta recebida do servidor");
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: textoResposta, time: now() },
      ]);
    } catch {
      setMissoes((prev) => prev.map((m) => m.id === missaoId ? { ...m, estado: "falhou" } : m));
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: "Tive uma instabilidade agora ⚠️ Tenta mandar de novo em instantes.",
          time: now(),
        },
      ]);
    } finally {
      setTyping(false);
      inputRef.current?.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="fixed inset-0 z-[120] mx-auto flex w-full max-w-md flex-col bg-background text-foreground"
        >
          {/* Header */}
          <header className="flex items-center gap-3 border-b border-border/60 bg-background/90 px-3 py-3 backdrop-blur-xl">
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted"
              aria-label="Fechar chat"
            >
              <X size={20} />
            </button>
            <div className="h-11 w-10 shrink-0">
              <img
                src={MASCOTES[mascote] ?? MASCOTES.lobinho}
                alt="Assistente CEO CHEFE"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h2 className="truncate text-sm font-bold">CEOCHEFE</h2>
              <BadgeCheck size={14} className="text-foreground" />
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-foreground" />
                {typing
                  ? "digitando..."
                  : `${AREAS[area].rotulo} · ${status === "available" ? "disponível agora" : "online"}`}
              </p>
            </div>
          </header>

          {/* Sugestões */}
          <div className="flex flex-wrap gap-2 border-b border-border/40 px-3 py-2">
            {AREAS[area].sugestoes.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="max-w-full rounded-full border border-border bg-muted px-3 py-1.5 text-left text-[11px] font-semibold leading-snug text-foreground transition active:scale-95"
              >
                {s}
              </button>
            ))}
          </div>

          {missoes.length > 0 && (
            <div className="space-y-1.5 border-b border-border/40 px-3 py-2">
              {missoes.slice(-3).map((m) => (
                <div key={m.id} className="rounded-xl border border-border bg-muted/60 px-3 py-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wide">{ROTULO_MISSAO[m.estado]}</span>
                  <span className="block truncate text-muted-foreground">{m.objetivo}</span>
                  {m.evidencia && <span className="block text-muted-foreground">{m.evidencia}</span>}
                </div>
              ))}
            </div>
          )}
          {/* Mensagens */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-4">
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed shadow-sm ${
                    m.role === "user"
                      ? "rounded-br-sm bg-primary text-primary-foreground"
                      : "rounded-bl-sm border border-border/60 bg-muted/60 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <span className="mt-1 block text-right text-[9px] opacity-60">{m.time}</span>
                </div>
              </motion.div>
            ))}

            {typing && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-border/60 bg-muted/60 px-4 py-3">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="h-1.5 w-1.5 rounded-full bg-foreground"
                      animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                      transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Emojis */}
          <AnimatePresence>
            {showEmoji && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex flex-wrap gap-1 overflow-hidden border-t border-border/40 px-3 py-2"
              >
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => setInput((v) => v + e)}
                    className="rounded-lg px-2 py-1 text-xl transition active:scale-90 hover:bg-muted"
                  >
                    {e}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-center gap-2 border-t border-border/60 bg-background/90 px-3 py-3 backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              className="rounded-full p-2 text-muted-foreground transition hover:bg-muted"
              aria-label="Emojis"
            >
              <Smile size={20} />
            </button>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Mensagem para o CEOCHEFE..."
              className="flex-1 rounded-full border border-border bg-muted/60 px-4 py-2.5 text-[13px] outline-none transition focus:border-foreground/60"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition active:scale-95 disabled:opacity-40"
              aria-label="Enviar mensagem"
            >
              <Send size={18} />
            </button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}