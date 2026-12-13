// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Integridade dos check-ins — ORDEM 15 (§5), atualizada na ORDEM 16.
 *
 * A prova de horário/fuso mudou de lugar: a ORDEM 15 validava no offset
 * do cliente; a ORDEM 16 (§3) valida no fuso oficial do estabelecimento
 * (`salon-timezone.test.ts`). Aqui ficam a rejeição de duplicidade/
 * passado no servidor (estático) e o ChefeAI sem sucesso falso. A
 * idempotência transacional da ORDEM 16 (§4) tem prova própria em
 * `checkin-idempotency.test.ts`.
 */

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
    expect(src).toContain("isWithinOperatingHoursAt");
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
