// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfessionalAuthGate } from "./ProfessionalAuthGate";
import type { AccessContext } from "@/lib/identity";

const mockGetMyAccessContext = vi.fn();
const mockSignOut = vi.fn();

vi.mock("@/lib/identity.functions", () => ({
  getMyAccessContext: () => mockGetMyAccessContext(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signOut: (...args: unknown[]) => mockSignOut(...args),
    },
  },
}));

const MEMBER_CONTEXT: AccessContext = {
  status: "member",
  user: {
    id: "11111111-1111-4111-8111-111111111111",
    email: "ana@exemplo.com",
  },
  memberships: [
    {
      professionalId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      userId: "11111111-1111-4111-8111-111111111111",
      role: "owner",
      organizationId: null,
      createdAt: "2026-12-09T00:00:00Z",
    },
  ],
  activeProfessionalId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  activeRole: "owner",
};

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
      <ProfessionalAuthGate>
        <div data-testid="panel-content">conteúdo do painel</div>
      </ProfessionalAuthGate>,
    );
  });
}

describe("ProfessionalAuthGate", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mockGetMyAccessContext.mockReset();
    mockSignOut.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("membro autenticado → renderiza o painel", async () => {
    mockGetMyAccessContext.mockResolvedValue({
      ok: true,
      context: MEMBER_CONTEXT,
    });
    renderGate();
    await flush();
    expect(container.querySelector('[data-testid="panel-content"]')).not.toBeNull();
    expect(container.textContent).toContain("conteúdo do painel");
  });

  it("sem sessão (Unauthorized) → tela de escolha com login e PIN legado", async () => {
    mockGetMyAccessContext.mockRejectedValue(new Error("Unauthorized: No token"));
    renderGate();
    await flush();
    expect(container.textContent).toContain("Entrar com conta profissional");
    expect(container.textContent).toContain("Acesso legado (PIN)");
    expect(container.querySelector('[data-testid="panel-content"]')).toBeNull();
  });

  it("autenticado sem vínculo → tela de sem-vínculo, sem painel", async () => {
    mockGetMyAccessContext.mockResolvedValue({
      ok: false,
      code: "NO_MEMBERSHIP",
      message: "Sua conta não tem vínculo com nenhum profissional.",
    });
    renderGate();
    await flush();
    expect(container.textContent).toContain("não tem vínculo com nenhum profissional");
    expect(container.querySelector('[data-testid="panel-content"]')).toBeNull();
  });

  it("infraestrutura pendente → tela de não-configurado com PIN legado", async () => {
    mockGetMyAccessContext.mockResolvedValue({
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Vínculos ainda não instalados.",
    });
    renderGate();
    await flush();
    expect(container.textContent).toContain("ainda não foi instalada");
    expect(container.textContent).toContain("Acesso legado (PIN)");
  });

  it("escolher PIN legado → abre o PinLock (tela do PIN)", async () => {
    mockGetMyAccessContext.mockRejectedValue(new Error("Unauthorized: No token"));
    renderGate();
    await flush();
    const buttons = Array.from(container.querySelectorAll("button"));
    const legacy = buttons.find((b) => b.textContent?.includes("Acesso legado"));
    if (!legacy) throw new Error("botão de acesso legado não renderizado");
    act(() => legacy.click());
    await flush();
    // PinLock: tela do PIN (chefeCheckSession falha sem servidor → mostra PIN)
    expect(container.textContent).toContain("Digite o PIN de 4 dígitos");
  });
});
