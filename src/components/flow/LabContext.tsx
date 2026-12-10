import { useEffect, useState, type ReactNode } from "react";
import { appendAdminAudit } from "@/lib/admin-audit";
import { LAB_MODE_KEY, LAB_MODE_LABELS, LabContext, type LabMode } from "@/lib/lab-context";

function readStoredMode(): LabMode {
  try {
    const raw = localStorage.getItem(LAB_MODE_KEY);
    if (raw === "ceo" || raw === "professional" || raw === "client") return raw;
  } catch {
    // sem armazenamento: padrão CEO.
  }
  return "ceo";
}

export function LabProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<LabMode>("ceo");
  const [simulation, setSimulationState] = useState(false);

  useEffect(() => {
    setModeState(readStoredMode());
  }, []);

  function setMode(next: LabMode) {
    setModeState((prev) => {
      if (prev === next) return prev;
      appendAdminAudit({
        actor: "ceo",
        action: "lab.mode",
        detail: `${LAB_MODE_LABELS[prev]} → ${LAB_MODE_LABELS[next]}`,
      });
      try {
        localStorage.setItem(LAB_MODE_KEY, next);
      } catch {
        // preferência não persistida; o modo em memória continua valendo.
      }
      return next;
    });
  }

  function setSimulation(on: boolean) {
    setSimulationState(on);
    appendAdminAudit({
      actor: "ceo",
      action: on ? "lab.simulation.on" : "lab.simulation.off",
    });
  }

  return (
    <LabContext.Provider value={{ mode, setMode, simulation, setSimulation }}>
      {children}
    </LabContext.Provider>
  );
}
