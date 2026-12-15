import { useChefeStore } from "@/lib/chefe-store";
import { useSchedule } from "@/lib/use-schedule";

export function AgentesEspecializados() {
  const servicos = useChefeStore((s) => s.servicos);
  const { presencial, queue, waitMinutes, nextFreeAt } = useSchedule();
  const hora = nextFreeAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const agentes = [
    { nome: "Recepção", texto: presencial > 0 ? `Orienta: ${presencial} presencial, encaixe aguardando prioridade.` : "Orienta: movimento livre para novos clientes." },
    { nome: "Serviços", texto: servicos.length ? `${servicos.length} serviços ativos no catálogo.` : "Nenhum serviço cadastrado ainda." },
    { nome: "Agenda", texto: `Próxima vaga estimada às ${hora}.` },
    { nome: "Fila e encaixe", texto: `${queue.length} aguardando · previsão ~${waitMinutes} min.` },
    { nome: "Smart Tracking", texto: "Previsão e hora de sair pela mesma fonte operacional." },
    { nome: "Coordenador", texto: "Recomenda, explica impacto e só executa com sua aprovação." },
  ];
  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Agentes especializados</p>
      <div className="mt-2 space-y-2">
        {agentes.map((a) => (
          <div key={a.nome} className="flex gap-3 rounded-2xl border border-border p-3">
            <b className="w-28 shrink-0 text-sm">{a.nome}</b>
            <p className="text-xs text-muted-foreground">{a.texto}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Consulta e recomendação livres; mudança sensível só com sua aprovação. WhatsApp oficial: estrutura preparada, aguardando credenciais.</p>
    </section>
  );
}
