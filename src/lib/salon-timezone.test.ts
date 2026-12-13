// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import {
  DEFAULT_SALON_TIME_ZONE,
  isValidTimeZone,
  isWithinOperatingHoursAt,
  resolveSalonTimeZone,
  wallClockInTimeZone,
  type OperatingHours,
} from "./salon-timezone";

/**
 * Fuso oficial do estabelecimento — ORDEM 16 (§3).
 *
 * O defeito corrigido: a validação de horário usava o offset do ISO do
 * cliente (o cliente escolhia o fuso). Agora o instante é interpretado
 * no fuso oficial resolvido no servidor.
 */

const SP = "America/Sao_Paulo";
const HOURS: OperatingHours = { openHour: 9, closeHour: 20, days: [0, 2, 3, 4, 5, 6] };
// 2026-12-11 é sexta-feira; 2026-12-13 domingo; 2026-12-14 segunda.

describe("resolveSalonTimeZone", () => {
  it("ausente/vazio → padrão documentado (pré-migration)", () => {
    expect(resolveSalonTimeZone(null)).toEqual({
      timeZone: DEFAULT_SALON_TIME_ZONE,
      source: "default",
    });
    expect(resolveSalonTimeZone(undefined).source).toBe("default");
    expect(resolveSalonTimeZone("  ").source).toBe("default");
  });

  it("valor válido do perfil manda", () => {
    expect(resolveSalonTimeZone("America/Fortaleza")).toEqual({
      timeZone: "America/Fortaleza",
      source: "profile",
    });
  });

  it("valor inválido é erro explícito, nunca fallback silencioso", () => {
    expect(() => resolveSalonTimeZone("Marte/Olympus")).toThrow(/inválido/);
    expect(() => resolveSalonTimeZone("-03:00")).toThrow(/inválido/);
  });

  it("isValidTimeZone reconhece IANA e recusa offset solto", () => {
    expect(isValidTimeZone(SP)).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("-03:00")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("wallClockInTimeZone", () => {
  it("interpreta o instante no fuso oficial, não no offset do cliente", () => {
    // Cliente declara 14:00-05:00; no salão (-03:00) são 16:00.
    const wall = wallClockInTimeZone(new Date("2026-12-11T14:00:00-05:00"), SP);
    expect(wall).toEqual({ day: 5, hour: 16, minute: 0 });
  });

  it("o mesmo instante escrito em fusos diferentes dá a mesma parede", () => {
    const a = wallClockInTimeZone(new Date("2026-12-11T14:30:00-03:00"), SP);
    const b = wallClockInTimeZone(new Date("2026-12-11T17:30:00Z"), SP);
    const c = wallClockInTimeZone(new Date("2026-12-11T12:30:00-05:00"), SP);
    expect(a).toEqual({ day: 5, hour: 14, minute: 30 });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("virada de dia: UTC já é sábado, salão ainda é sexta à noite", () => {
    // 2026-12-12T02:30Z = 2026-12-11 23:30 em São Paulo (sexta).
    expect(wallClockInTimeZone(new Date("2026-12-12T02:30:00Z"), SP)).toEqual({
      day: 5,
      hour: 23,
      minute: 30,
    });
  });

  it("virada de mês/ano: 2027-01-01T02:00Z ainda é 2026 no salão", () => {
    // 2026-12-31 23:00 em São Paulo, quinta-feira.
    expect(wallClockInTimeZone(new Date("2027-01-01T02:00:00Z"), SP)).toEqual({
      day: 4,
      hour: 23,
      minute: 0,
    });
  });

  it("horário de verão (America/New_York): salto e retorno", () => {
    // Spring forward 2026-03-08: 02:00 EST → 03:00 EDT. 07:30Z = 03:30 EDT.
    expect(wallClockInTimeZone(new Date("2026-03-08T07:30:00Z"), "America/New_York").hour).toBe(3);
    // Fall back 2026-11-01: 02:00 EDT → 01:00 EST. 06:30Z = 01:30 EST.
    expect(wallClockInTimeZone(new Date("2026-11-01T06:30:00Z"), "America/New_York").hour).toBe(1);
  });
});

describe("isWithinOperatingHoursAt", () => {
  it("aceita dentro do horário em dia permitido", () => {
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T09:00:00-03:00")).toBe(true);
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T19:59:00-03:00")).toBe(true);
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-13T10:00:00-03:00")).toBe(true);
  });

  it("rejeita abertura/fechamento e fora do expediente", () => {
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T08:59:00-03:00")).toBe(false);
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T20:00:00-03:00")).toBe(false);
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T23:00:00-03:00")).toBe(false);
  });

  it("o truque do offset não passa: 18:00-05:00 são 20:00 no salão", () => {
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T18:00:00-05:00")).toBe(false);
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-11T17:00:00-05:00")).toBe(true);
  });

  it("rejeita dia não permitido e ISO inválido", () => {
    expect(isWithinOperatingHoursAt(HOURS, SP, "2026-12-14T10:00:00-03:00")).toBe(false);
    expect(isWithinOperatingHoursAt(HOURS, SP, "amanhã")).toBe(false);
  });
});

describe("migration candidata de timezone (PGlite)", { timeout: 120000 }, () => {
  let db: PGlite;
  const candidate = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261213000000_timezone_candidate.sql"),
    "utf-8",
  );
  const rollback = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261213000000_timezone_candidate.rollback.sql"),
    "utf-8",
  );

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create table public.chefe_profile (
        id integer primary key,
        username text
      );
      insert into public.chefe_profile (id, username) values (1, 'chefe');
    `);
  }, 120000);

  afterAll(async () => {
    await db?.close();
  }, 30000);

  it("sem professionals: cria a coluna, backfill e NOT NULL", async () => {
    await db.exec(candidate);
    const { rows } = await db.query<{ timezone: string }>(
      `select timezone from public.chefe_profile where id = 1`,
    );
    expect(rows[0]?.timezone).toBe("America/Sao_Paulo");
    await expect(
      db.query(`update public.chefe_profile set timezone = null where id = 1`),
    ).rejects.toThrow();
  });

  it("com professionals: a coluna por profissional também é criada", async () => {
    await db.exec(`
      create table public.professionals (id uuid primary key default gen_random_uuid());
      insert into public.professionals default values;
    `);
    await db.exec(candidate);
    const { rows } = await db.query<{ timezone: string }>(
      `select timezone from public.professionals`,
    );
    expect(rows[0]?.timezone).toBe("America/Sao_Paulo");
  });

  it("rollback remove as duas colunas", async () => {
    await db.exec(rollback);
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from information_schema.columns
        where table_schema = 'public' and column_name = 'timezone'`,
    );
    expect(rows[0]?.n).toBe(0);
  });
});

describe("bookAgendaEntry usa o fuso oficial (estático)", () => {
  const src = readFileSync(resolve(__dirname, "client-checkin.functions.ts"), "utf-8");

  it("resolve o fuso no servidor e valida no fuso oficial", () => {
    expect(src).toContain("resolveSalonTimeZone(profile.timezone)");
    expect(src).toContain("isWithinOperatingHoursAt(operating, timeZone, data.scheduledAt)");
    expect(src).not.toContain("isWithinOperatingHours(operating");
  });

  it("perfil ausente não pula a validação (fail-closed)", () => {
    expect(src).toContain("Agenda indisponível: configuração do salão não encontrada");
  });
});
