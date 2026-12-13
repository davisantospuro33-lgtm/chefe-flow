/**
 * Fuso horário oficial do estabelecimento — ORDEM 16 (§3).
 *
 * Até a ORDEM 15, a validação de horário de funcionamento extraía a hora
 * do offset declarado no ISO enviado pelo cliente. Isso significa que o
 * CLIENTE escolhia o fuso: bastava enviar `14:00-05:00` para um salão
 * em `-03:00` e a reserva das 16:00 locais era validada como 14:00.
 *
 * A partir daqui, o instante enviado é interpretado no fuso OFICIAL do
 * estabelecimento, resolvido no servidor:
 * 1. `chefe_profile.timezone` (coluna canônica — migration candidata
 *    `20261213000000_timezone_candidate.sql`; no futuro,
 *    `professionals.timezone` por profissional);
 * 2. na ausência da coluna/valor (antes da migration), o padrão
 *    documentado `America/Sao_Paulo` — explícito, testado e nunca
 *    derivado do cliente;
 * 3. valor armazenado inválido é ERRO de configuração explícito —
 *    nunca fallback silencioso, nunca offset do cliente.
 *
 * Perfil ausente também não pula mais a validação: a agenda responde
 * indisponível (fail-closed) em `bookAgendaEntry`.
 */

/** Padrão enquanto a coluna canônica não é aplicada. É o fuso do
 * estabelecimento atual; quando a migration rodar, o valor gravado
 * manda. Decisão registrada para o dono confirmar na implantação. */
export const DEFAULT_SALON_TIME_ZONE = "America/Sao_Paulo";

export function isValidTimeZone(value: string): boolean {
  // Nome IANA (Area/Cidade) ou UTC. Offset solto ("-03:00") é recusado
  // mesmo quando o Intl o aceita: offset não carrega regra de horário
  // de verão nem identidade do estabelecimento — é exatamente o que o
  // cliente declarava antes.
  if (value !== "UTC" && !/^[A-Za-z_]+\/[A-Za-z_+\-/]+$/.test(value)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export interface ResolvedTimeZone {
  timeZone: string;
  source: "profile" | "default";
}

/**
 * Resolve o fuso oficial a partir do valor armazenado.
 * - ausente/vazio → padrão documentado (pré-migration);
 * - presente e válido → o valor do perfil;
 * - presente e inválido → lança (configuração quebrada não vira
 *   validação frouxa).
 */
export function resolveSalonTimeZone(stored: string | null | undefined): ResolvedTimeZone {
  if (stored === null || stored === undefined || stored.trim() === "") {
    return { timeZone: DEFAULT_SALON_TIME_ZONE, source: "default" };
  }
  const timeZone = stored.trim();
  if (!isValidTimeZone(timeZone)) {
    throw new Error(
      `fuso horário do salão inválido na configuração (${timeZone}). Corrija o perfil do estabelecimento.`,
    );
  }
  return { timeZone, source: "profile" };
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface WallClock {
  /** Dia da semana no fuso oficial: 0=domingo … 6=sábado. */
  day: number;
  hour: number;
  minute: number;
}

/** Hora de parede de um instante absoluto, no fuso oficial. O offset do
 * ISO do cliente só define o instante — nunca a interpretação. */
export function wallClockInTimeZone(instant: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: WEEKDAY_INDEX[get("weekday")] ?? -1,
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
  };
}

export interface OperatingHours {
  openHour: number;
  closeHour: number;
  days: number[];
}

/** O instante cabe no funcionamento, interpretado no fuso oficial
 * (abertura <= hora < fechamento, dia permitido). */
export function isWithinOperatingHoursAt(
  hours: OperatingHours,
  timeZone: string,
  isoInstant: string,
): boolean {
  const instant = new Date(isoInstant);
  if (Number.isNaN(instant.getTime())) return false;
  const wall = wallClockInTimeZone(instant, timeZone);
  if (!hours.days.includes(wall.day)) return false;
  return wall.hour >= hours.openHour && wall.hour < hours.closeHour;
}
