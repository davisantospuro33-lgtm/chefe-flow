import { FlaskConical } from "lucide-react";
import { LAB_MODE_LABELS, useLabMode, type LabMode } from "@/lib/lab-context";
import { cn } from "@/lib/utils";

/**
 * Seletor de contexto do Laboratório — ORDEM 11 (§3.3).
 *
 * Alterna apenas a VISUALIZAÇÃO (CEO / Profissional / Cliente). Não altera
 * a identidade autenticada nem concede privilégios: cada experiência
 * continua protegida pelo seu próprio gate no servidor.
 */
const MODES: LabMode[] = ["ceo", "professional", "client"];

export function ContextSwitcher() {
  const { mode, setMode, simulation, setSimulation } = useLabMode();

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Contexto do Laboratório"
        className="flex flex-wrap gap-1 rounded-lg border border-border p-1"
      >
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className={cn(
              "flex-1 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors",
              mode === m
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            {LAB_MODE_LABELS[m]}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Contexto ativo: <strong>{LAB_MODE_LABELS[mode]}</strong> — a identidade autenticada não muda
        ao alternar o contexto.
      </p>
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={simulation}
          onChange={(e) => setSimulation(e.target.checked)}
          className="h-4 w-4 accent-current"
        />
        <FlaskConical className="h-4 w-4" />
        Modo simulação (nenhuma reserva real, nenhuma notificação externa)
      </label>
    </div>
  );
}
