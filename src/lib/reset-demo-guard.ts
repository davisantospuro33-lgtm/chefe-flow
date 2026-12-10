/**
 * Proteção do resetDemo — ORDEM 11 (§11.3).
 *
 * O reset apaga a fila inteira e zera o estado: exige confirmação explícita
 * (o tipo exige `{ confirmed: true }`) e é recusado em produção. A
 * confirmação na UI usa ConfirmDialog; o guarda aqui é a segunda camada
 * (a função no store recusa sem `confirmed` mesmo se chamada direto).
 */
export function canResetDemo({ confirmed, isProd }: { confirmed: boolean; isProd: boolean }): {
  allowed: boolean;
  reason?: string;
} {
  if (isProd) {
    return { allowed: false, reason: "resetDemo desabilitado em produção." };
  }
  if (!confirmed) {
    return { allowed: false, reason: "resetDemo exige confirmação explícita." };
  }
  return { allowed: true };
}
