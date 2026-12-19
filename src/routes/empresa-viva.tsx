import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Cena3D } from "@/components/chefe/Cena3D";
import { CEOChefeChat } from "@/components/chefe/CEOChefeChat";
import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { servicoCompleto } from "@/lib/servicos-validacao";
import { avaliarItensRecepcao } from "@/lib/recepcao-itens";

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

  return (
    <main className="relative mx-auto min-h-screen w-full max-w-md overflow-hidden bg-[#07090f] pb-10 text-white">
      <div className="relative">
        <Cena3D altura={560} />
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
        <p className="mt-3 text-center text-[11px] text-zinc-500">
          Um protagonista coordena as seis especialidades nos bastidores.
        </p>
      </section>
      <CEOChefeChat open={chatAberto} onClose={() => setChatAberto(false)} contexto="painel" />
    </main>
  );
}
