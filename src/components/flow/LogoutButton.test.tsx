// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LogoutButton } from "./LogoutButton";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  chefeLogout: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: mocks.signOut } },
}));

vi.mock("@/lib/chefe-auth.functions", () => ({
  chefeLogout: mocks.chefeLogout,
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

function renderButton() {
  act(() => {
    root.render(<LogoutButton />);
  });
}

function clickLogout() {
  const button = container.querySelector("button");
  if (!button) throw new Error("botão Sair não renderizado");
  act(() => button.click());
}

describe("LogoutButton", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.signOut.mockReset();
    mocks.chefeLogout.mockReset();
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.chefeLogout.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("logout com sessão válida → signOut + limpeza do PIN legado", async () => {
    renderButton();
    clickLogout();
    await flush();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.chefeLogout).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain("Não foi possível sair");
  });

  it("signOut com erro de rede → mostra erro e não finge logout", async () => {
    mocks.signOut.mockResolvedValue({ error: new Error("network down") });
    renderButton();
    clickLogout();
    await flush();
    expect(container.textContent).toContain("Não foi possível sair");
  });

  it("signOut rejeitado → mostra erro", async () => {
    mocks.signOut.mockRejectedValue(new Error("fetch failed"));
    renderButton();
    clickLogout();
    await flush();
    expect(container.textContent).toContain("Não foi possível sair");
  });
});
