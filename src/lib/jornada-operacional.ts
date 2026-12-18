// ORDEM 61 — regras puras da jornada cliente ↔ painel.
// Uma única fonte de decisão para conflito, duplicidade, transição de
// estado e privacidade. Sem acesso a banco: quem persiste é o store,
// e a prova remota continua dependendo do ambiente isolado de testes.

export type StatusSolicitacao = "pendente" | "confirmado" | "recusado" | "cancelado";

export interface ItemAgendaLike {
  id: string;
  phone: string | null;
  scheduledAt: number;
  status: string;
}

const TRANSICOES: Record<StatusSolicitacao, StatusSolicitacao[]> = {
  pendente: ["confirmado", "recusado", "cancelado"],
  confirmado: ["cancelado"],
  recusado: [],
  cancelado: [],
};

export function transicaoValida(de: string, para: StatusSolicitacao): boolean {
  const lista = TRANSICOES[de as StatusSolicitacao];
  return Boolean(lista && lista.includes(para));
}

/** Só pendente/confirmado ocupam capacidade; recusado/cancelado liberam. */
export function ocupaCapacidade(status: string): boolean {
  return status === "pendente" || status === "confirmado";
}

export function conflitoAgenda(
  agenda: ItemAgendaLike[],
  inicioMs: number,
  duracaoMin: number,
  ignorarId?: string,
): ItemAgendaLike | null {
  const bloco = Math.max(1, duracaoMin) * 60_000;
  return (
    agenda.find(
      (a) =>
        a.id !== ignorarId &&
        ocupaCapacidade(a.status) &&
        inicioMs < a.scheduledAt + bloco &&
        a.scheduledAt < inicioMs + bloco,
    ) ?? null
  );
}

export function normalizarTelefone(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "");
}

/** Mesmo telefone + mesmo horário ativo = solicitação duplicada. */
export function solicitacaoDuplicada(
  agenda: ItemAgendaLike[],
  phone: string,
  inicioMs: number,
): boolean {
  const tel = normalizarTelefone(phone);
  if (!tel) return false;
  return agenda.some(
    (a) =>
      ocupaCapacidade(a.status) &&
      a.scheduledAt === inicioMs &&
      normalizarTelefone(a.phone) === tel,
  );
}

/** Confirmar exige: estar pendente e não colidir com outro confirmado. */
export function podeConfirmar(
  agenda: ItemAgendaLike[],
  id: string,
  duracaoMin: number,
): { ok: boolean; motivo?: string } {
  const item = agenda.find((a) => a.id === id);
  if (!item) return { ok: false, motivo: "solicitação não encontrada" };
  if (!transicaoValida(item.status, "confirmado"))
    return { ok: false, motivo: `estado ${item.status} não pode ser confirmado` };
  const bloco = Math.max(1, duracaoMin) * 60_000;
  const choque = agenda.find(
    (a) =>
      a.id !== id &&
      a.status === "confirmado" &&
      item.scheduledAt < a.scheduledAt + bloco &&
      a.scheduledAt < item.scheduledAt + bloco,
  );
  if (choque) return { ok: false, motivo: "horário já confirmado para outro cliente" };
  return { ok: true };
}

/** Encaixe duplicado: mesmo nome+referência ainda aguardando liberação. */
export function encaixeDuplicado(
  pendentes: { name: string; referencia: string }[],
  name: string,
  referencia: string,
): boolean {
  const n = name.trim().toLowerCase();
  const r = referencia.trim().toLowerCase();
  return pendentes.some(
    (p) => p.name.trim().toLowerCase() === n && p.referencia.trim().toLowerCase() === r,
  );
}

/** Cliente só enxerga a própria solicitação — nunca a de outro cliente. */
export function visivelParaCliente(item: { id: string }, meuId: string | null): boolean {
  return Boolean(meuId) && item.id === meuId;
}
