import { createContext, useContext } from "react";

/**
 * Contexto do Laboratório (modo + simulação) — ORDEM 11 (§3.3).
 *
 * Arquivo separado (sem componente): o modo (CEO / Profissional / Cliente)
 * é APENAS navegação/visualização e NUNCA altera a identidade autenticada
 * nem concede privilégios. A simulação, quando ligada, marca todas as ações
 * simuladas como tal.
 */
export type LabMode = "ceo" | "professional" | "client";

export const LAB_MODE_KEY = "ceo-chefe-lab-mode";

export const LAB_MODE_LABELS: Record<LabMode, string> = {
  ceo: "Modo CEO",
  professional: "Modo Profissional",
  client: "Modo Cliente",
};

export interface LabContextValue {
  mode: LabMode;
  setMode: (mode: LabMode) => void;
  simulation: boolean;
  setSimulation: (on: boolean) => void;
}

export const LabContext = createContext<LabContextValue | null>(null);

export function useLabMode(): LabContextValue {
  const context = useContext(LabContext);
  if (!context) {
    throw new Error("useLabMode deve ser usado dentro de <LabProvider>.");
  }
  return context;
}
