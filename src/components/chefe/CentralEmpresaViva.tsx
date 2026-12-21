import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Inbox, MessageCircle, Sparkles, Users } from "lucide-react";
import { useChefeStore } from "@/lib/chefe-store";
import { statusEfetivo } from "@/lib/status-expediente";
import { avaliarItensRecepcao, type DestinoPainel } from "@/lib/recepcao-itens";
import { servicoCompleto } from "@/lib/servicos-validacao";
import { MASCOTES } from "@/lib/mascotes";
import { Cena3D } from "./Cena3D";

// ORDEM 92 — Central Empresa Viva integrada ao painel real (/painel).
// Tudo aqui lê o estado real da aplicação (useChefeStore): status efetivo,
// fila, pendentes, agenda e pendências de configuração. Nada é inventado:
// ausência de dado aparece como ausência. O protagonista é o mascote
// escolhido pelo profissional (imagem 3D existente, sem fingir animação
// de personagem); o chat é o CEOChefeChat já existente, aberto pelo painel.

const ROTULO_STATUS: Record<string, string> = {
  available: "Disponível agora",
  busy: "Em atendimento",
  break: "Em pausa",
  closed: "Encerrado no momento",
};

const COR_STATUS: Record<string, string> = {
  available: "bg-emerald-400",
  busy: "bg-cyan-400",
  break: "bg-cyan-300",
  closed: "bg-zinc-500",
};

const ESPECIALIDADES = [
  "Recepção",
  "Serviços",
  "Agenda",
  "Fila e Encaixe",
  "Smart Tracking",
  "Coordenação",
];

interface Props {
  onAbrirChat?: () => void;
  onIr?: (destino: DestinoPainel) => void;
}

