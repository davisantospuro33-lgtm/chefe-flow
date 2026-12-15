import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";
import { MASCOTES } from "@/lib/mascotes";

const MODALIDADES = [
  { id: "chegada", nome: "Ordem de chegada", desc: "Presencial primeiro, sem agendamento." },
  { id: "encaixe", nome: "Encaixe virtual", desc: "Senha de casa, sequência em tempo real." },
  { id: "agenda", nome: "Agendamento antecipado", desc: "Horário garantido no calendário." },
  { id: "hibrido", nome: "Híbrido", desc: "Presencial, encaixe e agenda juntos." },
];
const TONS = ["elegante", "descontraido", "direto", "exclusivo", "acolhedor"];

export function CentralOperacao() {
  const profile = useChefeStore((s) => s.profile);
  const updateProfile = useChefeStore((s) => s.updateProfile);
  const { presencial, queue, waitMinutes } = useSchedule();
  const op = profile.operacao ?? { modalidade: "hibrido", prioridadePresencial: true, tom: "acolhedor" };
  const mascote = profile.mascote || "lobinho";
  const proposta = presencial > 2
    ? { titulo: "Proposta A — Prioridade presencial", texto: `${presencial} presenciais agora. Manter o encaixe aguardando protege quem já chegou. Impacto: previsão virtual sobe ~${waitMinutes} min.` }
    : presencial > 0
      ? { titulo: "Proposta B — Híbrido controlado", texto: `${presencial} presencial e ${queue.length} no encaixe. Liberar entradas limitadas mantém a sequência andando sem furar a prioridade.` }
      : { titulo: "Proposta — Liberar encaixes", texto: `Fila presencial zerada e ${queue.length} no encaixe. Momento de chamar a sequência virtual.` };
  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <div className="flex items-center gap-3">
        <img src={MASCOTES[mascote] ?? MASCOTES.lobinho} alt="" className="h-16 w-12 object-contain" />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Agente do profissional</p>
          <p className="text-sm font-black">{proposta.titulo}</p>
          <p className="text-xs text-muted-foreground">{proposta.texto}</p>
        </div>
      </div>
      <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Como você trabalha</p>
      <div className="grid grid-cols-2 gap-2">
        {MODALIDADES.map((m) => (
          <button key={m.id} type="button" onClick={() => void updateProfile({ operacao: { ...op, modalidade: m.id } })}
            className={`rounded-2xl p-3 text-left ${op.modalidade === m.id ? "bg-foreground text-background" : "border border-border"}`}>
            <b className="block text-sm">{m.nome}</b><small className="opacity-70">{m.desc}</small>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => void updateProfile({ operacao: { ...op, prioridadePresencial: !op.prioridadePresencial } })}
        className="mt-3 flex w-full items-center justify-between rounded-2xl border border-border p-3 text-left">
        <span><b className="block text-sm">Prioridade presencial</b><small className="text-muted-foreground">Encaixe aguarda zerar a fila do local</small></span>
        <b>{op.prioridadePresencial ? "ON" : "OFF"}</b>
      </button>
      <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Tom com o cliente</p>
      <div className="flex flex-wrap gap-2">
        {TONS.map((tom) => (
          <button key={tom} type="button" onClick={() => void updateProfile({ operacao: { ...op, tom } })}
            className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${op.tom === tom ? "bg-foreground text-background" : "border border-border"}`}>{tom}</button>
        ))}
      </div>
    </section>
  );
}
