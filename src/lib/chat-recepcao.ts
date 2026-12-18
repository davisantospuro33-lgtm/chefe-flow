/** Recepção determinística sobre dados reais do perfil/operação.
 * Sem provedor generativo: responde só o que os dados cadastrados sustentam.
 * Intenção desconhecida retorna null (o chat tenta o servidor; se ele falhar,
 * a missão falha honestamente em vez de inventar resposta). */
import { servicoCompleto } from "./servicos-validacao";
import type { EstadoMissao } from "./missoes";

export interface DadosRecepcao {
  marca: string;
  status: string; // available | busy | break | closed
  servicos: { nome?: string | null; preco?: string | null; tempoMin?: number | null }[];
  /** true só quando servicos_lista veio salvo pelo profissional (ORDEM 50). */
  servicosSalvos: boolean;
  abre: number;
  fecha: number;
  dias: number[]; // 0=domingo
  expedienteSalvo: boolean;
  presencial: number;
  encaixe: number;
  /** Contexto do profissional (painel); ausente na conversa com o cliente. */
  pendentes?: number;
  agendaHojeConfirmados?: number;
  pendenciasConfig?: string[];
}

export interface RespostaRecepcao {
  texto: string;
  estado: EstadoMissao;
  evidencia?: string;
}

const normalizar = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const hora = (h: number) => `${String(h).padStart(2, "0")}:00`;
const preco = (p: string) => (/^R\$/i.test(p.trim()) ? p.trim() : `R$ ${p.trim()}`);

export function responderRecepcao(pergunta: string, d: DadosRecepcao): RespostaRecepcao | null {
  const q = normalizar(pergunta);

  // Painel do profissional: operação, solicitações e configuração pendente,
  // sempre dos dados reais passados pelo chat — sem dado, sem resposta inventada.
  if (d.pendentes !== undefined && /(operacao|solicitac|pendente|aguardando|decisao)/.test(q)) {
    const statusTxt =
      d.status === "available"
        ? "disponível agora"
        : d.status === "busy"
          ? "em atendimento"
          : d.status === "break"
            ? "em pausa"
            : "encerrado no momento";
    return {
      texto:
        `Sua operação agora: ${statusTxt}. ` +
        (d.pendentes > 0
          ? `${d.pendentes} solicitação(ões) aguardando sua decisão no painel. `
          : "Nenhuma solicitação aguardando decisão. ") +
        `Fila presencial: ${d.presencial} no local, ${d.encaixe} no encaixe. ` +
        ((d.agendaHojeConfirmados ?? 0) > 0
          ? `Agenda de hoje: ${d.agendaHojeConfirmados} confirmado(s).`
          : "Nenhum atendimento confirmado na agenda de hoje."),
      estado: "concluida-com-evidencia",
      evidencia: `status ${d.status} · pendentes ${d.pendentes} · presencial ${d.presencial} · encaixe ${d.encaixe} · agenda hoje ${d.agendaHojeConfirmados ?? 0}`,
    };
  }

  if (d.pendenciasConfig !== undefined && /(configur|pendencia|cadastro|falta|completar)/.test(q)) {
    return d.pendenciasConfig.length
      ? {
          texto: `Faltam ${d.pendenciasConfig.length} item(ns) para seu espaço ficar completo: ${d.pendenciasConfig.join(", ")}. A recepção do painel mostra cada um e leva direto à ferramenta — valor padrão não conta como configurado.`,
          estado: "intervencao",
          evidencia: `pendências reais: ${d.pendenciasConfig.join(", ")}`,
        }
      : {
          texto: "Seu espaço está com a configuração completa — nenhum item pendente na recepção.",
          estado: "concluida-com-evidencia",
          evidencia: "recepção sem itens pendentes",
        };
  }

  if (/(servico|oferecem|preco|valor|quanto custa|catalogo)/.test(q)) {
    const validos = d.servicosSalvos ? d.servicos.filter(servicoCompleto) : [];
    if (!validos.length) {
      return {
        texto: `Ainda não há serviços cadastrados na vitrine de ${d.marca}. Assim que o profissional cadastrar no painel, eu apresento aqui com preço e duração.`,
        estado: "intervencao",
        evidencia: "servicos_lista sem serviço completo salvo",
      };
    }
    const lista = validos
      .map((s) => `• ${s.nome!.trim()} — ${preco(s.preco!)} · ${s.tempoMin} min`)
      .join("\n");
    return {
      texto: `Serviços de ${d.marca}:\n${lista}\nQuer que eu explique como solicitar um deles?`,
      estado: "concluida-com-evidencia",
      evidencia: `${validos.length} serviço(s) completo(s) lidos de servicos_lista`,
    };
  }

  if (/(horario|disponivel|disponibilidade|abre|fecha|funciona que horas|expediente)/.test(q)) {
    if (!d.expedienteSalvo) {
      return {
        texto: "O expediente ainda não foi cadastrado pelo profissional, então não vou inventar horário. Posso te mostrar os serviços enquanto isso?",
        estado: "intervencao",
        evidencia: "expediente sem cadastro salvo",
      };
    }
    const dias = [...d.dias].sort((a, b) => a - b).map((i) => DIAS[i]).filter(Boolean).join(", ");
    const agora =
      d.status === "available"
        ? "Agora o status está disponível."
        : d.status === "busy"
          ? "Agora está em atendimento."
          : d.status === "break"
            ? "Agora está em pausa."
            : "Agora está encerrado.";
    return {
      texto: `Expediente cadastrado: ${dias}, das ${hora(d.abre)} às ${hora(d.fecha)}. ${agora} Horário livre exato depende da fila e da agenda do momento.`,
      estado: "concluida-com-evidencia",
      evidencia: `expediente salvo ${hora(d.abre)}–${hora(d.fecha)} · status ${d.status}`,
    };
  }

  if (/(fila|previsao|espera|quantas pessoas|a frente|estado do meu|acompanh)/.test(q)) {
    const total = d.presencial + d.encaixe;
    return {
      texto:
        total === 0
          ? "Neste momento não há ninguém na fila presencial nem no encaixe virtual. Isso é o estado atual, não uma reserva de horário."
          : `Agora são ${d.presencial} na fila presencial e ${d.encaixe} no encaixe virtual. A presencial tem prioridade conforme a configuração do profissional; previsão é estimativa, não promessa.`,
      estado: "concluida-com-evidencia",
      evidencia: `presencial ${d.presencial} · encaixe ${d.encaixe} (motor único)`,
    };
  }

  if (/(como funciona|encaixe|solicitar|agendar|marcar|quero atendimento)/.test(q)) {
    return {
      texto:
        "Funciona assim: você escolhe um serviço da vitrine, eu consulto a disponibilidade real e te mostro o resumo. Só vira solicitação depois da sua confirmação explícita — intenção não é confirmação. Me diz qual serviço você quer que eu começo por ele.",
      estado: "aguardando-informacao",
      evidencia: "aguardando escolha do serviço; nenhuma gravação feita",
    };
  }

  return null;
}
