import { describe, expect, it } from "vitest";
import {
  ProfessionalProfileSchema,
  ServiceItemSchema,
  adaptSingletonProfile,
  adaptSingletonQueue,
  adaptSingletonService,
  blockedWrite,
  toPublicProfessional,
} from "./flow-contracts";
import type { MainService, Profile, QueueClient } from "./chefe-store";

const SAMPLE_PROFILE: Profile = {
  username: "CHEFE Barber",
  bio: "Cortes e barba",
  headline: "Barbearia",
  avatarUrl: null,
  workspacePhotoUrl: null,
  postsCount: "12",
  cutsCount: "340",
  rating: "4.9",
  phoneOfficial: null,
  latitude: null,
  longitude: null,
  servicePrice: "R$ 25,00",
  serviceDurationMin: 40,
  serviceOpenHour: 9,
  serviceCloseHour: 20,
  serviceDays: [0, 2, 3, 4, 5, 6],
  serviceBufferMin: 5,
  aiGreeting: "Olá!",
};

const SAMPLE_SERVICE: MainService = {
  name: "Corte CHEFE",
  price: "R$ 25,00",
  duration: "40 min",
  hours: "9h às 20h",
};

describe("ProfessionalProfileSchema", () => {
  it("aceita um perfil válido", () => {
    const profile = adaptSingletonProfile(SAMPLE_PROFILE, SAMPLE_SERVICE);
    expect(ProfessionalProfileSchema.safeParse(profile).success).toBe(true);
  });

  it("rejeita duração inválida e dia fora do intervalo", () => {
    const profile = adaptSingletonProfile(SAMPLE_PROFILE, SAMPLE_SERVICE);
    expect(ProfessionalProfileSchema.safeParse({ ...profile, serviceDurationMin: 0 }).success).toBe(
      false,
    );
    expect(ProfessionalProfileSchema.safeParse({ ...profile, serviceDays: [7] }).success).toBe(
      false,
    );
  });
});

describe("adaptSingletonProfile", () => {
  it("mapeia o perfil do singleton com id '1' e sem categoria", () => {
    const profile = adaptSingletonProfile(SAMPLE_PROFILE, SAMPLE_SERVICE);
    expect(profile.id).toBe("1");
    expect(profile.displayName).toBe("CHEFE Barber");
    expect(profile.category).toBeNull();
    expect(profile.isPublished).toBe(true);
    expect(profile.serviceDurationMin).toBe(40);
  });
});

describe("adaptSingletonService", () => {
  it("converte preço 'R$ 25,00' em 2500 centavos e duração '40 min' em 40", () => {
    const service = adaptSingletonService(SAMPLE_SERVICE);
    expect(service.priceCents).toBe(2500);
    expect(service.durationMin).toBe(40);
    expect(service.isActive).toBe(true);
    expect(ServiceItemSchema.safeParse(service).success).toBe(true);
  });
});

describe("adaptSingletonQueue", () => {
  it("preserva posição e nome dos clientes", () => {
    const queue: QueueClient[] = [
      { id: "a", name: "Rafael", phone: null, position: 1 },
      { id: "b", name: "Bruno", phone: null, position: 2 },
    ];
    const entries = adaptSingletonQueue(queue);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ customerName: "Rafael", position: 1, status: "waiting" });
    expect(entries[1].position).toBe(2);
  });
});

describe("toPublicProfessional", () => {
  it("expõe só o público: sem telefone e só serviços ativos", () => {
    const profile = adaptSingletonProfile(
      { ...SAMPLE_PROFILE, phoneOfficial: "(11) 99999-0000" },
      SAMPLE_SERVICE,
    );
    const services = [
      adaptSingletonService(SAMPLE_SERVICE),
      { ...adaptSingletonService(SAMPLE_SERVICE), id: "off", name: "Inativo", isActive: false },
    ];
    const pub = toPublicProfessional(profile, services, "available");
    expect(pub.services).toHaveLength(1);
    expect(pub.services[0].name).toBe("Corte CHEFE");
    expect("phoneOfficial" in pub).toBe(false);
    expect(pub.status).toBe("available");
  });
});

describe("blockedWrite", () => {
  it("nunca retorna sucesso e cita o gate", () => {
    const result = blockedWrite("GATE_RLS", "criar serviço");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("GATE_BLOCKED");
      expect(result.gate).toBe("GATE_RLS");
      expect(result.detail).toContain("criar serviço");
    }
  });

  it("cada gate tem detalhe explicando o bloqueio", () => {
    for (const gate of ["GATE_BACKUP", "GATE_RLS", "GATE_AUTH"] as const) {
      const result = blockedWrite(gate, "operação");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.detail.length).toBeGreaterThan(10);
    }
  });
});
