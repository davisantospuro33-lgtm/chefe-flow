// @vitest-environment jsdom
import { act, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "./ThemeProvider";
import { useTheme } from "./useTheme";
import { ThemeToggle } from "./ThemeToggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

function mockMatchMedia(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const mq = {
    matches,
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_type: string, fn: (event: { matches: boolean }) => void) => {
      listeners.add(fn);
    },
    removeEventListener: (_type: string, fn: (event: { matches: boolean }) => void) => {
      listeners.delete(fn);
    },
    dispatch: (next: boolean) => {
      mq.matches = next;
      listeners.forEach((fn) => fn({ matches: next }));
    },
  };
  vi.stubGlobal("matchMedia", () => mq);
  return mq;
}

function Probe() {
  const { preference, resolved } = useTheme();
  return (
    <div data-testid="probe" data-preference={preference} data-resolved={resolved}>
      probe
    </div>
  );
}

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactElement) {
  act(() => {
    root.render(ui);
  });
  return container;
}

function probe() {
  const el = container.querySelector('[data-testid="probe"]');
  if (!el) throw new Error("probe não renderizado");
  return {
    preference: el.getAttribute("data-preference"),
    resolved: el.getAttribute("data-resolved"),
  };
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.localStorage.clear();
    document.documentElement.classList.remove("light", "dark");
    mockMatchMedia(true);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("sem preferência salva, segue o sistema (escuro) e aplica a classe", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(probe()).toEqual({ preference: "system", resolved: "dark" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("respeita a preferência salva em localStorage", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(probe()).toEqual({ preference: "light", resolved: "light" });
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });

  it("acompanha mudança do sistema quando a preferência é system", () => {
    const mq = mockMatchMedia(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(probe().resolved).toBe("light");
    act(() => mq.dispatch(true));
    expect(probe().resolved).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("ThemeToggle cicla a preferência e persiste", () => {
    const Setter = () => {
      const { setPreference } = useTheme();
      const [ready, setReady] = useState(false);
      useEffect(() => {
        if (!ready) {
          setPreference("light");
          setReady(true);
        }
      }, [ready, setPreference]);
      return <ThemeToggle />;
    };
    render(
      <ThemeProvider>
        <Setter />
        <Probe />
      </ThemeProvider>,
    );
    expect(probe().preference).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    const button = container.querySelector("button");
    if (!button) throw new Error("botão de tema não renderizado");
    act(() => button.click());
    // light → dark no ciclo system → light → dark → system
    expect(probe().preference).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(button.getAttribute("aria-label")).toContain("Tema escuro");
  });

  it("useTheme fora do provider lança erro claro", () => {
    const Bad = () => {
      useTheme();
      return null;
    };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Bad />)).toThrow("useTheme deve ser usado dentro de <ThemeProvider>");
    spy.mockRestore();
  });
});
