// Regra central de status operacional (ORDENS 85-89, fechamento).
// Uma única decisão para vitrine, painel, chat, Copiloto, Smart Tracking e motor:
// - "available" só existe com expediente realmente salvo, válido e vigente agora.
// - Expediente ausente/inválido nunca vira disponibilidade presumida.
// - Decisões manuais do profissional (busy/break/closed) são preservadas.
// - Status desconhecido não é tratado como disponível.
// - Expediente que atravessa a meia-noite (ex.: 18h-2h) é suportado: a madrugada
//   pertence ao dia de atendimento anterior.
export type StatusOperacional = "available" | "busy" | "break" | "closed";

function horaValida(h: number): boolean {
  return Number.isFinite(h) && h >= 0 && h < 24;
}

export function expedienteValido(abre: number, fecha: number, dias: number[]): boolean {
  if (!horaValida(abre) || !horaValida(fecha) || abre === fecha) return false;
  if (!Array.isArray(dias) || dias.length === 0) return false;
  return dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
}

export function dentroExpediente(
  agora: Date,
  abre: number,
  fecha: number,
  dias: number[],
  expedienteSalvo = true,
): boolean {
  if (!expedienteSalvo || !expedienteValido(abre, fecha, dias)) return false;
  const hora = agora.getHours() + agora.getMinutes() / 60;
  const dia = agora.getDay();
  if (fecha > abre) return dias.includes(dia) && hora >= abre && hora < fecha;
  // Atravessa a meia-noite: noite do dia cadastrado ou madrugada do dia seguinte.
  const diaAnterior = (dia + 6) % 7;
  return (dias.includes(dia) && hora >= abre) || (dias.includes(diaAnterior) && hora < fecha);
}

export function statusEfetivo(
  status: string,
  agora: Date,
  abre: number,
  fecha: number,
  dias: number[],
  expedienteSalvo = true,
): StatusOperacional {
  if (status === "busy" || status === "break" || status === "closed") return status;
  if (status !== "available") return "closed";
  return dentroExpediente(agora, abre, fecha, dias, expedienteSalvo) ? "available" : "closed";
}
