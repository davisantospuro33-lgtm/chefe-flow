// ORDEM 42 — validação explícita de destino antes de escrita de teste.
// Sem confirmação de ambiente isolado, gravações de teste são bloqueadas.
// Sem fallback silencioso para local ou banco original.
export type Ambiente = "producao" | "testes-isolado" | "desconhecido";
export function ambienteAtual(): Ambiente {
  const ref = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
  if (!ref) return "desconhecido";
  if (ref.includes("tpowmeaurqdanhqiopdy")) return "producao";
  return "testes-isolado";
}
export function escritaTestePermitida(): boolean {
  return ambienteAtual() === "testes-isolado";
}
