import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "./useTheme";
import { themePreferenceLabel } from "@/lib/theme";

/**
 * Botão de tema monocromático.
 * Cicla: sistema → claro → escuro → sistema.
 * Ícones usam currentColor (sem cor de destaque) para manter a identidade
 * monocromática do CHEFE FLOW.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { preference, cyclePreference } = useTheme();

  const Icon = preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;
  const next = preference === "system" ? "claro" : preference === "light" ? "escuro" : "do sistema";

  return (
    <button
      type="button"
      onClick={cyclePreference}
      className={`inline-flex items-center justify-center rounded-full border border-border bg-background p-2 text-foreground transition-colors hover:bg-accent ${className}`}
      title={`${themePreferenceLabel(preference)} — clicar muda para tema ${next}`}
      aria-label={`${themePreferenceLabel(preference)}. Ativar tema ${next}`}
      aria-live="polite"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
