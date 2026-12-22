import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { servicoCompleto, precoNumero } from "@/lib/servicos-validacao";
import { useState } from "react";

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
  const [pessoas, setPessoas] = useState(1);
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

      {etapa === "atendimento" && servicos[0] && (
        <div className="mt-4 rounded-2xl bg-white/[0.04] px-4 py-4 ring-1 ring-white/10">
          <p className="text-sm font-bold text-white">Quantas pessoas serão atendidas?</p>
          <div className="mt-3 flex gap-2">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" onClick={() => setPessoas(n)}
                className={`flex-1 rounded-xl py-2.5 font-black ${pessoas === n ? "bg-blue-600 text-white" : "bg-white/10 text-zinc-300"}`}>
                {n} {n === 1 ? "pessoa" : "pessoas"}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-zinc-300">
            {servicos[0].nome} × {pessoas} · <strong className="text-white">{pessoas * servicos[0].tempoMin} min</strong> ·{" "}
            <strong className="text-cyan-300">R$ {(pessoas * precoNumero(servicos[0].preco)).toFixed(2).replace(".", ",")}</strong>
          </p>
          <p className="mt-1 text-xs text-zinc-500">Solicitar não confirma horário — a confirmação vem do profissional após verificar a capacidade.</p>
        </div>
      )}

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
