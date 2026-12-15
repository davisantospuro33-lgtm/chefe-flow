import { useEffect, useState } from "react";
import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";
import { supabase } from "@/integrations/supabase/client";

export function RelogioOperacional() {
  const queue = useChefeStore((s) => s.queue);
  const profile = useChefeStore((s) => s.profile);
  const updateProfile = useChefeStore((s) => s.updateProfile);
  const { presencial } = useSchedule();
  const [inicio, setInicio] = useState<number | null>(null);
  const [chamado, setChamado] = useState<string | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const op = profile.operacao ?? { modalidade: "hibrido", prioridadePresencial: true, tom: "acolhedor" } as never;
  const tolerancia = (op as { toleranciaMin?: number }).toleranciaMin ?? 10;

  useEffect(() => {
    void supabase.from("chefe_state").select("atendimento_inicio,chamado_id").eq("id", 1).single()
      .then(({ data }) => {
        if (data?.atendimento_inicio) setInicio(new Date(data.atendimento_inicio as string).getTime());
        if (data?.chamado_id) setChamado(data.chamado_id as string);
      });
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const decorrido = inicio ? Math.floor((agora - inicio) / 1000) : 0;
  const mm = String(Math.floor(decorrido / 60)).padStart(2, "0");
  const ss = String(decorrido % 60).padStart(2, "0");
  const proximo = queue[0];
  const podeChamar = proximo && (!op.prioridadePresencial || presencial === 0) && chamado !== proximo.id;

  async function iniciar() {
    const iso = new Date().toISOString();
    setInicio(Date.now());
    await supabase.from("chefe_state").update({ atendimento_inicio: iso }).eq("id", 1);
  }
  async function concluir() {
    setInicio(null); setChamado(null);
    await supabase.from("chefe_state").update({ atendimento_inicio: null, chamado_id: null }).eq("id", 1);
  }
  async function chamar() {
    if (!proximo) return;
    setChamado(proximo.id);
    await supabase.from("chefe_state").update({ chamado_id: proximo.id }).eq("id", 1);
  }

  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Relógio operacional</p>
      <p className="mt-1 text-4xl font-black tabular-nums">{inicio ? `${mm}:${ss}` : "00:00"}</p>
      <p className="text-xs text-muted-foreground">{inicio ? "atendimento em andamento, reconstruído do banco" : "nenhum atendimento iniciado"}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void iniciar()} className="rounded-2xl bg-foreground py-2.5 text-xs font-black uppercase text-background">Iniciar</button>
        <button type="button" onClick={() => void concluir()} className="rounded-2xl border border-border py-2.5 text-xs font-black uppercase">Concluir</button>
      </div>
      <div className="mt-4 border-t border-border pt-3">
        <p className="text-sm font-black">{proximo ? `Próximo: ${proximo.name} · senha nº ${proximo.position}` : "Fila virtual vazia"}</p>
        <p className="text-xs text-muted-foreground">
          {chamado && proximo && chamado === proximo.id ? `Chamado! Tolerância de ${tolerancia} min.` :
            presencial > 0 && op.prioridadePresencial ? `${presencial} presencial na frente — chamada aguardando zerar.` : "Pronto para chamar."}
        </p>
        <button type="button" disabled={!podeChamar} onClick={() => void chamar()}
          className="mt-2 w-full rounded-2xl bg-foreground py-2.5 text-xs font-black uppercase text-background disabled:opacity-40">
          Chamar próximo
        </button>
        <label className="mt-3 flex items-center justify-between text-sm">
          <span>Tolerância (min)</span>
          <input type="number" min={0} max={60} value={tolerancia}
            onChange={(e) => void updateProfile({ operacao: { ...op, toleranciaMin: Number(e.target.value) } as never })}
            className="w-20 rounded-xl border border-border bg-background px-2 py-1.5 text-right" />
        </label>
      </div>
    </section>
  );
}
