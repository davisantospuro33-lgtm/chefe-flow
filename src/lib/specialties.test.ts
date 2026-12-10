import { describe, expect, it } from "vitest";
import { SPECIALTIES, isSpecialtyId, specialtyFor } from "./specialties";

describe("specialties", () => {
  it("seis especialidades com ids únicos e durações válidas", () => {
    expect(SPECIALTIES).toHaveLength(6);
    const ids = SPECIALTIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(6);
    for (const s of SPECIALTIES) {
      expect(s.defaultServiceDurationMinutes).toBeGreaterThan(0);
      expect(s.label).toBeTruthy();
    }
  });

  it("barbearia usa fila; salão usa agenda sem fila", () => {
    expect(specialtyFor("barbearia")?.supportsQueue).toBe(true);
    expect(specialtyFor("salao")?.supportsQueue).toBe(false);
    expect(specialtyFor("salao")?.supportsAppointments).toBe(true);
  });

  it("id desconhecido → undefined (sem especialidade inventada)", () => {
    expect(specialtyFor("delivery")).toBeUndefined();
    expect(isSpecialtyId("delivery")).toBe(false);
    expect(isSpecialtyId("barbearia")).toBe(true);
  });
});
