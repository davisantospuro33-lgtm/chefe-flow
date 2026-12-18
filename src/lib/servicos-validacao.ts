/** ORDEM 56: validação única de serviço — editor (Tela 1) e recepção leem a mesma regra sobre servicos_lista. */

export interface ServicoValidavel {
  nome?: string | null;
  preco?: string | null;
  tempoMin?: number | null;
}

export type PendenciaServico = "nome" | "preco" | "duracao";

/** Preço pt-BR ("25,00", "1.250,50") ou simples ("25.00"); negativo/não numérico = inválido. Zero é válido (grátis). */
export function precoValido(preco: string | null | undefined): boolean {
  const texto = (preco ?? "").trim().replace(/^R\$\s*/i, "");
  if (!texto || texto.startsWith("-")) return false;
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return false;
  const valor = Number(normalizado);
  return Number.isFinite(valor) && valor >= 0;
}

/** Preço pt-BR como número para totais; inválido = 0 (nunca NaN nem concatenação). */
export function precoNumero(preco: string | null | undefined): number {
  if (!precoValido(preco)) return 0;
  const texto = (preco ?? "").trim().replace(/^R\$\s*/i, "");
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : 0;
}

export function pendenciasServico(sv: ServicoValidavel): PendenciaServico[] {
  const pendencias: PendenciaServico[] = [];
  if (!sv.nome?.trim()) pendencias.push("nome");
  if (!precoValido(sv.preco)) pendencias.push("preco");
  if (!(typeof sv.tempoMin === "number" && Number.isFinite(sv.tempoMin) && sv.tempoMin > 0))
    pendencias.push("duracao");
  return pendencias;
}

export function servicoCompleto(sv: ServicoValidavel): boolean {
  return pendenciasServico(sv).length === 0;
}

const ORIENTACAO: Record<PendenciaServico, string> = {
  nome: "adicione o nome deste serviço",
  preco: "informe o preço",
  duracao: "defina a duração do atendimento",
};

/** Orientação compacta só com as pendências reais; null quando completo. */
export function orientacaoServico(sv: ServicoValidavel): string | null {
  const pendencias = pendenciasServico(sv);
  if (!pendencias.length) return null;
  const texto = pendencias.map((p) => ORIENTACAO[p]).join(", ");
  return `Para concluir: ${texto}.`;
}
