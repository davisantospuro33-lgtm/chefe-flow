import { createContext, useContext } from "react";
import type { AccessContext } from "@/lib/identity";

/**
 * Contexto de acesso profissional validado no servidor.
 * Fornecido pelo `ProfessionalAuthGate` quando o usuário é membro.
 * Filhos do painel leem daqui qual profissional está ativo — nunca de
 * localStorage, query string ou estado local não validado.
 */
export const ProfessionalAccessContext = createContext<AccessContext | null>(null);

export function useProfessionalAccess(): AccessContext {
  const context = useContext(ProfessionalAccessContext);
  if (!context) {
    throw new Error(
      "useProfessionalAccess deve ser usado dentro de <ProfessionalAuthGate> autenticado.",
    );
  }
  return context;
}
