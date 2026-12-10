// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { appendAdminAudit, clearAdminAudit, readAdminAudit } from "./admin-audit";

describe("admin-audit (registro local)", () => {
  beforeEach(() => {
    clearAdminAudit();
  });

  it("anexa e lê entradas em ordem", () => {
    appendAdminAudit({ actor: "ceo", action: "lab.mode", detail: "CEO → Cliente" });
    appendAdminAudit({ actor: "ceo", action: "lab.simulation.on" });
    const entries = readAdminAudit();
    expect(entries).toHaveLength(2);
    expect(entries[0]?.action).toBe("lab.mode");
    expect(entries[1]?.action).toBe("lab.simulation.on");
    expect(entries[0]?.ts).toBeTruthy();
    expect(entries[0]?.id).toBeTruthy();
  });

  it("limpa o registro", () => {
    appendAdminAudit({ actor: "ceo", action: "lab.mode" });
    clearAdminAudit();
    expect(readAdminAudit()).toHaveLength(0);
  });

  it("limita o registro a 200 entradas", () => {
    for (let i = 0; i < 205; i++) {
      appendAdminAudit({ actor: "system", action: `a-${i}` });
    }
    expect(readAdminAudit()).toHaveLength(200);
    expect(readAdminAudit()[0]?.action).toBe("a-5");
  });
});
