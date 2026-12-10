// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CeoGate } from "./CeoGate";

const mocks = vi.hoisted(() => ({
  getCeoAccess: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock("@/lib/ceo.functions", () => ({
  getCeoAccess: mocks.getCeoAccess,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: mocks.onAuthStateChange,
    },
  },
}));

const OWNER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

let container: HTMLDivElement;
let root: Root;

async function flush() {
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function renderGate() {
  act(() => {
    root.render(
      <CeoGate>
        <div data-testid="lab-content">conteúdo do Laboratório</div>
      </CeoGate>,
    );
  });
}

describe("CeoGate", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.getCeoAccess.mockReset();
    mocks.onAuthStateChange.mockReset();
    mocks.onAuthStateChange.mockImplementation(() => ({
      data: { subscription: { unsubscribe: () => {} } },
    }));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("owner → renderiza o Laboratório", async () => {
    mocks.getCeoAccess.mockResolvedValue({
      ok: true,
      access: { status: "owner", userId: OWNER_ID, platformRole: "platform_owner" },
    });
    renderGate();
    await flush();
    expect(container.querySelector('[data-testid="lab-content"]')).not.toBeNull();
  });

  it("sem sessão (Unauthorized) → tela de login", async () => {
    mocks.getCeoAccess.mockRejectedValue(new Error("Unauthorized: No token"));
    renderGate();
    await flush();
    expect(container.textContent).toContain("Entrar com conta do proprietário");
    expect(container.querySelector('[data-testid="lab-content"]')).toBeNull();
  });

  it("outro usuário → acesso negado", async () => {
    mocks.getCeoAccess.mockResolvedValue({
      ok: false,
      code: "NOT_OWNER",
      message: "Esta conta não tem acesso administrativo à plataforma.",
    });
    renderGate();
    await flush();
    expect(container.textContent).toContain("não tem acesso administrativo");
  });

  it("owner não configurado → tela OWNER_NOT_CONFIGURED com instruções", async () => {
    mocks.getCeoAccess.mockResolvedValue({
      ok: false,
      code: "OWNER_NOT_CONFIGURED",
      message: "O proprietário ainda não foi configurado.",
    });
    renderGate();
    await flush();
    expect(container.textContent).toContain("CEO_CHEFE_OWNER_USER_ID");
    expect(container.textContent).toContain("Nenhuma conta foi escolhida por suposição");
  });

  it("erro genérico → tela de erro com nova tentativa", async () => {
    mocks.getCeoAccess.mockRejectedValue(new Error("fetch failed"));
    renderGate();
    await flush();
    expect(container.textContent).toContain("fetch failed");
    expect(container.textContent).toContain("Tentar novamente");
  });
});
