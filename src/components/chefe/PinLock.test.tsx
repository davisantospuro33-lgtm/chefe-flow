// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PinLock } from "./PinLock";

const mocks = vi.hoisted(() => ({
  chefeLogin: vi.fn(),
  chefeCheckSession: vi.fn(),
}));

vi.mock("@/lib/chefe-auth.functions", () => ({
  chefeLogin: mocks.chefeLogin,
  chefeCheckSession: mocks.chefeCheckSession,
}));

let container: HTMLDivElement;
let root: Root;

async function flush() {
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function renderLock() {
  act(() => {
    root.render(
      <PinLock>
        <div data-testid="locked-content">conteúdo protegido</div>
      </PinLock>,
    );
  });
}

function pressDigit(digit: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === digit,
  );
  if (!button) throw new Error(`tecla ${digit} não renderizada`);
  act(() => button.click());
}

async function typePin(pin: string) {
  for (const digit of pin) {
    pressDigit(digit);
    await flush();
  }
  await flush();
}

describe("PinLock (contenção ORDEM 10)", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.chefeLogin.mockReset();
    mocks.chefeCheckSession.mockReset();
    mocks.chefeCheckSession.mockResolvedValue({ authenticated: false });
    mocks.chefeLogin.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("sessão válida no servidor → conteúdo liberado sem digitar PIN", async () => {
    mocks.chefeCheckSession.mockResolvedValue({ authenticated: true });
    renderLock();
    await flush();
    expect(container.querySelector('[data-testid="locked-content"]')).not.toBeNull();
  });

  it("PIN correto confirmado pelo servidor → desbloqueia", async () => {
    renderLock();
    await flush();
    await typePin("1234");
    expect(mocks.chefeLogin).toHaveBeenCalledWith({ data: { pin: "1234" } });
    expect(container.querySelector('[data-testid="locked-content"]')).not.toBeNull();
  });

  it("servidor rejeita o PIN → NÃO desbloqueia (sem bypass local)", async () => {
    mocks.chefeLogin.mockResolvedValue({ ok: false });
    renderLock();
    await flush();
    await typePin("9999");
    await flush();
    expect(container.querySelector('[data-testid="locked-content"]')).toBeNull();
    expect(container.textContent).toContain("Digite o PIN de 4 dígitos");
  });

  it("servidor fora do ar → NÃO desbloqueia (sem bypass local)", async () => {
    mocks.chefeLogin.mockRejectedValue(new Error("fetch failed"));
    renderLock();
    await flush();
    await typePin("1234");
    await flush();
    expect(container.querySelector('[data-testid="locked-content"]')).toBeNull();
  });
});
