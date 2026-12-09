import { createFileRoute } from "@tanstack/react-router";
import { StoriesManager } from "@/components/chefe/StoriesManager";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/portfolio")({
  head: () => ({
    meta: [{ title: "Portfólio — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: PortfolioSection,
});

function PortfolioSection() {
  return (
    <SectionShell
      title="Portfólio"
      description="Fotos e trabalhos que aparecem na vitrine do cliente — dados reais do singleton."
      status="ready"
    >
      <StoriesManager />
    </SectionShell>
  );
}
