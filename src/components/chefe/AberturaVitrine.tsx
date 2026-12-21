import { useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { servicoCompleto } from "@/lib/servicos-validacao";
import { MASCOTES } from "@/lib/mascotes";

/**
 * ORDEM 131 — abertura + catálogo da vitrine PRECISION EXPERIENCE.
 * Só dados reais salvos; seleção leva ao Atendimento (onSolicitar).
 */
export function AberturaVitrine({ onSolicitar }: { onSolicitar?: () => void }) {
  const profile = useChefeStore((s) => s.profile);
  const statusBruto = useChefeStore((s) => s.status);
  const status = statusEfetivo(
    statusBruto, new Date(), profile.serviceOpenHour, profile.serviceCloseHour,
    profile.serviceDays, profile.origemSalva.expediente,
  );
  const servicos = (profile.servicosLista ?? []).filter(servicoCompleto);
  const [selecionado, setSelecionado] = useState(0);
  const mascoteImg = MASCOTES[profile.mascote] ?? MASCOTES.lobinho;
  const mascoteNome = profile.mascote ? profile.mascote[0].toUpperCase() + profile.mascote.slice(1) : "Lobinho";
  const rotulo = status === "closed" ? "Encerrado agora" : status === "busy" ? "Atendendo agora" : status === "break" ? "Em pausa" : "Aberto agora";

  return (
    <section className="relative px-5 pb-4 pt-8">
      <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">CEO CHEFE</p>
      <h1 className="mt-2 text-[42px] font-black leading-[0.95] text-white">
        {profile.brandName || "CHEFE"}
      </h1>
      <div className="mt-3 flex items-center gap-3">
        <span className={`h-2.5 w-2.5 rounded-full ${status === "closed" ? "bg-zinc-500" : "bg-cyan-400"}`} />
        <p className="text-sm font-semibold text-zinc-200">
          {rotulo} · {String(profile.serviceOpenHour).padStart(2, "0")}h–{String(profile.serviceCloseHour).padStart(2, "0")}h
        </p>
      </div>

      <div className="mt-6 flex items-end gap-4">
        <img src={mascoteImg} alt={mascoteNome} className="h-36 w-36 rounded-[28px] object-cover ring-1 ring-white/10" />
        <div className="pb-1">
          <p className="text-lg font-black leading-tight text-white">O {mascoteNome} te recebe.</p>
          <p className="mt-1 text-sm leading-snug text-zinc-400">
            Escolha o serviço, solicite e acompanhe em tempo real. Sem fila invisível.
          </p>
        </div>
      </div>

      <h2 className="mt-8 text-[11px] font-black uppercase tracking-[0.3em] text-zinc-400">Serviços</h2>
      <div className="mt-3 space-y-2">
        {servicos.length === 0 && (
          <p className="rounded-2xl bg-white/[0.04] px-4 py-4 text-sm text-zinc-400">Serviços em cadastro.</p>
        )}
        {servicos.map((s, i) => (
          <button
            key={`${s.nome}-${i}`}
            type="button"
            onClick={() => setSelecionado(i)}
            className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left ring-1 transition ${
              selecionado === i ? "bg-blue-600/20 ring-blue-400/60" : "bg-white/[0.04] ring-white/10"
            }`}
          >
            <span>
              <span className="block text-base font-black text-white">{s.nome}</span>
              <span className="text-xs text-zinc-400">{s.tempoMin} minutos</span>
            </span>
            <span className="text-lg font-black text-cyan-300">R$ {s.preco}</span>
          </button>
        ))}
      </div>

      {servicos[selecionado] && (
        <button
          type="button"
          onClick={onSolicitar}
          className="mt-5 w-full rounded-2xl bg-blue-600 py-4 text-base font-black text-white"
        >
          Solicitar {servicos[selecionado].nome} · R$ {servicos[selecionado].preco}
        </button>
      )}
      <p className="mt-2 text-center text-xs text-zinc-500">
        A solicitação fica pendente até o profissional confirmar.
      </p>
    </section>
  );
}
