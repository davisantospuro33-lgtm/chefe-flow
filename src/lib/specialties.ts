/**
 * Especialidades da plataforma universal — ORDEM 11 (§9).
 *
 * Uma única aplicação, com configurações por atividade. Cada especialidade
 * declara como trabalha (fila, agenda, encaixes) e a duração padrão de
 * atendimento — o profissional pode ajustar depois. Nenhuma especialidade
 * ganha aplicação própria.
 */
export type SpecialtyId = "barbearia" | "salao" | "manicure" | "estudio" | "lava-rapido" | "outros";

export interface Specialty {
  id: SpecialtyId;
  label: string;
  description: string;
  supportsQueue: boolean;
  supportsAppointments: boolean;
  supportsFitIns: boolean;
  defaultServiceDurationMinutes: number;
}

export const SPECIALTIES: Specialty[] = [
  {
    id: "barbearia",
    label: "Barbearia",
    description: "Corte, barba e cuidados masculinos com atendimento por ordem de chegada.",
    supportsQueue: true,
    supportsAppointments: true,
    supportsFitIns: true,
    defaultServiceDurationMinutes: 40,
  },
  {
    id: "salao",
    label: "Salão de beleza",
    description: "Cabelo, coloração e tratamentos com agendamento.",
    supportsQueue: false,
    supportsAppointments: true,
    supportsFitIns: true,
    defaultServiceDurationMinutes: 60,
  },
  {
    id: "manicure",
    label: "Manicure e estética",
    description: "Unhas, estética e cuidados pessoais com agendamento.",
    supportsQueue: false,
    supportsAppointments: true,
    supportsFitIns: false,
    defaultServiceDurationMinutes: 60,
  },
  {
    id: "estudio",
    label: "Estúdio",
    description: "Tatuagem, piercing e serviços de estúdio com agendamento.",
    supportsQueue: false,
    supportsAppointments: true,
    supportsFitIns: false,
    defaultServiceDurationMinutes: 120,
  },
  {
    id: "lava-rapido",
    label: "Lava-rápido e estética automotiva",
    description: "Lavagem e estética de veículos com fila por ordem de chegada.",
    supportsQueue: true,
    supportsAppointments: true,
    supportsFitIns: true,
    defaultServiceDurationMinutes: 45,
  },
  {
    id: "outros",
    label: "Outros serviços",
    description: "Outros prestadores de serviços presenciais.",
    supportsQueue: true,
    supportsAppointments: true,
    supportsFitIns: true,
    defaultServiceDurationMinutes: 60,
  },
];

export function specialtyFor(id: string): Specialty | undefined {
  return SPECIALTIES.find((s) => s.id === id);
}

export function isSpecialtyId(value: string): value is SpecialtyId {
  return SPECIALTIES.some((s) => s.id === value);
}
