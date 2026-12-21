/**
 * ORDEM 134 — triagem de conversas (Instagram/WhatsApp).
 * Regra central: NENHUM convite sem autorização individual do Davi.
 * Sem canal oficialmente conectado, nada é recebido nem enviado —
 * este módulo só interpreta texto e organiza a decisão.
 */
export type EstadoConversa =
  | "nova" | "interessado" | "aguardando-decisao" | "autorizado"
  | "link-enviado" | "solicitacao-recebida" | "na-sequencia"
  | "aguardando" | "proximo" | "em-atendimento" | "concluido"
  | "nao-autorizado" | "esclarecimento" | "falha-comunicacao";

export interface Triagem {
  intencao: "corte" | "vaga" | "preco" | "espera" | "outro";
  pessoas: number;
  duracaoTotalMin: number;
  totalReais: number;
  interesse: boolean;
  resumo: string;
}

const NUMEROS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5,
};

export function triarMensagem(texto: string, duracaoServicoMin = 40, precoServico = 25): Triagem {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let pessoas = 1;
  const m = t.match(/(?:somos|vamos em) (\w+)|(\d+) pessoas/);
  if (m) pessoas = NUMEROS[m[1]] ?? Number(m[2]) ?? 1;
  else if (/meus dois filhos|duas criancas|dois filhos/.test(t)) pessoas = 3;
  else if (/com meu filho|com minha filha|com meu pai|com minha mae|eu e /.test(t)) pessoas = 2;

  const intencao: Triagem["intencao"] =
    /quanto custa|preco|valor/.test(t) ? "preco"
    : /quanto tempo|espera|demora/.test(t) ? "espera"
    : /vaga|horario|hoje|mais tarde|garantir minha vez/.test(t) ? "vaga"
    : /cortar|corte|cabelo/.test(t) ? "corte"
    : "outro";
  const interesse = intencao !== "outro";
  return {
    intencao,
    pessoas,
    duracaoTotalMin: pessoas * duracaoServicoMin,
    totalReais: pessoas * precoServico,
    interesse,
    resumo: interesse
      ? `${pessoas} pessoa(s) · ${pessoas * duracaoServicoMin} min de capacidade · intenção: ${intencao}`
      : "Sem interesse de atendimento identificado — não convidar.",
  };
}

/** Previsão sequencial honesta: soma durações à frente + atraso. */
export function preverAtendimento(
  posicaoNaFila: number,
  duracaoMin: number,
  atrasoMin = 0,
  agora = Date.now(),
): { inicioEstimado: number; rotulo: string } {
  const inicio = agora + (posicaoNaFila * duracaoMin + atrasoMin) * 60_000;
  return {
    inicioEstimado: inicio,
    rotulo: `previsão ~${new Date(inicio).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} (estimativa, pode mudar)`,
  };
}
