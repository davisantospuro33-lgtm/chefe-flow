import { createContext, useContext } from "react";
import type { ResolvedTheme, ThemePreference } from "@/lib/theme";

export interface ThemeContextValue {
  /** Preferência escolhida pelo usuário (ou "system"). */
  preference: ThemePreference;
  /** Tema efetivamente aplicado na interface. */
  resolved: ResolvedTheme;
  /** Define a preferência e persiste. */
  setPreference: (preference: ThemePreference) => void;
  /** Avança no ciclo system → light → dark → system. */
  cyclePreference: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme deve ser usado dentro de <ThemeProvider>.");
  return context;
}
