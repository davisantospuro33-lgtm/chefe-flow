import { createFileRoute } from "@tanstack/react-router";
import { useChefeStore } from "@/lib/chefe-store";
import { SectionShell } from "@/components/flow/SectionShell";
import { FlowCard } from "@/components/flow/FlowCard";

const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const Route = createFileRoute("/painel/horarios")({
  head: () => ({
    meta: [
      { title: "Horários e disponibilidade — Painel CHEFE FLOW" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HorariosSection,
});

function HorariosSection() {
  const profile = useChefeStore((s) => s.profile);
  const openDays = DAY_NAMES.filter((_, i) => profile.serviceDays.includes(i));
  return (
    <SectionShell
      title="Horários e disponibilidade"
      description="Dias de funcionamento, abertura, encerramento, intervalos e pausas."
      status="preparing"
      statusNote="A leitura abaixo vem do perfil real (singleton). A edição dedicada desta página chega na Fase B; hoje os horários são editados na Visão geral."
      nextSteps={[
        "Editor de horários por dia da semana (Fase B).",
        "Intervalos, pausas, férias e indisponibilidade.",
        "Limites de atendimento e capacidade por horário.",
      ]}
    >
      <FlowCard title="Funcionamento atual" description="Horários do serviço único.">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Abertura</dt>
            <dd className="text-right text-foreground">{profile.serviceOpenHour}h</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Encerramento</dt>
            <dd className="text-right text-foreground">{profile.serviceCloseHour}h</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Duração do atendimento</dt>
            <dd className="text-right text-foreground">{profile.serviceDurationMin} min</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Intervalo entre atendimentos</dt>
            <dd className="text-right text-foreground">{profile.serviceBufferMin} min</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Dias</dt>
            <dd className="text-right text-foreground">
              {openDays.length > 0 ? openDays.join(", ") : "—"}
            </dd>
          </div>
        </dl>
      </FlowCard>
    </SectionShell>
  );
}
