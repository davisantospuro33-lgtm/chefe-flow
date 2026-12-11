/**
 * Auditoria de ações administrativas — ORDEM 11 (§5.6).
 *
 * Registro LOCAL (localStorage, append-only, teto de 200 entradas): o que o
 * CEO fez dentro do Laboratório (troca de modo, simulação, etc.). É um
 * registro de interface, NÃO uma auditoria de servidor — ações no banco
 * remoto e operações destrutivas continuam sem trilha até a auditoria de
 * servidor existir (módulo previsto). Nenhum dado privado de clientes é
 * registrado aqui.
 */
export interface AdminAuditEntry {
  id: string;
  ts: string;
  actor: "ceo" | "system";
  action: string;
  detail?: string;
  /** Resultado da tentativa — ORDEM 12 (§8): distingue tentativa, autorização e execução. */
  result?: "ok" | "denied" | "attempt";
}

const AUDIT_KEY = "ceo-chefe-admin-audit";
const AUDIT_MAX = 200;

function storageAvailable(): boolean {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

let memoryLog: AdminAuditEntry[] = [];

export function readAdminAudit(): AdminAuditEntry[] {
  if (!storageAvailable()) return [...memoryLog];
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AdminAuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAdminAudit(entry: Omit<AdminAuditEntry, "id" | "ts">): AdminAuditEntry {
  const full: AdminAuditEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ts: new Date().toISOString(),
  };
  const next = [...readAdminAudit(), full].slice(-AUDIT_MAX);
  if (storageAvailable()) {
    try {
      localStorage.setItem(AUDIT_KEY, JSON.stringify(next));
    } catch {
      memoryLog = next;
    }
  } else {
    memoryLog = next;
  }
  return full;
}

export function clearAdminAudit(): void {
  if (storageAvailable()) {
    try {
      localStorage.removeItem(AUDIT_KEY);
    } catch {
      // sem armazenamento: nada a limpar.
    }
  }
  memoryLog = [];
}

/**
 * Registra a decisão de acesso ao Laboratório — ORDEM 12 (§8).
 * É um registro de interface (localStorage, manipulável pelo cliente) e
 * NÃO substitui a trilha de auditoria de servidor (ver
 * docs/ADMIN_AUDIT_ARCHITECTURE.md). Não inclui user id.
 */
export function recordCeoAccessDecision(
  status: "owner" | "not_owner" | "no_session" | "owner_not_configured" | "error",
): AdminAuditEntry {
  return appendAdminAudit({
    actor: "system",
    action: "ceo.access",
    detail: status,
    result: status === "owner" ? "ok" : status === "error" ? "attempt" : "denied",
  });
}
