import { createFileRoute } from "@tanstack/react-router";
import { useChefeStore } from "@/lib/chefe-store";
import { SectionShell } from "@/components/flow/SectionShell";
import { FlowCard } from "@/components/flow/FlowCard";

export const Route = createFileRoute("/painel/servicos")({
  head: () => ({
    meta: [
      { title: "Catálogo de serviços — Painel CHEFE FLOW" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ServicosSection,
});

function ServicosSection() {
  const mainService = useChefeStore((s) => s.mainService);
  return (
    <SectionShell
      title="Catálogo de serviços"
      description="Serviços oferecidos, com preço, duração, descrição e disponibilidade."
      status="planned"
      statusNote="Hoje a plataforma tem um único serviço (modelo singleton). O catálogo com vários serviços por profissional é a Fase B e depende do modelo multi-profissional (tabela services) — ainda não existe no banco remoto (ORDEM 06)."
      nextSteps={[
        "Criar a tabela services com professional_id (Fase A/B).",
        "CRUD de serviços no painel (criar, editar, arquivar).",
        "Preço, duração, descrição e regras por serviço.",
      ]}
    >
      <FlowCard
        title="Serviço atual (único)"
        description="Limite do modelo singleton — não é um catálogo."
      >
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Serviço</dt>
            <dd className="text-right font-medium text-foreground">{mainService.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Preço</dt>
            <dd className="text-right text-foreground">{mainService.price}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Duração</dt>
            <dd className="text-right text-foreground">{mainService.duration}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Horários</dt>
            <dd className="text-right text-foreground">{mainService.hours}</dd>
          </div>
        </dl>
      </FlowCard>
    </SectionShell>
  );
}
