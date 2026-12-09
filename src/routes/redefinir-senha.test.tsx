// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResetPassword } from "./redefinir-senha";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useRouterState: (opts?: { select?: (state: { location: { pathname: string } }) => unknown }) =>
      opts?.select
        ? opts.select({ location: { pathname: "/redefinir-senha" } })
        : "/redefinir-senha",
    // ClientLayout usa Link; sem Router por perto, vira âncora simples.
    Link: (props: { to: string; children?: React.ReactNode }) => (
      <a href={props.to}>{props.children}</a>
    ),
  };
});

const mocks = vi.hoisted(() => ({
  onAuthStateChange: vi.fn(),
  getSession: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: mocks.onAuthStateChange,
      getSession: mocks.getSession,
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
    },
  },
}));

type AuthCallback = (event: string, session: unknown) => void;
let capturedCallback: AuthCallback | null = null;

let container: HTMLDivElement;
let root: Root;

function renderPage() {
  act(() => {
    root.render(
      <ThemeProvider>
        <ResetPassword />
      </ThemeProvider>,
    );
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function setInput(id: string, value: string) {
  const input = container.querySelector(`#${id}`) as HTMLInputElement | null;
  if (!input) throw new Error(`input #${id} não renderizado`);
  act(() => {
    // React controla o input: dispara via setter nativo + evento.
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function submitForm() {
  const form = container.querySelector("form");
  if (!form) throw new Error("form não renderizado");
  act(() => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

describe("Redefinir senha", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    capturedCallback = null;
    mocks.onAuthStateChange.mockReset();
    mocks.getSession.mockReset();
    mocks.updateUser.mockReset();
    mocks.signOut.mockReset();
    mocks.onAuthStateChange.mockImplementation((cb: AuthCallback) => {
      capturedCallback = cb;
      return { data: { subscription: { unsubscribe: () => {} } } };
    });
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.updateUser.mockResolvedValue({ data: {}, error: null });
    mocks.signOut.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it("evento PASSWORD_RECOVERY → mostra o formulário de nova senha", async () => {
    renderPage();
    act(() => capturedCallback?.("PASSWORD_RECOVERY", { user: { id: "x" } }));
    await advance(100);
    expect(container.textContent).toContain("Defina a nova senha");
  });

  it("sessão existente no getSession → mostra o formulário", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "x" } } } });
    renderPage();
    await advance(100);
    expect(container.textContent).toContain("Defina a nova senha");
  });

  it("sem sessão após o prazo → link inválido/expirado", async () => {
    renderPage();
    await advance(1600);
    expect(container.textContent).toContain("inválido, expirou ou já foi usado");
    expect(container.querySelector("form")).toBeNull();
  });

  it("senhas iguais → updateUser, signOut e tela de sucesso", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "x" } } } });
    renderPage();
    await advance(100);
    setInput("reset-password", "nova-senha-1");
    setInput("reset-password-confirm", "nova-senha-1");
    submitForm();
    await advance(100);
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "nova-senha-1" });
    expect(mocks.signOut).toHaveBeenCalled();
    expect(container.textContent).toContain("Senha alterada com sucesso");
  });

  it("senhas diferentes → erro e updateUser não chamado", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "x" } } } });
    renderPage();
    await advance(100);
    setInput("reset-password", "nova-senha-1");
    setInput("reset-password-confirm", "outra-senha-2");
    submitForm();
    await advance(100);
    expect(container.textContent).toContain("não coincidem");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("updateUser com erro → mensagem sem vazar detalhe interno", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "x" } } } });
    mocks.updateUser.mockResolvedValue({
      data: null,
      error: new Error("Auth session missing!"),
    });
    renderPage();
    await advance(100);
    setInput("reset-password", "nova-senha-1");
    setInput("reset-password-confirm", "nova-senha-1");
    submitForm();
    await advance(100);
    expect(container.textContent).toContain("Não foi possível entrar");
    expect(container.querySelector("form")).not.toBeNull();
  });
});
