/**
 * Máquina de estados da simulação da jornada do cliente — ORDEM 11 (§7).
 *
 * Estados LOCAIS (nada é enviado ao servidor): descobrir → vitrine →
 * serviços → solicitação simulada → acompanhamento. Nenhuma reserva real
 * é criada e nenhuma notificação externa é disparada.
 */
export type SimulationStep =
  | "discover"
  | "showcase"
  | "services"
  | "requested"
  | "confirmed"
  | "in-queue"
  | "done";

export const SIMULATION_STEPS: { id: SimulationStep; label: string }[] = [
  { id: "discover", label: "Descoberta" },
  { id: "showcase", label: "Vitrine" },
  { id: "services", label: "Serviços" },
  { id: "requested", label: "Solicitação enviada" },
  { id: "confirmed", label: "Solicitação confirmada" },
  { id: "in-queue", label: "Na fila" },
  { id: "done", label: "Atendimento concluído" },
];

export function nextSimulationStep(step: SimulationStep): SimulationStep | null {
  const index = SIMULATION_STEPS.findIndex((s) => s.id === step);
  if (index < 0 || index + 1 >= SIMULATION_STEPS.length) return null;
  return SIMULATION_STEPS[index + 1]!.id;
}
