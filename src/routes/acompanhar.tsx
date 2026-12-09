import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientLayout } from "@/components/flow/ClientLayout";
import { SectionShell } from "@/components/flow/SectionShell";
import { EmptyState } from "@/components/flow/FlowStates";
import { FlowButton } from "@/components/flow/FlowButton";

const JOURNEY_STEPS = [
  "Descobrir um profissional",
  "Ver serviços e preços",
  "Consultar disponibilidade",
  "Solicitar agendamento ou entrar na fila",
  "Receber confirmação",
  "Acompanhar posição e espera",
  "Receber notificações e alertas de chegada",
  "Comparecer e avaliar o atendimento",
];

export const Route = createFileRoute("/acompanhar")({
  head: () => ({
    meta: [
      { title: "Acompanhar atendimento — CHEFE FLOW" },
      {
        name: "description",
        content: "Acompanhe sua posição na fila e a chegada do seu atendimento.",
      },
    ],
  }),
  component: AcompanharPage,
});

function AcompanharPage() {
  return (
    <ClientLayout>
      <SectionShell
        title="Acompanhar atendimento"
        description="Sua posição na fila, o tempo estimado e os alertas de chegada — tudo com dados reais, sem estimativa inventada."
        status="preparing"
        statusNote="O acompanhamento conectado ao motor operacional chega na Fase E. Hoje o acompanhamento existe no app legado (página inicial), para o salão único."
        nextSteps={[
          "Entrada na fila ligada ao motor operacional (Fase D).",
          "Notificações e alertas de chegada com consentimento (Fase E).",
          "Estimativa de deslocamento com localização autorizada (Fase E).",
        ]}
      >
        <EmptyState
          title="Nenhum atendimento em acompanhamento"
          description="Quando você entrar na fila ou agendar um horário, o acompanhamento aparece aqui — com a posição real e a espera calculada de dados reais."
          action={
            <Link to="/">
              <FlowButton variant="outline" size="sm">
                Ir para a vitrine atual
              </FlowButton>
            </Link>
          }
        />
        <section aria-label="Como vai funcionar" className="mt-6">
          <h2 className="text-sm font-semibold text-foreground">Como vai funcionar</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {JOURNEY_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      </SectionShell>
    </ClientLayout>
  );
}
