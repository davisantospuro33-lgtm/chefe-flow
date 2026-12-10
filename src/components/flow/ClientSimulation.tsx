import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { FlowButton } from "./FlowButton";
import { FlowCard } from "./FlowCard";
import { SIMULATION_STEPS, nextSimulationStep, type SimulationStep } from "@/lib/client-simulation";

/**
 * Simulação da jornada do cliente — ORDEM 11 (§7).
 *
 * Máquina de estados LOCAL (nada é enviado ao servidor). Cada passo é
 * marcado como SIMULAÇÃO. Nenhuma reserva real é criada e nenhuma
 * notificação externa é disparada.
 */
export function ClientSimulation() {
  const [step, setStep] = useState<SimulationStep>("discover");
  const currentIndex = SIMULATION_STEPS.findIndex((s) => s.id === step);
  const next = nextSimulationStep(step);

  return (
    <FlowCard>
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4" />
        <h3 className="text-sm font-bold">Simulação da jornada do cliente</h3>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase">
          Simulação
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Estados locais apenas. Nenhuma reserva real, nenhum dado persistido, nenhuma notificação
        externa.
      </p>
      <ol className="mt-4 space-y-1">
        {SIMULATION_STEPS.map((s, i) => (
          <li
            key={s.id}
            className={
              i < currentIndex
                ? "text-xs font-semibold"
                : i === currentIndex
                  ? "text-xs font-bold underline"
                  : "text-xs text-muted-foreground"
            }
          >
            {i + 1}. {s.label}
            {i === currentIndex ? " (atual)" : ""}
          </li>
        ))}
      </ol>
      {next ? (
        <FlowButton className="mt-4" onClick={() => setStep(next)}>
          Avançar para {SIMULATION_STEPS.find((s) => s.id === next)?.label}
        </FlowButton>
      ) : (
        <FlowButton variant="secondary" className="mt-4" onClick={() => setStep("discover")}>
          Reiniciar simulação
        </FlowButton>
      )}
    </FlowCard>
  );
}
