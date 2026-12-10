import { createContext, useContext } from "react";

/**
 * Contexto de identidade do CEO dentro do Laboratório — ORDEM 11.
 *
 * Arquivo separado (sem componente) para o lint não reclamar de
 * react-refresh: o user id da sessão validada vive aqui e é fornecido pelo
 * CeoGate.
 */
export const CeoIdentityContext = createContext<{ userId: string } | null>(null);

/** User id da sessão validada (disponível só dentro do Laboratório). */
export function useCeoIdentity(): { userId: string } {
  const context = useContext(CeoIdentityContext);
  if (!context) {
    throw new Error("useCeoIdentity deve ser usado dentro do Laboratório.");
  }
  return context;
}
