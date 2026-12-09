/**
 * Serviços compartilhados do CHEFE FLOW (ORDEM 08, Entrega 4).
 *
 * Leitura: adaptadores sobre o `useChefeStore` (singleton) que devolvem
 * os contratos tipados — painel e vitrine leem a MESMA projeção.
 * Escrita: bloqueada pelo guarda até os gates (ORDEM 06/07) passarem.
 * Nada aqui faz rede, nada inventa dado, nada declara sucesso falso.
 */
import { useChefeStore } from "./chefe-store";
import {
  adaptSingletonAgenda,
  adaptSingletonPendentes,
  adaptSingletonProfile,
  adaptSingletonQueue,
  adaptSingletonReviews,
  adaptSingletonService,
  blockedWrite,
  toPublicProfessional,
  type AppointmentItem,
  type DataState,
  type ProfessionalProfile,
  type PublicProfessional,
  type QueueEntry,
  type ReviewItem,
  type ServiceItem,
  type ServiceRequest,
  type WriteGate,
  type WriteResult,
} from "./flow-contracts";

/** Perfil do profissional (singleton) no contrato unificado. */
export function getProfessionalProfile(): DataState<ProfessionalProfile> {
  const { profile, mainService } = useChefeStore.getState();
  if (!profile.username) return { status: "empty" };
  return { status: "ready", data: adaptSingletonProfile(profile, mainService) };
}

/** Visão pública do profissional — o que a vitrine pode exibir. */
export function getPublicProfessional(): DataState<PublicProfessional> {
  const profileState = getProfessionalProfile();
  if (profileState.status !== "ready") return profileState;
  const { status } = useChefeStore.getState();
  const services = [adaptSingletonService(useChefeStore.getState().mainService)];
  return {
    status: "ready",
    data: toPublicProfessional(profileState.data, services, status),
  };
}

/** Catálogo — hoje, o serviço único do singleton. */
export function getServices(): DataState<ServiceItem[]> {
  const { mainService } = useChefeStore.getState();
  if (!mainService.name) return { status: "empty" };
  return { status: "ready", data: [adaptSingletonService(mainService)] };
}

/** Fila atual, na ordem do store. */
export function getQueue(): DataState<QueueEntry[]> {
  const { queue } = useChefeStore.getState();
  if (queue.length === 0) return { status: "empty" };
  return { status: "ready", data: adaptSingletonQueue(queue) };
}

/** Agendamentos do singleton. */
export function getAppointments(): DataState<AppointmentItem[]> {
  const { agenda, profile } = useChefeStore.getState();
  if (agenda.length === 0) return { status: "empty" };
  return { status: "ready", data: adaptSingletonAgenda(agenda, profile.serviceDurationMin) };
}

/** Solicitações pendentes (encaixes e pedidos). */
export function getRequests(): DataState<ServiceRequest[]> {
  const { pendentes } = useChefeStore.getState();
  if (pendentes.length === 0) return { status: "empty" };
  return { status: "ready", data: adaptSingletonPendentes(pendentes) };
}

/** Avaliações recebidas. */
export function getReviews(): DataState<ReviewItem[]> {
  const { reviews } = useChefeStore.getState();
  if (reviews.length === 0) return { status: "empty" };
  return { status: "ready", data: adaptSingletonReviews(reviews) };
}

/**
 * Guarda de escrita compartilhado: toda escrita nova do painel/vitrine
 * passa por aqui e é BLOQUEADA até o gate correspondente ser comprovado.
 * O chamador deve exibir `detail` ao usuário — nunca silenciar a falha.
 */
export function requestWrite(operation: string, gate: WriteGate): WriteResult {
  return blockedWrite(gate, operation);
}
