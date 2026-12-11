/**
 * Escritor de auditoria server-side (best-effort) — ORDEM 13 (§10).
 *
 * A trilha definitiva (`admin_audit_log`) só existe quando a migration
 * candidata de RLS for aplicada. Até lá, este escritor NÃO falha a
 * operação que o chama: se a tabela não existir, devolve
 * `{ ok: false, reason: "NOT_CONFIGURED" }`; se a escrita falhar por
 * outro motivo, devolve `{ ok: false, reason: "WRITE_FAILED" }`.
 * A função nunca lança e nunca recebe segredos (o tipo de entrada não
 * tem campo para senha, token ou chave).
 *
 * O `admin` é o cliente com privilégio de serviço (supabaseAdmin).
 * O `actorId` é o user id validado pelo middleware (nunca vindo do
 * cliente).
 */
export interface ServerAuditInput {
  actorId: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  result: "ok" | "denied" | "attempt";
  detail?: string;
  correlationId?: string;
}

export interface ServerAuditResult {
  ok: boolean;
  reason?: "NOT_CONFIGURED" | "WRITE_FAILED";
}

export interface ServerAuditAdmin {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => Promise<{
      error: { code?: string; message?: string } | null;
    }>;
  };
}

function isMissingTableError(error: { code?: string; message?: string }): boolean {
  return (
    error.code === "PGRST205" ||
    /Could not find the table/i.test(error.message ?? "") ||
    /relation .* does not exist/i.test(error.message ?? "")
  );
}

export async function recordServerAudit(
  admin: ServerAuditAdmin,
  input: ServerAuditInput,
): Promise<ServerAuditResult> {
  try {
    const { error } = await admin.from("admin_audit_log").insert({
      actor_id: input.actorId,
      actor_type: "platform_owner",
      action: input.action,
      resource_type: input.resourceType ?? null,
      resource_id: input.resourceId ?? null,
      result: input.result,
      detail: input.detail ?? null,
      correlation_id: input.correlationId ?? null,
    });
    if (!error) return { ok: true };
    if (isMissingTableError(error)) return { ok: false, reason: "NOT_CONFIGURED" };
    return { ok: false, reason: "WRITE_FAILED" };
  } catch {
    return { ok: false, reason: "WRITE_FAILED" };
  }
}
