import { describe, expect, it } from "vitest";
import {
  CLIENT_SECTIONS,
  PANEL_SECTIONS,
  findClientSection,
  findPanelSection,
} from "./flow-navigation";

describe("PANEL_SECTIONS", () => {
  it("tem as 11 seções do painel, com ids e hrefs únicos", () => {
    expect(PANEL_SECTIONS).toHaveLength(11);
    const ids = new Set(PANEL_SECTIONS.map((s) => s.id));
    const hrefs = new Set(PANEL_SECTIONS.map((s) => s.href));
    expect(ids.size).toBe(PANEL_SECTIONS.length);
    expect(hrefs.size).toBe(PANEL_SECTIONS.length);
  });

  it("todas as seções têm descrição e estado válido", () => {
    for (const section of PANEL_SECTIONS) {
      expect(section.description.length).toBeGreaterThan(0);
      expect(["ready", "preparing", "planned"]).toContain(section.status);
      expect(section.href.startsWith("/painel")).toBe(true);
    }
  });

  it("a visão geral é a raiz do painel e está pronta", () => {
    const overview = findPanelSection("/painel");
    expect(overview?.id).toBe("visao-geral");
    expect(overview?.status).toBe("ready");
  });

  it("o catálogo de serviços está marcado como planejado (não existe backend)", () => {
    const services = findPanelSection("/painel/servicos");
    expect(services?.status).toBe("planned");
  });

  it("agenda, fila, portfólio, avaliações e configurações estão prontas (componentes existentes)", () => {
    for (const href of [
      "/painel/agenda",
      "/painel/fila",
      "/painel/portfolio",
      "/painel/avaliacoes",
      "/painel/configuracoes",
    ]) {
      expect(findPanelSection(href)?.status).toBe("ready");
    }
  });
});

describe("CLIENT_SECTIONS", () => {
  it("tem as 3 seções do cliente, com ids e hrefs únicos", () => {
    expect(CLIENT_SECTIONS).toHaveLength(3);
    const ids = new Set(CLIENT_SECTIONS.map((s) => s.id));
    expect(ids.size).toBe(CLIENT_SECTIONS.length);
  });

  it("descobrir e acompanhar estão em preparação (sem backend multi-profissional)", () => {
    expect(findClientSection("/descobrir")?.status).toBe("preparing");
    expect(findClientSection("/acompanhar")?.status).toBe("preparing");
  });

  it("retorna undefined para href desconhecido", () => {
    expect(findPanelSection("/painel/inexistente")).toBeUndefined();
    expect(findClientSection("/inexistente")).toBeUndefined();
  });
});