export function CentralEmpresaViva({ onAbrirChat, onIr }: Props) {
  const profile = useChefeStore((s) => s.profile);
  const statusBruto = useChefeStore((s) => s.status);
  const queue = useChefeStore((s) => s.queue);
  const pendentes = useChefeStore((s) => s.pendentes);
  const agenda = useChefeStore((s) => s.agenda);
  const presencialCount = useChefeStore((s) => s.presencialCount);
  const [resumoAberto, setResumoAberto] = useState(false);
  // Status efetivo depende do relógio: reavalia a cada minuto para a central
  // não continuar dizendo "disponível" depois que o expediente fecha.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const status = statusEfetivo(
    statusBruto,
    agora,
    profile.serviceOpenHour,
    profile.serviceCloseHour,
    profile.serviceDays,
    profile.origemSalva.expediente,
  );
  const mascote = profile.mascote || "lobinho";
  const mascoteEscolhido = profile.origemSalva.avatar;

  const { agendaHoje, proximaAgenda } = useMemo(() => {
    const inicioDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
    const fimDia = inicioDia + 24 * 60 * 60 * 1000;
    // Só confirmado é agenda do dia; solicitação pendente não vira compromisso.
    const validas = agenda.filter((a) => a.status === "confirmado");
    const hoje = validas.filter((a) => a.scheduledAt >= inicioDia && a.scheduledAt < fimDia);
    const futuras = validas
      .filter((a) => a.scheduledAt >= agora.getTime())
      .sort((a, b) => a.scheduledAt - b.scheduledAt);
    return { agendaHoje: hoje, proximaAgenda: futuras[0] ?? null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agenda]);

  const itens = avaliarItensRecepcao(profile);
  const pendenciasConfig = itens.filter((i) => i.estado !== "configurado");
  const servicosCompletos = (profile.servicosLista ?? []).filter(servicoCompleto).length;
  const expediente = profile.origemSalva.expediente
    ? `${String(profile.serviceOpenHour).padStart(2, "0")}h–${String(profile.serviceCloseHour).padStart(2, "0")}h`
    : "não cadastrado";

  // Recepção contextual: resumo determinístico sobre os dados reais acima.
  const resumoOperacao = [
    `Status efetivo: ${ROTULO_STATUS[status]} (expediente ${expediente}).`,
    queue.length > 0 || presencialCount > 0
      ? `Fila presencial: ${presencialCount} no local, ${queue.length} na fila registrada.`
      : "Fila presencial vazia no momento.",
    pendentes.length > 0
      ? `${pendentes.length} solicitação(ões) aguardando sua decisão.`
      : "Nenhuma solicitação pendente aguardando decisão.",
    agendaHoje.length > 0
      ? `Agenda de hoje: ${agendaHoje.length} atendimento(s) confirmado(s)${proximaAgenda ? `; próximo às ${new Date(proximaAgenda.scheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}.`
      : "Nenhum atendimento confirmado na agenda de hoje.",
    servicosCompletos > 0
      ? `${servicosCompletos} serviço(s) completo(s) cadastrado(s).`
      : "Nenhum serviço completo cadastrado ainda — a vitrine não mostra serviço sem cadastro real.",
    pendenciasConfig.length > 0
      ? `Configuração: ${pendenciasConfig.length} item(ns) pendente(s) — ${pendenciasConfig.map((i) => i.rotulo).join(", ")}.`
      : "Configuração do espaço completa.",
  ];

  // ORDEM 126: "o que fazer agora" — uma prioridade, dados reais.
  const stage = useChefeStore((s) => s.stage);
  const solicitacoesAgenda = agenda.filter((a) => a.status === "pendente");
  const agoraAcao =
    solicitacoesAgenda.length + pendentes.length > 0
      ? { texto: `${solicitacoesAgenda.length + pendentes.length} solicitação(ões) aguardando sua decisão`, destino: { tab: "tela2" } as DestinoPainel }
      : stage > 0
        ? { texto: `Atendimento em andamento${queue[0] ? ` · próximo: ${queue[0].name}` : ""}`, destino: { tab: "tela2" } as DestinoPainel }
        : queue.length > 0
          ? { texto: `Chamar o próximo: ${queue[0].name}`, destino: { tab: "tela2" } as DestinoPainel }
          : proximaAgenda
            ? { texto: `Próximo confirmado às ${new Date(proximaAgenda.scheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — ${proximaAgenda.name}`, destino: { tab: "tela2" } as DestinoPainel }
            : { texto: status === "closed" ? "Expediente encerrado — nada pendente" : "Tudo em dia — nenhum cliente aguardando", destino: { tab: "tela2" } as DestinoPainel };

  const metricas = [
    {
      icone: Users,
      rotulo: "Fila presencial",
      valor: String(presencialCount),
      detalhe: queue.length > 0 ? `${queue.length} na fila registrada` : "ninguém aguardando",
    },
    {
      icone: Inbox,
      rotulo: "Solicitações",
      valor: String(pendentes.length),
      detalhe: pendentes.length > 0 ? "aguardando sua decisão" : "nenhuma pendente",
    },
    {
      icone: CalendarClock,
      rotulo: "Agenda de hoje",
      valor: String(agendaHoje.length),
      detalhe: proximaAgenda
        ? `próximo às ${new Date(proximaAgenda.scheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
        : "sem próximo horário",
    },
    {
      icone: Sparkles,
      rotulo: "Seu espaço",
      valor: `${itens.length - pendenciasConfig.length}/${itens.length}`,
      detalhe:
        pendenciasConfig.length > 0
          ? `${pendenciasConfig.length} item(ns) a configurar`
          : "configuração completa",
    },
  ];

  return (
    <section
      aria-label="Central de comando Empresa Viva"
      className="relative mb-6 overflow-hidden rounded-[2rem] bg-gradient-to-b from-zinc-900 via-zinc-950 to-black text-white shadow-2xl ring-1 ring-white/10"
    >
      {/* Iluminação ambiente: profundidade sem competir com a operação */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_0%,rgba(255,255,255,.20),transparent_45%),radial-gradient(circle_at_0%_100%,rgba(255,255,255,.07),transparent_40%)]" />
      <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />

      <div className="relative">
        <Cena3D altura={300} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-zinc-950 to-transparent" aria-hidden />
        <p className="absolute left-5 top-4 text-[10px] font-black uppercase tracking-[.28em] text-cyan-200/90 drop-shadow">Sua empresa viva · ao vivo</p>
      </div>
      <div className="relative p-5 pb-4">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-bold uppercase tracking-[.22em] whitespace-nowrap text-zinc-400">
              CEO CHEFE · Empresa viva
            </p>
            <h2 className="mt-1.5 truncate text-[26px] font-black leading-tight">
              {profile.brandName || "Seu negócio"}
            </h2>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <span className={`h-2 w-2 shrink-0 rounded-full ${COR_STATUS[status]}`} aria-hidden />
              {ROTULO_STATUS[status]}
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">Expediente {expediente}</p>
          </div>

          {/* Protagonista: presença própria, fora de cartão */}
          <button
            type="button"
            onClick={onAbrirChat}
            aria-label="Falar com seu assistente"
            className="group relative -mr-1 -mt-1 shrink-0 outline-none transition active:scale-95"
          >
            <span
              className="pointer-events-none absolute inset-x-2 bottom-1 h-4 rounded-full bg-black/70 blur-md"
              aria-hidden
            />
            <img
              src={MASCOTES[mascote] ?? MASCOTES.lobinho}
              alt={`Assistente ${mascote}`}
              className="ceo-flutua relative h-36 w-28 object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,.55)] transition duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
            <span
              className={`absolute bottom-2 right-1 h-3 w-3 rounded-full ring-2 ring-zinc-950 ${COR_STATUS[status]}`}
              aria-hidden
            />
          </button>
        </div>
        {!mascoteEscolhido && (
          <p className="mt-1 text-right text-[10px] text-zinc-500">
            mascote padrão exibido — escolha o seu em Ferramentas
          </p>
        )}

        {/* Operação real, leitura rápida */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {metricas.map((m) => (
            <div
              key={m.rotulo}
              className="rounded-2xl bg-white/[0.05] px-3 py-2.5 ring-1 ring-white/[0.07] backdrop-blur"
            >
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                <m.icone className="h-3.5 w-3.5" aria-hidden /> {m.rotulo}
              </p>
              <p className="mt-1 text-xl font-black leading-none">{m.valor}</p>
              <p className="mt-1 text-[10px] leading-tight text-zinc-400">{m.detalhe}</p>
            </div>
          ))}
        </div>

        {/* Recepção contextual sobre dados reais */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setResumoAberto((v) => !v)}
            aria-expanded={resumoAberto}
            className="flex-1 whitespace-nowrap rounded-full bg-white px-3 py-2.5 text-[12px] font-bold text-zinc-950 transition active:scale-[.98]"
          >
            Como está minha operação?
          </button>
          <button
            type="button"
            onClick={onAbrirChat}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-3 py-2.5 text-[12px] font-bold text-white ring-1 ring-white/15 transition active:scale-[.98]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> Assistente
          </button>
        </div>
        {resumoAberto && (
          <div className="mt-3 rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/[0.07]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Recepção · leitura dos dados atuais
            </p>
            <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-zinc-200">
              {resumoOperacao.map((linha) => (
                <li key={linha} className="flex gap-2">
                  <span
                    className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-zinc-500"
                    aria-hidden
                  />
                  {linha}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Equipe inteligente nos bastidores, um protagonista na frente */}
        <p className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
          {ESPECIALIDADES.map((e) => (
            <span key={e}>{e}</span>
          ))}
        </p>

        {onIr && (
          <nav
            aria-label="Atalhos da central"
            className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3"
          >
            {[
              { rotulo: "Vitrine", destino: { tab: "tela1" } as const },
              { rotulo: "Operação", destino: { tab: "tela2" } as const },
              { rotulo: "Acompanhar", destino: { tab: "tela3" } as const },
            ].map((a) => (
              <button
                key={a.rotulo}
                type="button"
                onClick={() => onIr(a.destino)}
                className="flex-1 rounded-full py-1.5 text-[12px] font-bold text-zinc-300 ring-1 ring-white/10 transition active:scale-[.98]"
              >
                {a.rotulo}
              </button>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}
