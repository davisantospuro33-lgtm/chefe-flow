import { createFileRoute } from "@tanstack/react-router";
import { QueueList } from "@/components/chefe/QueueList";
import { SortableQueue } from "@/components/chefe/SortableQueue";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/fila")({
  head: () => ({
    meta: [{ title: "Fila — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: FilaSection,
});

function FilaSection() {
  return (
    <SectionShell
      title="Fila"
      description="Pessoas aguardando, posição, encaixes e conclusão do atendimento — dados reais do singleton."
      status="ready"
    >
      <div className="space-y-6">
        <SortableQueue />
        <QueueList />
      </div>
    </SectionShell>
  );
}
