import { createFileRoute } from "@tanstack/react-router";
import { AgendaAdmin } from "@/components/chefe/AgendaAdmin";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/agenda")({
  head: () => ({
    meta: [{ title: "Agenda — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: AgendaSection,
});

function AgendaSection() {
  return (
    <SectionShell
      title="Agenda"
      description="Agendamentos confirmados, cancelamentos e reagendamentos — dados reais do singleton."
      status="ready"
    >
      <AgendaAdmin />
    </SectionShell>
  );
}
