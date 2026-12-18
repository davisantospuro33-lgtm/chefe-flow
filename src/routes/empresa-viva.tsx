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
    <main className="mx-auto min-h-screen w-full max-w-md bg-black p-4 pb-28 text-white">
      <h1 className="mb-1 text-xl font-black">CEO CHEFE · Empresa Viva</h1>
      <p className="mb-3 text-sm text-zinc-400">
        {ROTULO_STATUS[status]} · toque numa estação para ver os dados reais dela.
      </p>
      <Cena3D />
      <nav aria-label="Estações da Empresa Viva" className="mt-3 grid grid-cols-3 gap-2">
        {ESTACOES.map((nome) => (
          <button
            key={nome}
            type="button"
            onClick={() => setEstacao(nome)}
            aria-pressed={estacao === nome}
            className={
              estacao === nome
                ? "rounded-2xl bg-white px-2 py-3 text-xs font-black text-black"
                : "rounded-2xl border border-white/15 bg-zinc-950 px-2 py-3 text-xs font-bold text-zinc-200"
            }
          >
            {nome}
          </button>
        ))}
      </nav>
      <section
        aria-live="polite"
        className="mt-3 rounded-3xl border border-white/15 bg-zinc-950/90 p-4"
      >
        <h2 className="font-black">{estacao}</h2>
        <p className="mt-1 text-sm leading-relaxed text-zinc-300">{detalhe[estacao]}</p>
      </section>
      <button
        type="button"
        onClick={() => setChatAberto(true)}
        className="mt-3 w-full rounded-2xl bg-white px-4 py-3 text-sm font-black text-black"
      >
        Falar com seu assistente
      </button>
      <CEOChefeChat open={chatAberto} onClose={() => setChatAberto(false)} contexto="painel" />
    </main>
  );
}
