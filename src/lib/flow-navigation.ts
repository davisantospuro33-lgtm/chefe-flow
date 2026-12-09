/**
 * Modelo de navegação do CHEFE FLOW — as duas experiências.
 *
 * Fonte única da estrutura de navegação: painel profissional e vitrine
 * do cliente listam as mesmas seções aqui, com um estado honesto por
 * seção. Nenhuma seção promete backend que não existe.
 */
import {
  CalendarDays,
  Clock,
  Home,
  Image,
  Inbox,
  LayoutDashboard,
  Newspaper,
  Radar,
  Scissors,
  Search,
  Settings,
  Star,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Estado de desenvolvimento de uma seção (o que ela é hoje, não o que promete). */
export type SectionStatus = "ready" | "preparing" | "planned";

export interface NavSection {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  status: SectionStatus;
  description: string;
}

export const SECTION_STATUS_LABEL: Record<SectionStatus, string> = {
  ready: "Pronto",
  preparing: "Em preparação",
  planned: "Planejado",
};

/**
 * Painel profissional — centro de comando.
 * "ready" = a função existe e opera sobre dados reais do singleton.
 * "preparing" = a função existe no painel legado (Visão geral) e ganha
 * página própria na Fase B. "planned" = não existe ainda.
 */
export const PANEL_SECTIONS: NavSection[] = [
  {
    id: "visao-geral",
    label: "Visão geral",
    href: "/painel",
    icon: LayoutDashboard,
    status: "ready",
    description: "Operação do dia: status, fila, agenda e ações rápidas.",
  },
  {
    id: "perfil",
    label: "Perfil profissional",
    href: "/painel/perfil",
    icon: User,
    status: "preparing",
    description: "Identidade, descrição, contatos e região de atendimento.",
  },
  {
    id: "servicos",
    label: "Catálogo de serviços",
    href: "/painel/servicos",
    icon: Scissors,
    status: "planned",
    description: "Serviços com preço, duração, descrição e disponibilidade.",
  },
  {
    id: "horarios",
    label: "Horários e disponibilidade",
    href: "/painel/horarios",
    icon: Clock,
    status: "preparing",
    description: "Dias, abertura, encerramento, intervalos e pausas.",
  },
  {
    id: "agenda",
    label: "Agenda",
    href: "/painel/agenda",
    icon: CalendarDays,
    status: "ready",
    description: "Agendamentos confirmados, cancelamentos e reagendamentos.",
  },
  {
    id: "fila",
    label: "Fila",
    href: "/painel/fila",
    icon: Users,
    status: "ready",
    description: "Pessoas aguardando, posição, encaixes e conclusão.",
  },
  {
    id: "solicitacoes",
    label: "Solicitações",
    href: "/painel/solicitacoes",
    icon: Inbox,
    status: "preparing",
    description: "Solicitações recebidas, pendentes, aceitas e recusadas.",
  },
  {
    id: "portfolio",
    label: "Portfólio",
    href: "/painel/portfolio",
    icon: Image,
    status: "ready",
    description: "Fotos e trabalhos que aparecem na vitrine.",
  },
  {
    id: "publicacoes",
    label: "Publicações",
    href: "/painel/publicacoes",
    icon: Newspaper,
    status: "preparing",
    description: "Posts, stories e destaques da vitrine.",
  },
  {
    id: "avaliacoes",
    label: "Avaliações",
    href: "/painel/avaliacoes",
    icon: Star,
    status: "ready",
    description: "Avaliações recebidas dos clientes.",
  },
  {
    id: "configuracoes",
    label: "Configurações",
    href: "/painel/configuracoes",
    icon: Settings,
    status: "ready",
    description: "IA de configuração, mapa e ajustes da operação.",
  },
];

/**
 * Experiência do cliente.
 * "Início" é o app legado do salão único (funciona, mas é singleton).
 * "Descobrir" e "Acompanhar" são a estrutura nova: honestas sobre o
 * que ainda não têm (multi-profissional, Fase B/C).
 */
export const CLIENT_SECTIONS: NavSection[] = [
  {
    id: "inicio",
    label: "Início",
    href: "/",
    icon: Home,
    status: "ready",
    description: "Vitrine do salão (app legado, um único profissional).",
  },
  {
    id: "descobrir",
    label: "Descobrir",
    href: "/descobrir",
    icon: Search,
    status: "preparing",
    description: "Descoberta de profissionais por serviço e profissão.",
  },
  {
    id: "acompanhar",
    label: "Acompanhar",
    href: "/acompanhar",
    icon: Radar,
    status: "preparing",
    description: "Posição na fila, espera e chegada do atendimento.",
  },
];

export function findPanelSection(href: string): NavSection | undefined {
  return PANEL_SECTIONS.find((section) => section.href === href);
}

export function findClientSection(href: string): NavSection | undefined {
  return CLIENT_SECTIONS.find((section) => section.href === href);
}
