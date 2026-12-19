import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Cena3D } from "@/components/chefe/Cena3D";
import { CEOChefeChat } from "@/components/chefe/CEOChefeChat";
import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { servicoCompleto } from "@/lib/servicos-validacao";
import { avaliarItensRecepcao } from "@/lib/recepcao-itens";
import { executarComando, type Operacao } from "@/lib/motor-lobinho";

export const Route = createFileRoute("/empresa-viva")({ component: EmpresaViva });

const ESTACOES = [
  "Recepção",
  "Serviços",
  "Agenda",
  "Fila e Encaixe",
  "Smart Tracking",
  "Coordenador",
] as const;
type Estacao = (typeof ESTACOES)[number];

const ROTULO_STATUS: Record<string, string> = {
  available: "Disponível agora",
  busy: "Em atendimento",
  break: "Em pausa",
  closed: "Encerrado",
};

function EmpresaViva() {
  const [estacao, setEstacao] = useState<Estacao>("Recepção");
  const [chatAberto, setChatAberto] = useState(false);
  const [comando, setComando] = useState("");
  const [resultado, setResultado] = useState<Operacao | null>(null);
  const [historico, setHistorico] = useState<Operacao[]>([]);
  const [falarResposta, setFalarResposta] = useState(false);
  const stage = useChefeStore((s) => s.stage);
  const syncConectado = useChefeStore((s) => s.syncConectado);
  const confirmAgenda = useChefeStore((s) => s.confirmAgenda);
  const aceitarPendente = useChefeStore((s) => s.aceitarPendente);
  const completeAndNext = useChefeStore((s) => s.completeAndNext);
  const startCut = useChefeStore((s) => s.startCut);
  const setStatusStore = useChefeStore((s) => s.setStatus);
  const [ouvindo, setOuvindo] = useState(false);
  const profile = useChefeStore((s) => s.profile);
  const bruto = useChefeStore((s) => s.status);
  const pendentes = useChefeStore((s) => s.pendentes);
  const queue = useChefeStore((s) => s.queue);
  const agenda = useChefeStore((s) => s.agenda);
  const presencialCount = useChefeStore((s) => s.presencialCount);
  const status = statusEfetivo(
    bruto,
    new Date(),
    profile.serviceOpenHour,
    profile.serviceCloseHour,
    profile.serviceDays,
    profile.origemSalva.expediente,
  );
  const servicosCompletos = profile.servicosLista.filter(servicoCompleto);
  const hoje = new Date();
  const agendaHoje = agenda.filter((a) => {
    const d = new Date(a.scheduledAt);
    return (
      d.getFullYear() === hoje.getFullYear() &&
      d.getMonth() === hoje.getMonth() &&
      d.getDate() === hoje.getDate()
    );
  });
  const confirmadosHoje = agendaHoje.filter((a) => a.status === "confirmado").length;
  const solicitacoesHoje = agendaHoje.filter((a) => a.status === "pendente").length;
  const itens = avaliarItensRecepcao(profile);
  const configurados = itens.filter((i) => i.estado === "configurado").length;

  const detalhe: Record<Estacao, string> = {
    Recepção: `${profile.brandName || "Seu espaço"} · ${ROTULO_STATUS[status]} · expediente ${profile.serviceOpenHour}h–${profile.serviceCloseHour}h · espaço ${configurados}/${itens.length} configurado`,
    Serviços:
      servicosCompletos.length > 0
        ? servicosCompletos.map((s) => `${s.nome} · R$ ${s.preco} · ${s.tempoMin} min`).join(" · ")
        : "Nenhum serviço completo salvo ainda. Cadastre nome, preço e duração no painel para a vitrine apresentar.",
    Agenda: `Hoje: ${confirmadosHoje} confirmado(s) · ${solicitacoesHoje} solicitação(ões) aguardando decisão`,
    "Fila e Encaixe": `Presenciais agora: ${presencialCount} · fila virtual: ${queue.length} · encaixes aguardando: ${pendentes.length}`,
    "Smart Tracking": `${ROTULO_STATUS[status]} · fila ${queue.length} · acompanhamento usa o mesmo motor da agenda e da fila`,
    Coordenador: `Assistente ${profile.mascote || "não escolhido"} coordena as seis áreas · ${configurados}/${itens.length} do espaço configurado · ${pendentes.length} encaixe(s) aguardando`,
  };

  const atividade: Record<string, boolean> = {
    Recepção: pendentes.length > 0 || solicitacoesHoje > 0,
    Serviços: false,
    Agenda: confirmadosHoje > 0,
    "Fila e Encaixe": queue.length > 0 || presencialCount > 0 || pendentes.length > 0,
    "Smart Tracking": status === "busy" || queue.length > 0,
    Coordenador: pendentes.length > 0,
  };
  const executar = async (texto: string) => {
    if (!texto.trim()) return;
    const futuras = agenda
      .filter((a) => a.status === "confirmado" && a.scheduledAt >= Date.now())
      .sort((a, b) => a.scheduledAt - b.scheduledAt);
    const op = await executarComando(
      texto,
      {
        statusRotulo: ROTULO_STATUS[status],
        expediente: `${profile.serviceOpenHour}h–${profile.serviceCloseHour}h`,
        servicos: servicosCompletos,
        solicitacoesAgenda: agenda
          .filter((a) => a.status === "pendente")
          .map((a) => ({
            id: a.id,
            nome: a.name,
            horario: new Date(a.scheduledAt).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          })),
        encaixes: pendentes.map((p) => ({ id: p.id, nome: p.name })),
        fila: [...queue]
          .sort((a, b) => a.position - b.position)
          .map((q) => ({ id: q.id, nome: q.name })),
        presenciais: presencialCount,
        agendaHojeConfirmados: confirmadosHoje,
        proximoHorario: futuras[0]
          ? new Date(futuras[0].scheduledAt).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : null,
        configurados,
        totalItens: itens.length,
        atendimentoAtivo: stage > 0 || status === "busy",
      },
      {
        confirmarAgenda: confirmAgenda,
        aceitarEncaixe: aceitarPendente,
        concluirEChamar: async () => {
          await completeAndNext();
          return useChefeStore.getState().stage === 0;
        },
        iniciarAtendimento: async () => {
          await startCut();
          await setStatusStore("busy");
          return useChefeStore.getState().stage > 0;
        },
        definirStatus: setStatusStore,
      },
    );
    setResultado(op);
    setHistorico((h) => [op, ...h].slice(0, 8));
    if (falarResposta && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const fala = new SpeechSynthesisUtterance(op.resposta);
      fala.lang = "pt-BR";
      window.speechSynthesis.speak(fala);
    }
  };
  const ouvir = () => {
    type Reconhecimento = {
      lang: string;
      onresult:
        | ((e: { results?: { [i: number]: { [j: number]: { transcript: string } } } }) => void)
        | null;
      onend: (() => void) | null;
      onerror: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => Reconhecimento;
      SpeechRecognition?: new () => Reconhecimento;
    };
    const Rec = w.webkitSpeechRecognition ?? w.SpeechRecognition;
    if (!Rec) {
      setResultado({
        id: "voz-indisponivel",
        comando: "",
        especialidade: "Coordenador",
        estado: "falhou",
        resposta: "Voz não disponível neste navegador. Digite o comando.",
        em: Date.now(),
      });
      return;
    }
    const rec = new Rec();
    rec.lang = "pt-BR";
    setOuvindo(true);
    rec.onresult = (e) => {
      const texto = e.results?.[0]?.[0]?.transcript ?? "";
      setComando(texto);
      void executar(texto);
    };
    rec.onend = () => setOuvindo(false);
    rec.onerror = () => setOuvindo(false);
    rec.start();
  };

  return (
    <main className="relative mx-auto min-h-screen w-full max-w-md overflow-hidden bg-[#07090f] pb-10 text-white">
      <div className="relative">
        <Cena3D altura={560} atividade={atividade} />
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,9,15,.55),transparent_35%,transparent_62%,#07090f)]"
          aria-hidden
        />
        <header className="absolute inset-x-0 top-0 p-5">
          <p className="text-[10px] font-black uppercase tracking-[.3em] text-amber-200/90">
            CEO CHEFE
          </p>
          <h1 className="mt-1 text-4xl font-black leading-none tracking-tight">
            Empresa
            <br />
            Viva<span className="text-amber-400">.</span>
          </h1>
          <p className="mt-2 text-sm font-semibold text-white/85">
            {profile.brandName || "Seu negócio"} · {ROTULO_STATUS[status]}
          </p>
          {!syncConectado && (
            <p className="mt-1 inline-block rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40">
              Sincronização ao vivo reconectando — dados podem estar desatualizados
            </p>
          )}
          <p className="text-xs text-white/60">
            Expediente {profile.serviceOpenHour}h–{profile.serviceCloseHour}h · espaço{" "}
            {configurados}/{itens.length} configurado
          </p>
        </header>
        <nav
          aria-label="Estações da Empresa Viva"
          className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-1.5"
        >
          {ESTACOES.map((nome) => (
            <button
              key={nome}
              type="button"
              onClick={() => setEstacao(nome)}
              aria-pressed={estacao === nome}
              className={
                estacao === nome
                  ? "rounded-full bg-white px-2 py-2.5 text-[11px] font-black text-black shadow-xl"
                  : "rounded-full bg-zinc-950/70 px-2 py-2.5 text-[11px] font-bold text-zinc-100 ring-1 ring-white/20 backdrop-blur"
              }
            >
              {nome}
            </button>
          ))}
        </nav>
      </div>
      <section aria-live="polite" className="px-5 pt-2">
        <p className="text-[10px] font-black uppercase tracking-[.28em] text-amber-200/80">
          Estação ativa
        </p>
        <h2 className="mt-1 text-3xl font-black tracking-tight">{estacao}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">{detalhe[estacao]}</p>
        <button
          type="button"
          onClick={() => setChatAberto(true)}
          className="mt-5 w-full rounded-full bg-white px-4 py-3.5 text-sm font-black text-black active:scale-[.98]"
        >
          Falar com seu assistente
        </button>
        <div className="mt-6">
          <p className="text-[10px] font-black uppercase tracking-[.28em] text-amber-200/80">
            Comando ao Lobinho
          </p>
          <div className="mt-2 flex gap-2">
            <input
              value={comando}
              onChange={(e) => setComando(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void executar(comando)}
              placeholder="Ex.: quais solicitações chegaram?"
              aria-label="Comando para o Lobinho"
              className="min-w-0 flex-1 rounded-full bg-white/[0.07] px-4 py-3 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-zinc-500"
            />
            <button
              type="button"
              onClick={ouvir}
              aria-label="Comando por voz"
              className="shrink-0 rounded-full bg-white/[0.07] px-4 py-3 text-sm font-black ring-1 ring-white/15"
            >
              {ouvindo ? "Ouvindo…" : "Voz"}
            </button>
            <button
              type="button"
              onClick={() => void executar(comando)}
              className="shrink-0 rounded-full bg-white px-4 py-3 text-sm font-black text-black"
            >
              Enviar
            </button>
          </div>
          {resultado && (
            <div
              aria-live="polite"
              className="mt-3 rounded-3xl bg-white/[0.05] p-4 ring-1 ring-white/10"
            >
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                {resultado.especialidade} · {resultado.estado} · {resultado.id}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-100">{resultado.resposta}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFalarResposta((v) => !v)}
            aria-pressed={falarResposta}
            className="mt-3 rounded-full bg-white/[0.07] px-4 py-2 text-[11px] font-black ring-1 ring-white/15"
          >
            Resposta falada: {falarResposta ? "ligada" : "desligada"}
          </button>
          {historico.length > 0 && (
            <div className="mt-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                Histórico de operações
              </p>
              <ul className="mt-2 space-y-1.5">
                {historico.map((op) => (
                  <li
                    key={op.id}
                    className="rounded-2xl bg-white/[0.04] px-3 py-2 text-[11px] text-zinc-300 ring-1 ring-white/[0.07]"
                  >
                    <span className="font-black text-zinc-100">
                      {op.especialidade} · {op.estado}
                    </span>{" "}
                    — {op.comando}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-center text-[11px] text-zinc-500">
            Lobinho na frente; Ursinho, Cachorrinho, Coelhinha, Gatinha e Raposinha nas estações —
            ponto verde só com atividade real.
          </p>
        </div>
      </section>
      <CEOChefeChat open={chatAberto} onClose={() => setChatAberto(false)} contexto="painel" />
    </main>
  );
}
