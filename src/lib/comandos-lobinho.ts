// ORDEM 118 — comandos naturais do Lobinho (determinístico, honesto).
// Consulta executa na hora sobre dados reais; ação sensível NUNCA executa
// sem confirmação do profissional — retorna o pedido de autorização.

export interface ContextoComando {
  statusRotulo: string;
  expediente: string;
  servicos: { nome: string; preco: string; tempoMin: number }[];
  pendentes: number;
  filaVirtual: number;
  presenciais: number;
  agendaHojeConfirmados: number;
  proximoHorario: string | null;
  configurados: number;
  totalItens: number;
}

export interface ResultadoComando {
  especialidade: string;
  resposta: string;
  executado: boolean;
  precisaAutorizacao?: boolean;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function interpretarComando(texto: string, ctx: ContextoComando): ResultadoComando {
  const t = norm(texto);
  const tem = (...palavras: string[]) => palavras.some((p) => t.includes(p));

  if (tem("solicitac", "chegaram", "pedido")) {
    return {
      especialidade: "Recepção",
      executado: true,
      resposta:
        ctx.pendentes > 0
          ? `${ctx.pendentes} solicitação(ões) aguardando sua decisão no painel.`
          : "Nenhuma solicitação aguardando decisão agora.",
    };
  }
  if (tem("servico", "preco", "catalogo", "quanto custa")) {
    return {
      especialidade: "Serviços",
      executado: true,
      resposta:
        ctx.servicos.length > 0
          ? ctx.servicos.map((s) => `${s.nome} · R$ ${s.preco} · ${s.tempoMin} min`).join(" · ")
          : "Nenhum serviço completo salvo ainda. Cadastre no painel para a vitrine apresentar.",
    };
  }
  if (tem("agenda", "horario", "compromisso")) {
    return {
      especialidade: "Agenda",
      executado: true,
      resposta:
        ctx.agendaHojeConfirmados > 0
          ? `Hoje: ${ctx.agendaHojeConfirmados} confirmado(s)${ctx.proximoHorario ? `, próximo às ${ctx.proximoHorario}` : ""}.`
          : "Nenhum atendimento confirmado na agenda de hoje.",
    };
  }
  if (tem("fila", "encaixe", "proximo", "chama")) {
    if (tem("chama", "organiza", "prepara")) {
      return {
        especialidade: "Fila e Encaixe",
        executado: false,
        precisaAutorizacao: true,
        resposta: `Fila agora: ${ctx.presenciais} presencial(is), ${ctx.filaVirtual} virtual(is). Chamar/organizar muda o atendimento real — confirme no painel para eu executar.`,
      };
    }
    return {
      especialidade: "Fila e Encaixe",
      executado: true,
      resposta: `Presenciais: ${ctx.presenciais} · fila virtual: ${ctx.filaVirtual} · encaixes aguardando: ${ctx.pendentes}.`,
    };
  }
  if (tem("terminei", "conclui", "finalizei", "atualiza", "disponibilidade", "pausa", "encerra")) {
    return {
      especialidade: "Coordenador",
      executado: false,
      precisaAutorizacao: true,
      resposta: `Status atual: ${ctx.statusRotulo} (expediente ${ctx.expediente}). Essa mudança afeta clientes reais — confirme no painel para aplicar.`,
    };
  }
  if (tem("acompanh", "onde", "tracking", "rastre")) {
    return {
      especialidade: "Smart Tracking",
      executado: true,
      resposta: `Estado real: ${ctx.statusRotulo} · fila ${ctx.filaVirtual + ctx.presenciais}. Distância/rota só com localização voluntária do cliente — nada inventado.`,
    };
  }
  if (tem("operacao", "como esta", "resumo", "tudo")) {
    return {
      especialidade: "Coordenador",
      executado: true,
      resposta: `${ctx.statusRotulo} · expediente ${ctx.expediente} · solicitações ${ctx.pendentes} · fila ${ctx.presenciais + ctx.filaVirtual} · agenda hoje ${ctx.agendaHojeConfirmados} · espaço ${ctx.configurados}/${ctx.totalItens} configurado.`,
    };
  }
  return {
    especialidade: "Coordenador",
    executado: false,
    resposta:
      "Posso consultar solicitações, serviços, agenda, fila/encaixe, acompanhamento e o resumo da operação. Ação que muda o atendimento pede sua confirmação no painel.",
  };
}
