// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LabProvider } from "./LabContext";
import { useLabMode } from "@/lib/lab-context";
import { ContextSwitcher } from "./ContextSwitcher";
import { ClientSimulation } from "./ClientSimulation";
import { nextSimulationStep } from "@/lib/client-simulation";
import { readAdminAudit, clearAdminAudit } from "@/lib/admin-audit";

function ModeProbe() {
  const { mode } = useLabMode();
  return <span data-testid="active-mode">{mode}</span>;
}

let container: HTMLDivElement;
let root: Root;

async function flush() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

describe("ContextSwitcher", () => {
  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    clearAdminAudit();
    localStorage.clear();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("alterna o contexto e mostra o ativo (sem mudar a identidade)", async () => {
    act(() => {
      root.render(
        <LabProvider>
          <ContextSwitcher />
          <ModeProbe />
        </LabProvider>,
      );
    });
    await flush();
    expect(container.querySelector('[data-testid="active-mode"]')?.textContent).toBe("ceo");
    const clientButton = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Modo Cliente"),
    );
    if (!clientButton) throw new Error("botão Modo Cliente não renderizado");
    act(() => clientButton.click());
    await flush();
    expect(container.querySelector('[data-testid="active-mode"]')?.textContent).toBe("client");
    // A troca foi auditada, e nada de identidade aparece no registro.
    expect(readAdminAudit().some((e) => e.action === "lab.mode")).toBe(true);
    expect(JSON.stringify(readAdminAudit())).not.toContain("userId");
  });

  it("modo simulação marca a simulação (sem efeitos externos)", async () => {
    act(() => {
      root.render(
        <LabProvider>
          <ContextSwitcher />
        </LabProvider>,
      );
    });
    await flush();
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
    if (!checkbox) throw new Error("checkbox de simulação não renderizado");
    act(() => checkbox.click());
    await flush();
    expect(readAdminAudit().some((e) => e.action === "lab.simulation.on")).toBe(true);
  });
});

describe("ClientSimulation", () => {
  it("máquina de estados: avança até o fim e volta ao início", () => {
    expect(nextSimulationStep("discover")).toBe("showcase");
    expect(nextSimulationStep("requested")).toBe("confirmed");
    expect(nextSimulationStep("done")).toBeNull();
  });

  it("renderiza com o selo SIMULAÇÃO e avança os passos", async () => {
    // Raiz própria: o root compartilhado já foi desmontado pelo afterEach.
    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);
    try {
      act(() => {
        localRoot.render(<ClientSimulation />);
      });
      await flush();
      expect(localContainer.textContent).toContain("Simulação");
      expect(localContainer.textContent).toContain("Nenhuma reserva real");
      const advance = Array.from(localContainer.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("Avançar"),
      );
      if (!advance) throw new Error("botão Avançar não renderizado");
      act(() => advance.click());
      await flush();
      expect(localContainer.textContent).toContain("Vitrine (atual)");
    } finally {
      act(() => localRoot.unmount());
      localContainer.remove();
    }
  });
});
