/**
 * Contratos tipados do CHEFE FLOW (ORDEM 08, Entrega 4).
 *
 * Painel e vitrine consomem os MESMOS contratos. Nada aqui escreve no
 * banco remoto: as escritas passam pelo guarda `blockedWrite` até os
 * gates de segurança/recuperação (ORDEM 06/07) serem comprovados.
 *
 * Separação público/privado (visão do briefing):
 * - Público: o que a vitrine pode exibir (perfil publicado, serviços
 *   ativos, conteúdo publicado, avaliações).
 * - Privado do profissional: contato não autorizado, agenda interna,
 *   dados de outros clientes.
 * - Privado do cliente: telefone, localização, dados de outros clientes.
 * - Operacional interno: estados e eventos que só o painel vê.
 */
import { z } from "zod";
import type {
  AgendaItem,
  MainService,
  Pendente,
  Profile,
  QueueClient,
  Review,
} from "./chefe-store";

/* ------------------------------------------------------------------ */
/* Enums e estados                                                     */
/* ------------------------------------------------------------------ */

export const OperationalStatusSchema = z.enum(["available", "busy", "break", "closed"]);
export type OperationalStatus = z.infer<typeof OperationalStatusSchema>;

export const VisibilitySchema = z.enum(["draft", "published", "archived"]);
export type Visibility = z.infer<typeof VisibilitySchema>;

export const QueueEntryStatusSchema = z.enum(["waiting", "serving", "done", "cancelled"]);
export type QueueEntryStatus = z.infer<typeof QueueEntryStatusSchema>;

export const AppointmentStatusSchema = z.enum(["pending", "confirmed", "cancelled", "done"]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

export const RequestStatusSchema = z.enum(["pending", "accepted", "refused"]);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

/* ------------------------------------------------------------------ */
/* Entidades                                                           */
/* ------------------------------------------------------------------ */

export const ProfessionalProfileSchema = z.object({
  id: z.string(),
  displayName: z.string().min(1),
  headline: z.string(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  /** Categoria profissional — planejada (Fase F). Nulo no singleton. */
  category: z.string().nullable(),
  /** Contato autorizado para exibição pública; nulo = não exibir. */
  phoneOfficial: z.string().nullable(),
  rating: z.string(),
  isPublished: z.boolean(),
  servicePrice: z.string(),
  serviceDurationMin: z.number().int().positive(),
  serviceOpenHour: z.number().int().min(0).max(23),
  serviceCloseHour: z.number().int().min(0).max(23),
  serviceDays: z.array(z.number().int().min(0).max(6)),
  serviceBufferMin: z.number().int().min(0),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
});
export type ProfessionalProfile = z.infer<typeof ProfessionalProfileSchema>;

export const ServiceItemSchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  name: z.string().min(1),
  description: z.string(),
  priceCents: z.number().int().min(0),
  durationMin: z.number().int().positive(),
  isActive: z.boolean(),
});
export type ServiceItem = z.infer<typeof ServiceItemSchema>;

export const QueueEntrySchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  customerName: z.string().min(1),
  position: z.number().int().min(1),
  status: QueueEntryStatusSchema,
  kind: z.enum(["physical", "virtual"]),
});
export type QueueEntry = z.infer<typeof QueueEntrySchema>;

export const AppointmentItemSchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  serviceId: z.string().nullable(),
  customerName: z.string().min(1),
  startsAt: z.number().int(),
  endsAt: z.number().int(),
  status: AppointmentStatusSchema,
});
export type AppointmentItem = z.infer<typeof AppointmentItemSchema>;

export const ServiceRequestSchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  customerName: z.string().min(1),
  reference: z.string(),
  kind: z.string(),
  status: RequestStatusSchema,
});
export type ServiceRequest = z.infer<typeof ServiceRequestSchema>;

export const ContentItemSchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  kind: z.enum(["portfolio", "story", "highlight", "post"]),
  title: z.string(),
  mediaUrl: z.string(),
  visibility: VisibilitySchema,
});
export type ContentItem = z.infer<typeof ContentItemSchema>;

export const ReviewItemSchema = z.object({
  id: z.string(),
  professionalId: z.string(),
  authorName: z.string().min(1),
  rating: z.number().min(0).max(5),
  text: z.string(),
});
export type ReviewItem = z.infer<typeof ReviewItemSchema>;

/* ------------------------------------------------------------------ */
/* Visão pública × dados privados                                      */
/* ------------------------------------------------------------------ */

/** O que a vitrine pode exibir — nunca inclui dados privados. */
export interface PublicProfessional {
  id: string;
  displayName: string;
  headline: string;
  bio: string;
  avatarUrl: string | null;
  rating: string;
  services: ServiceItem[];
  status: OperationalStatus;
  isPublished: boolean;
}

/** O que só o próprio profissional vê. */
export interface PrivateProfessionalData {
  phoneOfficial: string | null;
  agenda: AppointmentItem[];
  requests: ServiceRequest[];
  internalNotes: string[];
}

