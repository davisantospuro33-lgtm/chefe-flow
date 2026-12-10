/**
 * Módulos do Laboratório CEO CHEFE — ORDEM 11 (§3, §10).
 *
 * Registro central de módulos por experiência, com estado REAL (nunca
 * fictício). Um módulo só é "ready" quando existe fonte real funcionando;
 * o restante é "preparing" (em construção), "planned" (previsto) ou
 * "not_configured" (depende de configuração/migração).
 */
export type LabExperience = "ceo" | "professional" | "client";

export type LabModuleStatus = "ready" | "preparing" | "planned" | "not_configured";

export interface LabModule {
  id: string;
  label: string;
  experience: LabExperience;
  status: LabModuleStatus;
  /** Rota, quando o módulo pode ser aberto. */
  href?: string;
  /** Por que está neste estado (evidência, não marketing). */
  note: string;
}

export const LAB_MODULES: LabModule[] = [
  // CEO — governança
  {
    id: "ceo-access",
    label: "Gestão de acessos",
    experience: "ceo",
    status: "ready",
    href: "/ceo",
    note: "Gate do Laboratório valida a sessão no servidor (ORDEM 11).",
  },
  {
    id: "ceo-audit",
    label: "Auditoria",
    experience: "ceo",
    status: "ready",
    href: "/ceo",
    note: "Registro local de ações administrativas (ORDEM 11). Auditoria de servidor: pendente.",
  },
  {
    id: "ceo-professionals",
    label: "Gestão de profissionais",
    experience: "ceo",
    status: "not_configured",
    note: "Depende da migração de identidade (tabelas professionals/professional_members).",
  },
  {
    id: "ceo-organizations",
    label: "Gestão de organizações",
    experience: "ceo",
    status: "not_configured",
    note: "Depende da migração de identidade (tabela organizations).",
  },
  {
    id: "ceo-plans",
    label: "Planos e assinaturas",
    experience: "ceo",
    status: "planned",
    note: "Fundação de contratos prevista; sem cobrança, sem gateway.",
  },
  {
    id: "ceo-settings",
    label: "Configurações globais",
    experience: "ceo",
    status: "preparing",
    href: "/painel/configuracoes",
    note: "Configurações do painel existem; as globais da plataforma ainda não.",
  },
  // Profissional
  {
    id: "pro-profile",
    label: "Perfil próprio",
    experience: "professional",
    status: "ready",
    href: "/painel/perfil",
    note: "Perfil singleton legado (ORDEM 08).",
  },
  {
    id: "pro-showcase",
    label: "Vitrine",
    experience: "professional",
    status: "ready",
    href: "/",
    note: "Vitrine legada do singleton (ORDEM 08).",
  },
  {
    id: "pro-services",
    label: "Catálogo de serviços",
    experience: "professional",
    status: "planned",
    note: "Serviço único legado (R$ 25, 40 min). Catálogo real depende da migração.",
  },
  {
    id: "pro-schedule",
    label: "Agenda",
    experience: "professional",
    status: "ready",
    href: "/painel/agenda",
    note: "Agenda legada (ORDEM 08).",
  },
  {
    id: "pro-queue",
    label: "Fila e encaixes",
    experience: "professional",
    status: "ready",
    href: "/painel/fila",
    note: "Fila legada (ORDEM 08).",
  },
  {
    id: "pro-content",
    label: "Portfólio e publicações",
    experience: "professional",
    status: "ready",
    href: "/painel/portfolio",
    note: "Portfólio/publicações legados (ORDEM 08).",
  },
  // Cliente
  {
    id: "client-discover",
    label: "Descoberta",
    experience: "client",
    status: "preparing",
    href: "/descobrir",
    note: "Página de descoberta com estado honesto (ORDEM 08); sem profissionais reais ainda.",
  },
  {
    id: "client-track",
    label: "Acompanhamento",
    experience: "client",
    status: "preparing",
    href: "/acompanhar",
    note: "Página de acompanhamento com estado honesto (ORDEM 08); simulação disponível no Laboratório.",
  },
  {
    id: "client-notifications",
    label: "Notificações",
    experience: "client",
    status: "preparing",
    note: "Push existe no legado; notificações por profissional dependem da migração.",
  },
];

export function labModulesFor(experience: LabExperience): LabModule[] {
  return LAB_MODULES.filter((m) => m.experience === experience);
}

export function labModuleStatusLabel(status: LabModuleStatus): string {
  switch (status) {
    case "ready":
      return "pronto";
    case "preparing":
      return "em preparação";
    case "planned":
      return "planejado";
    case "not_configured":
      return "não configurado";
  }
}
