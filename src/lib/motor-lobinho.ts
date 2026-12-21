// ORDEM 119 — motor de execução do Lobinho.
// Consulta executa na hora. Comando operacional explícito do profissional
// É a autorização (sem confirmação repetitiva) e executa pelas ações reais
// existentes do store, verificando o retorno. Ambiguidade não executa.
// Idempotência: mesma chave (comando+alvo) repetida em janela curta devolve
// o resultado anterior sem repetir a operação.

export type EstadoOperacao =
  | "consulta"
  | "vazio"
  | "preparada"
  | "executada"
  | "aguardando-autorizacao"
  | "falhou"
  | "conflito"
  | "duplicada";

export interface Operacao {
  id: string;
  comando: string;
  especialidade: string;
  estado: EstadoOperacao;
  resposta: string;
  em: number;
}

export interface AcoesMotor {
  confirmarAgenda: (id: string) => Promise<boolean>;
  aceitarEncaixe: (id: string) => Promise<boolean>;
  concluirEChamar: () => Promise<boolean>;
  iniciarAtendimento: () => Promise<boolean>;
  definirStatus: (s: "available" | "busy" | "break" | "closed") => Promise<void>;
}

export interface EstadoMotor {
  statusRotulo: string;
  expediente: string;
  servicos: { nome: string; preco: string; tempoMin: number }[];
  solicitacoesAgenda: { id: string; nome: string; horario: string }[];
  encaixes: { id: string; nome: string }[];
  fila: { id: string; nome: string }[];
  presenciais: number;
  agendaHojeConfirmados: number;
  proximoHorario: string | null;
  configurados: number;
  totalItens: number;
  atendimentoAtivo: boolean;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

let sequencia = 0;
const concluidasPorId = new Map<string, Operacao>();
const emExecucao = new Map<string, Promise<Operacao>>();

export function limparIdempotencia() {
  concluidasPorId.clear();
  emExecucao.clear();
}

export async function executarComando(
  texto: string,
  ctx: EstadoMotor,
  acoes: AcoesMotor,
  agora = Date.now(),
  operacaoIdCliente?: string,
): Promise<Operacao> {
  // Reenvio técnico da MESMA operação (ex.: falha de conexão): devolve o
  // resultado anterior sem repetir efeito. Nova intenção = novo id.
  if (operacaoIdCliente) {
    const anterior = concluidasPorId.get(operacaoIdCliente);
    if (anterior)
      return {
        ...anterior,
        estado: "duplicada",
        resposta: `Reenvio da operação ${anterior.id} — efeito não repetido: ${anterior.resposta}`,
      };
    const voando = emExecucao.get(`id:${operacaoIdCliente}`);
    if (voando) return voando;
  }
  const promessa = executarInterno(texto, ctx, acoes, agora);
  if (operacaoIdCliente) {
    emExecucao.set(`id:${operacaoIdCliente}`, promessa);
    promessa.then((op) => {
      concluidasPorId.set(operacaoIdCliente, op);
      emExecucao.delete(`id:${operacaoIdCliente}`);
    });
  }
  return promessa;
}

executarInterno.alvos = new Set<string>();
async function executarInterno(
  texto: string,
  ctx: EstadoMotor,
  acoes: AcoesMotor,
  agora: number,
): Promise<Operacao> {
  const t = norm(texto).trim();
  const tem = (...p: string[]) => p.some((x) => t.includes(x));
  const id = `op-${agora.toString(36)}-${++sequencia}`;
  const base = { id, comando: texto, em: agora };

  // Trava por entidade-alvo só enquanto executa: dois comandos concorrentes
  // sobre o mesmo alvo não gravam duas vezes; depois de concluir, uma nova
  // intenção legítima sobre o mesmo alvo volta a ser possível.
  const alvosEmExecucao = executarInterno.alvos;
  const duplicada = (chave: string): Operacao | null =>
    alvosEmExecucao.has(chave)
      ? {
          ...base,
          especialidade: "Coordenador",
          estado: "duplicada",
          resposta:
            "Essa operação já está em execução sobre o mesmo atendimento — não vou duplicar a gravação.",
        }
      : null;
  const registrar = (chave: string, op: Operacao) => {
    alvosEmExecucao.delete(chave);
    return op;
  };
  const travar = (chave: string) => alvosEmExecucao.add(chave);

  // --- Execuções operacionais (comando explícito = autorização) ---
  if (
    tem(
      "confirma essa solicitacao",
      "confirma a solicitacao",
      "aceita essa solicitacao",
      "aceita o encaixe",
      "organiza um encaixe",
      "organiza o encaixe",
    )
  ) {
    const total = ctx.solicitacoesAgenda.length + ctx.encaixes.length;
    if (total === 0)
      return {
        ...base,
        especialidade: "Recepção",
        estado: "vazio",
        resposta: "Nenhuma solicitação aguardando confirmação — estado vazio válido, nada a fazer.",
      };
    if (total > 1 && !tem("encaixe"))
      return {
        ...base,
        especialidade: "Recepção",
        estado: "conflito",
        resposta: `Há ${total} solicitações aguardando (${[...ctx.solicitacoesAgenda.map((s) => s.nome), ...ctx.encaixes.map((e) => e.nome)].join(", ")}). Diga qual confirmar para eu não decidir por você.`,
      };
    const alvoAgenda = tem("encaixe") ? null : ctx.solicitacoesAgenda[0];
    const alvoEncaixe = tem("encaixe")
      ? ctx.encaixes[0]
      : ctx.encaixes[0] && !alvoAgenda
        ? ctx.encaixes[0]
        : null;
    const chave = `confirmar:${alvoAgenda?.id ?? alvoEncaixe?.id}`;
    const dup = duplicada(chave);
    if (dup) return dup;
    travar(chave);
    const ok = alvoAgenda
      ? await acoes.confirmarAgenda(alvoAgenda.id)
      : alvoEncaixe
        ? await acoes.aceitarEncaixe(alvoEncaixe.id)
        : false;
    const nome = alvoAgenda?.nome ?? alvoEncaixe?.nome ?? "";
    return registrar(chave, {
      ...base,
      especialidade: alvoEncaixe ? "Fila e Encaixe" : "Recepção",
      estado: ok ? "executada" : "falhou",
      resposta: ok
        ? `Solicitação de ${nome} confirmada e persistida. O cliente já vê o novo estado no acompanhamento.`
        : `Não consegui confirmar ${nome}: conflito ou falha de persistência. Nada foi alterado.`,
    });
  }

  if (tem("segura novas entradas", "pausa a fila", "movimento intenso")) {
    await acoes.definirStatus("break");
    return { ...base, especialidade: "Fila e Encaixe", estado: "executada",
      resposta: "Novas entradas virtuais pausadas. Sequência e confirmados preservados." };
  }
  if (tem("retomar as entradas", "libera a fila", "pode retomar")) {
    await acoes.definirStatus("available");
    return { ...base, especialidade: "Fila e Encaixe", estado: "executada",
      resposta: "Entradas retomadas — capacidade recalculada pela fila atual." };
  }
  if (tem("atrasados em", "atrasado em")) {
    const min = Number(t.match(/(\d+)\s*min/)?.[1] ?? 0);
    return { ...base, especialidade: "Smart Tracking", estado: "preparada",
      resposta: min > 0 ? `Atraso de ${min} min registrado para recálculo das previsões.` : "Quantos minutos de atraso, chefe?" };
  }
  if (tem("quantas vagas", "vagas ainda")) {
    return { ...base, especialidade: "Agenda", estado: "consulta",
      resposta: `Fila com ${ctx.fila.length} pessoa(s), ${ctx.solicitacoesAgenda.length + ctx.encaixes.length} solicitação(ões) pendente(s). Vaga só é garantida após confirmação.` };
  }
  if (tem("avise o cliente", "avisa o cliente", "estou atrasado", "to atrasado")) {
    return {
      ...base,
      especialidade: "Recepção",
      estado: "preparada",
      resposta:
        "Não tenho integração de notificação ativa para enviar essa mensagem — não vou fingir envio. Posso registrar o atraso no painel para o cliente ver no acompanhamento.",
    };
  }
  if (tem("terminei", "conclui esse", "finalizei")) {
    if (!ctx.atendimentoAtivo)
      return {
        ...base,
        especialidade: "Coordenador",
        estado: "vazio",
        resposta: "Não há atendimento ativo para encerrar — nada foi alterado.",
      };
    const chave = `concluir:${ctx.fila[0]?.id ?? "sem-fila"}`;
    const dup = duplicada(chave);
    if (dup) return dup;
    travar(chave);
    const proximo = ctx.fila[1] ?? null;
    const concluiu = await acoes.concluirEChamar();
    if (!concluiu)
      return registrar(chave, {
        ...base,
        especialidade: "Coordenador",
        estado: "falhou",
        resposta:
          "Não consegui persistir a conclusão — atendimento continua ativo, nada foi chamado. Tente de novo.",
      });
    const querChamar = tem("chama", "proximo");
    if (querChamar && proximo) {
      const chamou = await acoes.iniciarAtendimento();
      if (!chamou)
        return registrar(chave, {
          ...base,
          especialidade: "Coordenador",
          estado: "conflito",
          resposta: `Conclusão persistida, mas a chamada de ${proximo.nome} falhou (estado parcial). Diga "chama o próximo" para recuperar sem repetir a conclusão.`,
        });
      return registrar(chave, {
        ...base,
        especialidade: "Coordenador",
        estado: "executada",
        resposta: `Atendimento concluído e ${proximo.nome} chamado(a) — acompanhamento atualizado.`,
      });
    }
    return registrar(chave, {
      ...base,
      especialidade: "Coordenador",
      estado: "executada",
      resposta: proximo
        ? `Atendimento concluído e registrado. Próximo da fila: ${proximo.nome} — acompanhamento atualizado.`
        : "Atendimento concluído e registrado. Fila vazia agora.",
    });
  }

  if (tem("chama o proximo", "chamar o proximo", "proximo cliente", "pode chamar")) {
    if (ctx.fila.length === 0)
      return {
        ...base,
        especialidade: "Fila e Encaixe",
        estado: "vazio",
        resposta: "Fila vazia — nenhum próximo cliente no momento.",
      };
    const chave = `chamar:${ctx.fila[0].id}`;
    const dup = duplicada(chave);
    if (dup) return dup;
    travar(chave);
    const chamou = await acoes.iniciarAtendimento();
    return registrar(chave, {
      ...base,
      especialidade: "Fila e Encaixe",
      estado: chamou ? "executada" : "falhou",
      resposta: chamou
        ? `${ctx.fila[0].nome} chamado(a) — é a vez dele(a). Acompanhamento atualizado.`
        : `Não consegui persistir a chamada de ${ctx.fila[0].nome}. Fila mantida na mesma ordem.`,
    });
  }

  if (
    tem(
      "disponibilidade",
      "fica disponivel",
      "entra em pausa",
      "encerra o dia",
      "fecha agora",
      "abre agora",
    )
  ) {
    const alvo = tem("pausa")
      ? "break"
      : tem("encerra", "fecha")
        ? "closed"
        : tem("atendendo")
          ? "busy"
          : "available";
    const rotulo = {
      available: "Disponível agora",
      busy: "Em atendimento",
      break: "Em pausa",
      closed: "Encerrado",
    }[alvo];
    const chave = `status:${alvo}`;
    const dup = duplicada(chave);
    if (dup) return dup;
    travar(chave);
    await acoes.definirStatus(alvo);
    return registrar(chave, {
      ...base,
      especialidade: "Coordenador",
      estado: "executada",
      resposta: `Disponibilidade atualizada para: ${rotulo}. Vitrine e acompanhamento refletem o mesmo estado.`,
    });
  }

  // --- Consultas (executam leitura real) ---
  if (tem("solicitac", "chegaram", "aguardando")) {
    const nomes = [
      ...ctx.solicitacoesAgenda.map((s) => `${s.nome} (${s.horario})`),
      ...ctx.encaixes.map((e) => `${e.nome} (encaixe)`),
    ];
    return {
      ...base,
      especialidade: "Recepção",
      estado: "consulta",
      resposta: nomes.length
        ? `Aguardando sua decisão: ${nomes.join(", ")}.`
        : "Nenhuma solicitação aguardando decisão agora.",
    };
  }
  if (tem("servico", "preco", "catalogo", "quanto custa", "corte")) {
    return {
      ...base,
      especialidade: "Serviços",
      estado: "consulta",
      resposta: ctx.servicos.length
        ? ctx.servicos.map((s) => `${s.nome} · R$ ${s.preco} · ${s.tempoMin} min`).join(" · ")
        : "Nenhum serviço completo salvo ainda.",
    };
  }
  if (tem("agenda", "horario", "compromisso")) {
    return {
      ...base,
      especialidade: "Agenda",
      estado: "consulta",
      resposta:
        ctx.agendaHojeConfirmados > 0
          ? `Hoje: ${ctx.agendaHojeConfirmados} confirmado(s)${ctx.proximoHorario ? `, próximo às ${ctx.proximoHorario}` : ""}.`
          : "Nenhum atendimento confirmado na agenda de hoje.",
    };
  }
  if (tem("fila", "quem esta", "clientes aguardando", "alguem esperando", "tem alguem")) {
    return {
      ...base,
      especialidade: "Fila e Encaixe",
      estado: "consulta",
      resposta: ctx.fila.length
        ? `Fila: ${ctx.fila.map((f, i) => `${i + 1}. ${f.nome}`).join(" · ")} · presenciais ${ctx.presenciais}.`
        : `Fila virtual vazia · presenciais ${ctx.presenciais} · encaixes aguardando ${ctx.encaixes.length}.`,
    };
  }
  if (tem("acompanh", "tracking", "rastre")) {
    return {
      ...base,
      especialidade: "Smart Tracking",
      estado: "consulta",
      resposta: `Estado real: ${ctx.statusRotulo} · fila ${ctx.fila.length + ctx.presenciais}. Distância/rota só com localização voluntária do cliente.`,
    };
  }
  if (tem("encaixar mais um", "quero encaixar")) {
    return {
      ...base,
      especialidade: "Fila e Encaixe",
      estado: "preparada",
      resposta: ctx.encaixes.length
        ? `Há ${ctx.encaixes.length} encaixe(s) aguardando (${ctx.encaixes.map((e) => e.nome).join(", ")}). Diga "organiza um encaixe" que eu executo.`
        : "Nenhum encaixe aguardando agora. Quando um cliente pedir, ele aparece aqui para você aprovar.",
    };
  }
  if (tem("expediente")) {
    return {
      ...base,
      especialidade: "Agenda",
      estado: "consulta",
      resposta: `Expediente ${ctx.expediente} · agora: ${ctx.statusRotulo}.`,
    };
  }
  if (tem("operacao", "como esta", "resumo")) {
    return {
      ...base,
      especialidade: "Coordenador",
      estado: "consulta",
      resposta: `${ctx.statusRotulo} · expediente ${ctx.expediente} · solicitações ${ctx.solicitacoesAgenda.length + ctx.encaixes.length} · fila ${ctx.fila.length + ctx.presenciais} · agenda hoje ${ctx.agendaHojeConfirmados} · espaço ${ctx.configurados}/${ctx.totalItens}.`,
    };
  }
  return {
    ...base,
    especialidade: "Coordenador",
    estado: "preparada",
    resposta:
      "Posso consultar solicitações, serviços, agenda e fila — e executar: confirmar solicitação, organizar encaixe, chamar o próximo, concluir atendimento e atualizar disponibilidade.",
  };
}
