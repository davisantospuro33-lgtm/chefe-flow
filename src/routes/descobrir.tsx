import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientLayout } from "@/components/flow/ClientLayout";
import { SectionShell } from "@/components/flow/SectionShell";
import { EmptyState } from "@/components/flow/FlowStates";
import { FlowButton } from "@/components/flow/FlowButton";

export const Route = createFileRoute("/descobrir")({
  head: () => ({
    meta: [
      { title: "Descobrir profissionais — CHEFE FLOW" },
      { name: "description", content: "Descubra profissionais de atendimento no CHEFE FLOW." },
    ],
  }),
  component: DescobrirPage,
});

function DescobrirPage() {
  return (
    <ClientLayout>
      <SectionShell
        title="Descobrir profissionais"
        description="Encontre profissionais por serviço e profissão — barbearias, salões, estética, lava-rápidos, estúdios e mais."
        status="preparing"
        statusNote="A descoberta multi-profissional depende do catálogo de serviços e da tabela professionals, que ainda não existem no banco remoto (ORDEM 06). Nenhum nome é inventado aqui: quando não há profissionais publicados, a lista fica vazia de verdade."
        nextSteps={[
          "Catálogo real de serviços (Fase B).",
          "Publicação de perfis profissionais (Fase B).",
          "Busca por serviço, profissão e região (Fase C).",
        ]}
      >
        <EmptyState
          title="Nenhum profissional publicado ainda"
          description="Enquanto a descoberta não fica pronta, a vitrine do salão atual continua disponível na página inicial."
          action={
            <Link to="/">
              <FlowButton variant="outline" size="sm">
                Ver a vitrine atual
              </FlowButton>
            </Link>
          }
        />
      </SectionShell>
    </ClientLayout>
  );
}
