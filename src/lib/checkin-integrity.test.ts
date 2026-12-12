// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isWithinOperatingHours, scheduledWallClock, type OperatingHours } from "./client-checkin";

/**
 * Integridade dos check-ins — ORDEM 15 (§5).
 *
 * Prova a validação de estado sem I/O (hora/dia no fuso do próprio ISO)
 * e, por teste estático, que as server functions rejeitam duplicidade,
 * passado e fora de horário — sem afirmar atomicidade que não existe
 * (a corrida de posição segue residual, documentada no código).
 */

const HOURS: OperatingHours = { openHour: 9, closeHour: 20, days: [0, 2, 3, 4, 5, 6] };

describe("scheduledWallClock", () => {
  it("extrai dia da semana e hora no fuso do próprio ISO", () => {
    // 2026-12-11 é sexta-feira; 2026-12-13 é domingo; 2026-12-14 é segunda.
    expect(scheduledWallClock("2026-12-11T14:30:00-03:00")).toEqual({ day: 5, hour: 14 });
    expect(scheduledWallClock("2026-12-13T09:00:00-03:00")).toEqual({ day: 0, hour: 9 });
    expect(scheduledWallClock("2026-12-14T10:00:00-03:00")).toEqual({ day: 1, hour: 10 });
    expect(scheduledWallClock("2026-12-11T14:30:00Z")).toEqual({ day: 5, hour: 14 });
  });

  it("rejeita string fora do formato", () => {
    expect(scheduledWallClock("amanhã às 14h")).toBeNull();
    expect(scheduledWallClock("2026-12-11")).toBeNull();
  });
});

describe("isWithinOperatingHours", () => {
  it("aceita dentro do horário em dia permitido", () => {
    expect(isWithinOperatingHours(HOURS, "2026-12-11T09:00:00-03:00")).toBe(true);
    expect(isWithinOperatingHours(HOURS, "2026-12-11T19:59:00-03:00")).toBe(true);
    expect(isWithinOperatingHours(HOURS, "2026-12-13T10:00:00-03:00")).toBe(true);
  });

  it("rejeita fora do horário", () => {
    expect(isWithinOperatingHours(HOURS, "2026-12-11T08:59:00-03:00")).toBe(false);
    expect(isWithinOperatingHours(HOURS, "2026-12-11T20:00:00-03:00")).toBe(false);
    expect(isWithinOperatingHours(HOURS, "2026-12-11T23:00:00-03:00")).toBe(false);
  });

  it("rejeita dia não permitido (segunda-feira fora da lista)", () => {
    expect(isWithinOperatingHours(HOURS, "2026-12-14T10:00:00-03:00")).toBe(false);
  });

  it("rejeita ISO inválido", () => {
    expect(isWithinOperatingHours(HOURS, "amanhã")).toBe(false);
  });
});

describe("check-ins no servidor — estático", () => {
  const src = readFileSync(resolve(__dirname, "client-checkin.functions.ts"), "utf-8");

  it("fila rejeita o mesmo telefone duas vezes", () => {
    expect(src).toContain("Você já está na fila");
    expect(src).toContain('.eq("phone", data.phone)');
  });

  it("encaixe rejeita o mesmo nome + referência duas vezes", () => {
    expect(src).toContain("Esse encaixe já foi pedido");
    expect(src).toContain('.eq("referencia", data.referencia)');
  });

  it("agenda rejeita passado, fora de horário e duplicidade", () => {
    expect(src).toContain("Escolha um horário no futuro");
    expect(src).toContain("fora do funcionamento do salão");
    expect(src).toContain("Você já tem uma reserva nesse horário");
    expect(src).toContain("isWithinOperatingHours");
  });

  it("a corrida de posição é declarada residual, não escondida", () => {
    expect(src).toContain("Corrida de posição");
    expect(src).toContain("fechar esta corrida no código");
  });
});

describe("ChefeAI não confirma check-in antes do servidor", () => {
  const src = readFileSync(resolve(__dirname, "../components/chefe/ChefeAI.tsx"), "utf-8");

  it("a confirmação de fila só acontece depois do await", () => {
    expect(src).toContain("await addToQueue(clientName)");
    expect(src).toContain("Não consegui colocar você na fila");
    // A mensagem de sucesso não pode mais ser impressa junto com uma
    // chamada sem await: a linha antiga começava com `addToQueue(...)`
    // (sem `await` antes). A linha atual começa com `await addToQueue`.
    expect(src).not.toMatch(/^\s*addToQueue\(clientName\);$/m);
  });
});
