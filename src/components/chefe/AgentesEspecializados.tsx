import { useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";
import { MASCOTES } from "@/lib/mascotes";
import { servicoCompleto } from "@/lib/servicos-validacao";

type Msg = { de: "voce" | "agente"; texto: string };

export function AgentesEspecializados() {
  const servicos = useChefeStore((s) => s.servicos).filter(servicoCompleto);
  const mascote = useChefeStore((s) => s.profile.mascote) || "lobinho";
  const marca = useChefeStore((s) => s.profile.brandName) || "CHEFE";
  const { presencial, queue, waitMinutes, nextFree } = useSchedule();
  const hora = nextFree ? new Date(nextFree).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "sem vaga";
  const agentes = [
    { nome: "Recepção", abertura: presencial > 0 ? `${presencial} presencial agora, encaixe aguardando prioridade.` : "Movimento livre para novos clientes.", sugestoes: ["Como está a fila?", "Qual a espera?"] },
    { nome: "Serviços", abertura: servicos.length ? `${servicos.length} serviço(s) ativo(s) no catálogo.` : "Nenhum serviço cadastrado ainda.", sugestoes: ["Quais serviços?", "Preços e duração?"] },
    { nome: "Agenda", abertura: `Próxima vaga estimada às ${hora} — previsão, não confirmação.`, sugestoes: ["Próxima vaga?", "Tem horário hoje?"] },
    { nome: "Fila e encaixe", abertura: `${queue.length} aguardando · previsão ~${waitMinutes} min.`, sugestoes: ["Como está a fila?", "Por que a espera?"] },
    { nome: "Smart Tracking", abertura: "Previsão e hora de sair pela mesma fonte operacional.", sugestoes: ["Qual a previsão?", "Quando sair?"] },
    { nome: "Coordenador", abertura: "Recomendo, explico impacto e só executo com sua aprovação.", sugestoes: ["O que você recomenda?", "Como está a operação?"] },
  ];
  const [ativo, setAtivo] = useState(0);
  const [historico, setHistorico] = useState<Record<number, Msg[]>>({});
  const [pergunta, setPergunta] = useState("");
  const [pendente, setPendente] = useState<number | null>(null);
  const updateProfile = useChefeStore((s) => s.updateProfile);
  const operacao = useChefeStore((s) => s.profile.operacao);
  const agente = agentes[ativo];
  const msgs = historico[ativo] ?? [{ de: "agente" as const, texto: agente.abertura }];

  function responder(q: string) {
    const t = q.toLowerCase();
    const atraso = t.match(/atras\D*(\d+)\s*(min)?/);
    if (atraso) { setPendente(Number(atraso[1])); return `Identifiquei atraso de ${atraso[1]} minutos. Afeta ${queue.length} aguardando e recalcula previsões. Diga "confirmo" para registrar ou "cancela" para desistir — nada muda sem seu OK.`; }
    if (t.includes("cancela") && pendente !== null) { setPendente(null); return "Cancelado. Nenhuma alteração foi registrada."; }
    if (t.includes("confirmo")) {
      if (pendente === null) return "Não há operação aguardando confirmação — confirmação antiga não autoriza alteração nova.";
      const min = pendente; setPendente(null);
      void updateProfile({ operacao: { ...operacao, atrasoMin: min, atrasoEm: new Date().toISOString() } });
      return `Confirmado e registrado: atraso de ${min} minutos gravado na operação, previsões recalculadas sobre a fonte única. Recarregue a página para comprovar a persistência. Notificações aguardam autorização.`;
    }
    if (t.includes("situa") || t.includes("agora") || t.includes("aconteceu") || t.includes("opera")) return `Agora: ${presencial} presencial, ${queue.length} no encaixe, previsão ~${waitMinutes} min, próxima vaga ${hora}.`;
    if (t.includes("fila") || t.includes("opera")) return `${presencial} presencial e ${queue.length} no encaixe. Previsão ~${waitMinutes} min.`;
    if (t.includes("hor") || t.includes("agenda") || t.includes("vaga")) return `Próxima vaga estimada às ${hora}. É previsão da fonte operacional, não horário confirmado.`;
    if (t.includes("servi") || t.includes("preço") || t.includes("preco") || t.includes("dura")) return servicos.length ? servicos.map((s) => `${s.nome}: R$ ${s.preco}, ${s.tempoMin} min`).join(" · ") : "Nenhum serviço cadastrado — não vou inventar preço.";
    if (t.includes("espera") || t.includes("demora")) return presencial > 0 ? `A espera vem dos ${presencial} presenciais com prioridade configurada.` : "Sem fila presencial; a espera é só da sequência virtual.";
    if (t.includes("sair") || t.includes("previs")) return `Previsão atual ~${waitMinutes} min. Distância em linha reta e rota real são coisas diferentes; sem provedor de rotas, não invento trânsito.`;
    if (t.includes("recomend")) return presencial > 2 ? "Recomendo prioridade presencial até zerar, com seu OK — nada muda sem aprovação." : "Operação tranquila; recomendo manter a modalidade atual.";
    return "Posso responder sobre fila, agenda, serviços, espera e previsão com os dados reais. Fora disso, encaminho pra você decidir.";
  }
  function enviar(texto = pergunta) {
    const q = texto.trim();
    if (!q) return;
    setHistorico((h) => ({ ...h, [ativo]: [...msgs, { de: "voce", texto: q }, { de: "agente", texto: responder(q) }] }));
    setPergunta("");
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-background">
      <div className="border-b border-border p-4">
        <div className="flex items-center gap-3">
          <img src={MASCOTES[mascote] ?? MASCOTES.lobinho} alt="" className="h-14 w-11 object-contain" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Agentes especializados · {marca}</p>
            <p className="text-xs text-muted-foreground"><span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Disponível · assistente {mascote}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {Object.entries(MASCOTES).map(([nome, img]) => (
            <div key={nome} className="rounded-2xl border border-border p-2 text-center">
              <img src={img} alt="" className="mx-auto h-16 object-contain" />
              <p className="text-[11px] font-bold capitalize">{nome}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {agentes.map((a, i) => (
            <button key={a.nome} type="button" onClick={() => setAtivo(i)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${ativo === i ? "bg-foreground text-background" : "border border-border"}`}>{a.nome}</button>
          ))}
        </div>
      </div>
      <div className="max-h-80 space-y-2 overflow-y-auto p-4">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.de === "voce" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.de === "voce" ? "bg-foreground text-background" : "border border-border"}`}>{m.texto}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 px-4 pb-2">
        {agente.sugestoes.map((s) => (
          <button key={s} type="button" onClick={() => enviar(s)} className="rounded-full border border-border px-3 py-1 text-xs">{s}</button>
        ))}
      </div>
      <div className="flex gap-2 border-t border-border p-3">
        <input value={pergunta} onChange={(e) => setPergunta(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && enviar()}
          placeholder={`Conversar com ${agente.nome}...`}
          className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-3 py-2.5 text-sm" />
        <button type="button" aria-label="Falar" onClick={() => {
          const w = window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void; start: () => void } };
          if (!w.webkitSpeechRecognition) { setPergunta(""); return; }
          const rec = new w.webkitSpeechRecognition(); rec.lang = "pt-BR";
          rec.onresult = (e) => enviar(e.results[0][0].transcript);
          rec.start();
        }} className="rounded-2xl border border-border px-3 text-sm">🎤</button>
        <button type="button" onClick={() => enviar()} className="rounded-2xl bg-foreground px-4 text-xs font-black uppercase text-background">Enviar</button>
      </div>
      <p className="px-4 pb-3 text-[11px] text-muted-foreground">Respostas por regras sobre dados reais, sem IA generativa simulada. Mudança sensível só com sua aprovação. WhatsApp oficial aguardando credenciais.</p>
    </section>
  );
}