/** Projeção pública de um perfil completo (remove o privado). */
export function toPublicProfessional(
  profile: ProfessionalProfile,
  services: ServiceItem[],
  status: OperationalStatus,
): PublicProfessional {
  return {
    id: profile.id,
    displayName: profile.displayName,
    headline: profile.headline,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    rating: profile.rating,
    services: services.filter((service) => service.isActive),
    status,
    isPublished: profile.isPublished,
  };
}

/* ------------------------------------------------------------------ */
/* Estado de dados e guarda de escrita                                */
/* ------------------------------------------------------------------ */

/** Estado de um carregamento — a UI nunca inventa dado ausente. */
export type DataState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "empty" }
  | { status: "error"; message: string };

export type WriteGate = "GATE_BACKUP" | "GATE_RLS" | "GATE_AUTH";

export const WRITE_GATE_DETAIL: Record<WriteGate, string> = {
  GATE_BACKUP: "Backup/recuperação não confirmados (ORDEM 06).",
  GATE_RLS: "RLS aberto confirmado no banco remoto (ORDEM 06).",
  GATE_AUTH:
    "Autenticação profissional insegura — PIN com desbloqueio local (ORDEM 02, V-01/V-02).",
};

export type WriteResult =
  | { ok: true }
  | { ok: false; reason: "GATE_BLOCKED"; gate: WriteGate; detail: string };

/**
 * Guarda de escrita: enquanto os gates não forem comprovados, nenhuma
 * escrita nova passa por aqui. Retorna falha tipada — nunca sucesso falso.
 */
export function blockedWrite(gate: WriteGate, operation: string): WriteResult {
  return {
    ok: false,
    reason: "GATE_BLOCKED",
    gate,
    detail: `${operation} bloqueada: ${WRITE_GATE_DETAIL[gate]}`,
  };
}

/* ------------------------------------------------------------------ */
/* Adaptadores do singleton (leitura) — ponte, não arquitetura final  */
/* ------------------------------------------------------------------ */

/** O singleton é o único profissional existente; seu id é "1". */
export const SINGLETON_PROFESSIONAL_ID = "1";

export function adaptSingletonProfile(
  profile: Profile,
  mainService: MainService,
): ProfessionalProfile {
  return {
    id: SINGLETON_PROFESSIONAL_ID,
    displayName: profile.username,
    headline: profile.headline,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    // O singleton não tem categoria nem estado de publicação: a vitrine
    // dele é pública hoje, então isPublished = true é fato, não padrão.
    category: null,
    phoneOfficial: profile.phoneOfficial,
    rating: profile.rating,
    isPublished: true,
    servicePrice: profile.servicePrice,
    serviceDurationMin: profile.serviceDurationMin,
    serviceOpenHour: profile.serviceOpenHour,
    serviceCloseHour: profile.serviceCloseHour,
    serviceDays: profile.serviceDays,
    serviceBufferMin: profile.serviceBufferMin,
    latitude: profile.latitude,
    longitude: profile.longitude,
  };
}

/** O serviço único do singleton vira um item de catálogo com 1 entrada. */
export function adaptSingletonService(mainService: MainService): ServiceItem {
  const priceCents =
    Math.round(Number(mainService.price.replace(/[^\d,]/g, "").replace(",", ".")) * 100) || 0;
  const durationMin = Number.parseInt(mainService.duration, 10) || 0;
  return {
    id: "main",
    professionalId: SINGLETON_PROFESSIONAL_ID,
    name: mainService.name,
    description: "",
    priceCents,
    durationMin: durationMin > 0 ? durationMin : 40,
    isActive: true,
  };
}

export function adaptSingletonQueue(queue: QueueClient[]): QueueEntry[] {
  return queue.map((client) => ({
    id: client.id,
    professionalId: SINGLETON_PROFESSIONAL_ID,
    customerName: client.name,
    position: client.position,
    status: "waiting" as const,
    kind: "physical" as const,
  }));
}

export function adaptSingletonAgenda(agenda: AgendaItem[], durationMin = 40): AppointmentItem[] {
  return agenda.map((item) => ({
    id: item.id,
    professionalId: SINGLETON_PROFESSIONAL_ID,
    serviceId: "main",
    customerName: item.name,
    startsAt: item.scheduledAt,
    endsAt: item.scheduledAt + durationMin * 60_000,
    status: "confirmed" as const,
  }));
}

export function adaptSingletonPendentes(pendentes: Pendente[]): ServiceRequest[] {
  return pendentes.map((item) => ({
    id: item.id,
    professionalId: SINGLETON_PROFESSIONAL_ID,
    customerName: item.name,
    reference: item.referencia,
    kind: item.perfil,
    status: "pending" as const,
  }));
}

export function adaptSingletonReviews(reviews: Review[]): ReviewItem[] {
  return reviews.map((review) => ({
    id: review.id,
    professionalId: SINGLETON_PROFESSIONAL_ID,
    authorName: review.name,
    rating: review.rating,
    text: review.comment,
  }));
}
