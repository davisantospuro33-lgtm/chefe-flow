import { createFileRoute } from "@tanstack/react-router";
import { ConfigAI } from "@/components/chefe/ConfigAI";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/configuracoes")({
  head: () => ({
    meta: [{ title: "Configurações — Painel CEO CHEFE" }, { name: "robots", content: "noindex" }],
  }),
  component: ConfiguracoesSection,
});

function ConfiguracoesSection() {
  return (
    <SectionShell
      title="Configurações"
      description="IA de configuração, mapa e ajustes da operação."
      status="ready"
      statusNote="A IA de configuração existe. O tool runSQL (SQL arbitrário, V-07) foi removido na ORDEM 11 — FEATURE_DISABLED; o chat usa só as tools especializadas."
    >
      <ConfigAI />
    </SectionShell>
  );
}
