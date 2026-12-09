import { createFileRoute } from "@tanstack/react-router";
import { useChefeStore } from "@/lib/chefe-store";
import { SectionShell } from "@/components/flow/SectionShell";
import { EmptyState } from "@/components/flow/FlowStates";
import { FlowCard } from "@/components/flow/FlowCard";

export const Route = createFileRoute("/painel/solicitacoes")({
  head: () => ({
    meta: [{ title: "Solicitações — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: SolicitacoesSection,
});

function SolicitacoesSection() {
  const pendentes = useChefeStore((s) => s.pendentes);
  return (
    <SectionShell
      title="Solicitações"
      description="Solicitações recebidas, pendentes, aceitas e recusadas."
      status="preparing"
      statusNote="A lista abaixo é real (pendentes do singleton). Aceitar e recusar hoje acontece na Visão geral; os botões de ação dedicados desta página chegam na Fase D."
      nextSteps={[
        "Ações de aceitar/recusar nesta página (Fase D).",
        "Histórico de solicitações com estados.",
        "Solicitações ligadas a professional_id (multi-profissional).",
      ]}
    >
      {pendentes.length === 0 ? (
        <EmptyState
          title="Nenhuma solicitação pendente"
          description="Quando um cliente pedir um encaixe ou solicitar um horário, ele aparece aqui."
        />
      ) : (
        <div className="space-y-3">
          {pendentes.map((item) => (
            <FlowCard key={item.id} title={item.name} description={item.referencia || undefined}>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Perfil</dt>
                  <dd className="text-foreground">{item.perfil}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Quantidade</dt>
                  <dd className="text-foreground">{item.qtd}</dd>
                </div>
              </dl>
            </FlowCard>
          ))}
        </div>
      )}
    </SectionShell>
  );
}
