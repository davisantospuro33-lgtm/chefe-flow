import { useChefeStore } from "@/lib/chefe-store";
import { MASCOTES } from "@/lib/mascotes";
import { useSchedule } from "@/lib/use-schedule";
import { Users } from "lucide-react";

export const STATUS_CONFIG = {
  available: {
    label: "DISPONÍVEL AGORA",
    title: "Chefe livre! Chegue e corte.",
    sub: "Atendimento imediato no salão. Sem espera.",
    dot: "bg-emerald-500",
    text: "text-emerald-400",
    badge: "bg-gradient-to-r from-emerald-500/20 to-emerald-400/5 ring-1 ring-emerald-500/30",
  },
  busy: {
    label: "ATENDENDO AGORA",
    title: "Chefe ocupado no atendimento.",
    sub: "Atendendo cliente no momento. Acompanhe a fila virtual abaixo ou peça seu encaixe.",
    dot: "bg-foreground",
    text: "text-foreground",
    badge: "bg-foreground/10 ring-1 ring-foreground/30",
  },
  break: {
    label: "EM PAUSA RÁPIDA",
    title: "Chefe deu uma pausa rápida.",
    sub: "Volto em breve (10 a 20 min). Você já pode entrar na fila ou agendar seu horário.",
    dot: "bg-amber-400",
    text: "text-amber-300",
    badge: "bg-gradient-to-r from-amber-500/20 to-amber-400/5 ring-1 ring-amber-500/30",
  },
  closed: {
    label: "EXPEDIENTE ENCERRADO",
    title: "Atendimento encerrado por hoje.",
    sub: "Retornamos amanhã às 9h. Garanta o primeiro horário ou agende para amanhã.",
    dot: "bg-rose-500",
    text: "text-rose-400",
    badge: "bg-gradient-to-r from-rose-500/20 to-rose-400/5 ring-1 ring-rose-500/30",
  },
} as const;

export function StatusCard() {
  const status = useChefeStore((s) => s.status);
  const pessoas = useChefeStore((s) => s.pessoasNoSalao);
  const mascote = useChefeStore((s) => s.profile.mascote) || "lobinho";
  const current = STATUS_CONFIG[status] ?? STATUS_CONFIG.available;
  const {
    waitMinutes: eta,
    queue,
    pendentes,
    presencial,
    inProgress,
    nextFree,
  } = useSchedule();

  return (
    <section className="py-2">
      <div>
        {/* Left column: status content */}
        <div className="flex-1 min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Status em tempo real
          </p>
          <div className="relative mb-2 flex items-end">
            <img src={MASCOTES[mascote] ?? MASCOTES.lobinho} alt="" className={`h-60 w-auto drop-shadow-[0_18px_24px_rgba(0,0,0,.55)] ${status === "available" ? "animate-bounce" : status === "closed" ? "opacity-70 grayscale-[.3]" : "animate-pulse"}`} />
            <div className="relative mb-36 -ml-3 rounded-[26px] bg-white px-4 py-2.5 text-[15px] font-black text-black shadow-xl animate-pulse">
              {status === "available" ? "Disponível agora! 👋" : status === "busy" ? "Atendendo agora ✂️" : status === "break" ? "Pausa rápida ☕" : "Encerrado 😴"}
              <span className="absolute -bottom-3 left-7 h-4 w-4 rounded-full bg-white" />
              <span className="absolute -bottom-6 left-3 h-2.5 w-2.5 rounded-full bg-white" />
            </div>
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 ${current.badge}`}>
            <span className="relative flex h-2 w-2">
              <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${current.dot}`} />
              <span className={`relative inline-flex h-2 w-2 rounded-full ${current.dot}`} />
            </span>
            <span className={`text-[10px] font-black uppercase tracking-widest ${current.text}`}>
              {current.label}
            </span>
          </span>

          <h2 className="mt-3 text-2xl font-black leading-tight tracking-tight text-foreground">
            {current.title}
          </h2>
          <p className="mt-2 text-sm font-semibold leading-snug text-muted-foreground">
            {current.sub}
          </p>

          {(queue.length > 0 || presencial > 0 || pendentes.length > 0 || inProgress) && (
            <p className="mt-2 rounded-xl bg-foreground/5 px-3 py-2 text-[11px] font-bold text-foreground/80">
              Encaixe virtual: {queue.length} • Fila presencial: {presencial}
              {pendentes.length > 0 ? ` • Aguardando liberação: ${pendentes.length}` : ""} • Espera: ~{eta} min
              {nextFree
                ? ` • Próximo livre: ${new Date(nextFree).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-end justify-between border-t border-border/60 pt-5">
          <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            Fila presencial
          </p>
          <div className="flex items-center justify-end gap-1 mb-1">
            <Users className="h-4 w-4 text-foreground/70" />
            <p className="text-xs font-bold uppercase tracking-wider text-foreground">
              No Salão Agora
            </p>
          </div>
          <p className="text-5xl font-black leading-none tabular-nums text-foreground">
            {pessoas}
          </p>
          <p className="text-xs text-muted-foreground">
            {presencial + queue.length === 0
              ? "Tranquilo"
              : presencial + queue.length <= 2
                ? "Movimento normal"
                : "Movimentado"}
          </p>
          </div>
        </div>
      </div>
    </section>
  );
}
