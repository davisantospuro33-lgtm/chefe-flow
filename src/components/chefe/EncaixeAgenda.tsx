import { useState } from "react";
import { Zap, Calendar } from "lucide-react";
import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";
import { precoNumero, servicoCompleto } from "@/lib/servicos-validacao";
import { QueueList } from "./QueueList";
import { AgendaBooking } from "./AgendaBooking";

export function EncaixeAgenda() {
  const servicos = useChefeStore((s) => s.servicos).filter(servicoCompleto);
  const modalidade = useChefeStore((s) => s.profile.operacao?.modalidade) ?? "hibrido";
  const { presencial, queue, waitMinutes, nextFree } = useSchedule();
  const [modo, setModo] = useState<"encaixe" | "agenda">("encaixe");
  const [sel, setSel] = useState<string[]>([]);
  const escolhidos = servicos.filter((s) => sel.includes(s.id));
  const totalPreco = escolhidos.reduce((a, s) => a + precoNumero(s.preco), 0);
  const totalTempo = escolhidos.reduce((a, s) => a + (s.tempoMin || 0), 0);
  const movimento = presencial > 0 ? "FILA VIRTUAL EM ESPERA" : queue.length > 2 ? "MOVIMENTO INTENSO" : queue.length > 0 ? "MOVIMENTO MODERADO" : "MOVIMENTO TRANQUILO";
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[.2em] text-muted-foreground">Encaixe + Agenda inteligentes</p>
        <h3 className="mt-1 text-2xl font-black leading-tight">Escolhe o serviço. Garante sua vaga.</h3>
        <p className="mt-1 text-xs font-bold uppercase tracking-widest text-emerald-400">{movimento}{presencial > 0 ? ` · ${presencial} presencial na frente, por ordem de chegada` : ""}</p>
      </div>
      {servicos.length > 0 && (
        <div className="space-y-2">
          {servicos.map((s) => {
            const on = sel.includes(s.id);
            return (
              <button key={s.id} type="button" onClick={() => setSel(on ? sel.filter((x) => x !== s.id) : [...sel, s.id])}
                className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-left ${on ? "border-foreground bg-foreground/10" : "border-border bg-background"}`}>
                <span><b className="block text-sm">{s.nome}</b><small className="text-muted-foreground">{s.tempoMin} min</small></span>
                <b>{precoNumero(s.preco).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b>
              </button>
            );
          })}
          {escolhidos.length > 0 && <p className="text-sm font-black">Total: {totalPreco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · {totalTempo} min</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setModo("encaixe")} className={`rounded-2xl p-3.5 text-left ${modo === "encaixe" ? "bg-foreground text-background" : "border border-border"}`}>
          <Zap className="h-5 w-5" /><b className="mt-1 block text-sm">Entrar na sequência</b>
          <small className="opacity-70">{presencial > 0 ? "aguardando zerar a presencial" : `espera ~${waitMinutes} min`}</small>
        </button>
        <button type="button" onClick={() => setModo("agenda")} className={`rounded-2xl p-3.5 text-left ${modo === "agenda" ? "bg-foreground text-background" : "border border-border"}`}>
          <Calendar className="h-5 w-5" /><b className="mt-1 block text-sm">Garantir horário</b>
          <small className="opacity-70">{nextFree ? `vaga livre ${new Date(nextFree).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "consultar vagas"}</small>
        </button>
      </div>
      {modo === "encaixe" ? <QueueList /> : <AgendaBooking />}
    </div>
  );
}
