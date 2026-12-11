/**
 * Caminho sequencial (fail-fast) do reset da demo — ORDEM 13 (§3).
 *
 * É o fallback quando o RPC transacional `chefe_demo_reset` (migration
 * candidata 20261211000000) ainda não existe no banco. NÃO é atômico:
 * cada passo é uma requisição PostgREST independente. A ordem é fail-fast —
 * o passo destrutivo (apagar a fila) só roda depois que os passos
 * reversíveis tiveram sucesso. Se um passo falhar, a função lança o erro
 * nomeando o passo e NÃO executa os passos seguintes.
 *
 * O reset é idempotente por construção: zerar valores já zerados e apagar
 * de uma fila já vazia retorna sucesso sem efeitos.
 *
 * `admin` é o cliente com privilégio de serviço (supabaseAdmin). A função
 * recebe o cliente como parâmetro para ser testável com falhas injetadas.
 */
export interface DemoResetStepResult {
  step: "state" | "status" | "queue";
  ok: boolean;
}

export interface DemoResetSequentialResult {
  ok: true;
  atomic: false;
  steps: DemoResetStepResult[];
}

interface AdminQuery {
  update: (patch: Record<string, unknown>) => {
    eq: (col: string, val: unknown) => Promise<{ error: { message: string } | null }>;
  };
  upsert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  delete: () => {
    neq: (col: string, val: unknown) => Promise<{ error: { message: string } | null }>;
  };
}

export interface DemoResetAdmin {
  from: (table: string) => AdminQuery;
}

export async function executeSequentialReset(
  admin: DemoResetAdmin,
): Promise<DemoResetSequentialResult> {
  const steps: DemoResetStepResult[] = [];

  const state = await admin
    .from("chefe_state")
    .update({ stage: 0, extra_minutes: 0, presencial_count: 0 })
    .eq("id", 1);
  if (state.error) {
    throw new Error(`resetDemo falhou no passo estado: ${state.error.message}`);
  }
  steps.push({ step: "state", ok: true });

  const status = await admin.from("chefe_status_salao").upsert({ id: 1, pessoas_no_salao: 0 });
  if (status.error) {
    throw new Error(`resetDemo falhou no passo status: ${status.error.message}`);
  }
  steps.push({ step: "status", ok: true });

  const queue = await admin
    .from("chefe_queue")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (queue.error) {
    throw new Error(`resetDemo falhou no passo fila: ${queue.error.message}`);
  }
  steps.push({ step: "queue", ok: true });

  return { ok: true, atomic: false, steps };
}
