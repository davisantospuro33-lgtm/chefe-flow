import { createFileRoute } from "@tanstack/react-router";
import { useChefeStore } from "@/lib/chefe-store";
import { SectionShell } from "@/components/flow/SectionShell";
import { FlowCard } from "@/components/flow/FlowCard";

export const Route = createFileRoute("/painel/perfil")({
  head: () => ({
    meta: [
      { title: "Perfil profissional — Painel CHEFE FLOW" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PerfilSection,
});

function PerfilSection() {
  const profile = useChefeStore((s) => s.profile);
  return (
    <SectionShell
      title="Perfil profissional"
      description="Identidade que o cliente vê na vitrine: nome, apresentação, contatos e região de atendimento."
      status="preparing"
      statusNote="A leitura abaixo vem do perfil real (singleton). A edição dedicada desta página chega na Fase B; hoje a edição acontece na aba Perfil da Visão geral."
      nextSteps={[
        "Editor próprio de perfil com validação (Fase B).",
        "Campo de categoria profissional (Fase F).",
        "Estado de publicação do perfil (publicado/rascunho).",
      ]}
    >
      <FlowCard
        title={profile.username || "Sem nome profissional"}
        description={profile.headline || undefined}
      >
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Apresentação</dt>
            <dd className="text-right text-foreground">{profile.bio || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Telefone oficial</dt>
            <dd className="text-right text-foreground">{profile.phoneOfficial || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Avaliação</dt>
            <dd className="text-right text-foreground">{profile.rating || "—"}</dd>
          </div>
        </dl>
      </FlowCard>
    </SectionShell>
  );
}
