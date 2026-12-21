import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { servicoCompleto } from "@/lib/servicos-validacao";

/**
 * ORDEM 130 — jornada do cliente PRECISION EXPERIENCE.
 * Linha de estados sustentada só por dados reais: solicitação pendente
 * nunca aparece como confirmada; sem pedido, estado vazio projetado.
 */
export function JornadaCliente({ etapa }: { etapa: "atendimento" | "acompanhar" }) {
  const profile = useChefeStore((s) => s.profile);
  const agenda = useChefeStore((s) => s.agenda);
  const queue = useChefeStore((s) => s.queue);
  const stage = useChefeStore((s) => s.stage);
  const statusBruto = useChefeStore((s) => s.status);
  const status = statusEfetivo(
    statusBruto, new Date(), profile.serviceOpenHour, profile.serviceCloseHour,
    profile.serviceDays, profile.origemSalva.expediente,
  );
  const servicos = (profile.servicosLista ?? []).filter(servicoCompleto);
  const pendentes = agenda.filter((a) => a.status === "pendente").length;
  const confirmados = agenda.filter((a) => a.status === "confirmado").length;

  const passos = [
    { rotulo: "Solicitação enviada", ativo: pendentes + confirmados > 0 },
    { rotulo: "Aguardando confirmação do profissional", ativo: pendentes > 0 },
    { rotulo: "Confirmado", ativo: confirmados > 0 },
    { rotulo: "Em atendimento", ativo: stage > 0 },
    { rotulo: "Concluído", ativo: false },
  ];

  return (
    <section className="mx-auto w-full max-w-md px-5 pb-2 pt-6">
      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-300">
        {etapa === "atendimento" ? "Atendimento" : "Acompanhar"}
      </p>
      <h2 className="mt-1 text-3xl font-black leading-none text-white">
        {etapa === "atendimento" ? "Solicite seu horário." : "Seu atendimento, em tempo real."}
      </h2>
      <p className="mt-2 text-sm text-zinc-400">
        {status === "closed"
          ? "Estabelecimento encerrado no momento — você pode deixar sua solicitação."
          : status === "busy"
            ? "Atendimento em andamento agora."
            : "Aberto agora."}{" "}
        {servicos[0]
          ? `${servicos[0].nome} · R$ ${servicos[0].preco} · ${servicos[0].tempoMin} min.`
          : "Serviços em cadastro."}
      </p>

      <ol className="mt-5 space-y-0">
        {passos.map((p, i) => (
          <li key={p.rotulo} className="relative flex gap-3 pb-4">
            {i < passos.length - 1 && (
              <span className={`absolute left-[7px] top-4 h-full w-px ${p.ativo ? "bg-cyan-400/70" : "bg-white/10"}`} />
            )}
            <span className={`mt-1 h-[15px] w-[15px] shrink-0 rounded-full ring-2 ${p.ativo ? "bg-cyan-400 ring-cyan-400/40" : "bg-zinc-800 ring-white/10"}`} />
            <span className={`text-sm ${p.ativo ? "font-bold text-white" : "text-zinc-500"}`}>{p.rotulo}</span>
          </li>
        ))}
      </ol>
      {queue.length > 0 && (
        <p className="text-xs text-zinc-400">{queue.length} pessoa(s) na fila agora.</p>
      )}
      <p className="mt-1 text-xs text-zinc-500">
        Pendente não é confirmado: só vira compromisso quando o profissional confirma.
      </p>
    </section>
  );
}
