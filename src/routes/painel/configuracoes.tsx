import { createFileRoute } from "@tanstack/react-router";
import { ConfigAI } from "@/components/chefe/ConfigAI";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/configuracoes")({
  head: () => ({
    meta: [{ title: "Configurações — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: ConfiguracoesSection,
});

function ConfiguracoesSection() {
  return (
    <SectionShell
      title="Configurações"
      description="IA de configuração, mapa e ajustes da operação."
      status="ready"
      statusNote="A IA de configuração existe, mas o tool runSQL (SQL arbitrário) é um risco conhecido (V-07) e será removido na Fase D — esta página não o usa como funcionalidade."
    >
      <ConfigAI />
    </SectionShell>
  );
}
