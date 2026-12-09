import { createFileRoute } from "@tanstack/react-router";
import { Reviews } from "@/components/chefe/Reviews";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/avaliacoes")({
  head: () => ({
    meta: [{ title: "Avaliações — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: AvaliacoesSection,
});

function AvaliacoesSection() {
  return (
    <SectionShell
      title="Avaliações"
      description="Avaliações recebidas dos clientes — dados reais do singleton."
      status="ready"
    >
      <Reviews />
    </SectionShell>
  );
}
