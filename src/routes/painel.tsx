import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Play, Scissors, Plus, Minus, Clock, RotateCcw, Users, Inbox, Check, X, MessageCircle, User, ImagePlus, Trash2, Upload, Cpu, Film, Radar, Sparkles, Home, UserCog, MapPin, Hand, Layers, LayoutGrid, Link2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useChefeStore, type ChefeStatus } from "@/lib/chefe-store";
import { orientacaoServico } from "@/lib/servicos-validacao";
import { MASCOTES } from "@/lib/mascotes";
import { CentralOperacao } from "@/components/chefe/CentralOperacao";
import { RelogioOperacional } from "@/components/chefe/RelogioOperacional";
import { AgentesEspecializados } from "@/components/chefe/AgentesEspecializados";
import { RecepcaoProfissional } from "@/components/chefe/RecepcaoProfissional";
import { CentralEmpresaViva } from "@/components/chefe/CentralEmpresaViva";
import { GestaoPrecision } from "@/components/chefe/GestaoPrecision";
import { CaixaEntrada } from "@/components/chefe/CaixaEntrada";
import { CEOChefeChat } from "@/components/chefe/CEOChefeChat";
import { Component, type ReactNode } from "react";
class BlocoSeguro extends Component<{ nome: string; children: ReactNode }, { erro: string }> {
  state = { erro: "" };
  static getDerivedStateFromError(e: Error) { return { erro: e.message }; }
  render() { return this.state.erro ? <p className="rounded-2xl border border-border p-3 text-sm">Bloco {this.props.nome} indisponível: {this.state.erro}</p> : this.props.children; }
}
import { GradientAvatar } from "@/components/chefe/GradientAvatar";
import { ShareButton } from "@/components/chefe/ShareButton";
import { PinLock } from "@/components/chefe/PinLock";
import { ContasVinculadas } from "@/components/chefe/ContasVinculadas";
import { ConfigAI } from "@/components/chefe/ConfigAI";
import { AdminMap } from "@/components/chefe/AdminMap";
import { SortableQueue } from "@/components/chefe/SortableQueue";
import { AgendaAdmin } from "@/components/chefe/AgendaAdmin";
import { EmergencyBanner } from "@/components/chefe/EmergencyBanner";
import { StoriesManager } from "@/components/chefe/StoriesManager";
import { ThemeToggle } from "@/components/chefe/ThemeToggle";
import { toast } from "sonner";

export const Route = createFileRoute("/painel")({
  head: () => ({
    meta: [
      { title: "Painel do CHEFE — Controle Manual" },
      { name: "description", content: "Painel privado de controle do atendimento em tempo real." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PainelGate,
});

function PainelGate() {
  return (
    <PinLock>
      <Painel />
    </PinLock>
  );
}

const statuses: ChefeStatus[] = ["available", "busy", "break", "closed"];
type Tab = "tela1" | "tela2" | "tela3";
type Tela1Tab = "maozinha" | "servicos" | "grade" | "elo";

const statusMeta: Record<ChefeStatus, { label: string; emoji: string }> = {
  available: { label: "Disponível", emoji: "🟢" },
  busy: { label: "Atendendo", emoji: "⚫" },
  break: { label: "Pausa", emoji: "🟡" },
  closed: { label: "Encerrado", emoji: "🔴" },
};

function Painel() {
  const [tab, setTab] = useState<Tab>("tela1");
  const [tela1Tab, setTela1Tab] = useState<Tela1Tab>("maozinha");
  const [socialAberto, setSocialAberto] = useState<null | "stories" | "destaques">(null);
  const [chatAberto, setChatAberto] = useState(false);
  const [area, setArea] = useState<"operacao" | "conversas" | "gestao">("operacao");
  const highlights = useChefeStore((s) => s.highlights);
  const status = useChefeStore((s) => s.status);
  const setStatus = useChefeStore((s) => s.setStatus);
  const queue = useChefeStore((s) => s.queue);
  const stage = useChefeStore((s) => s.stage);
  const startCut = useChefeStore((s) => s.startCut);
  const completeAndNext = useChefeStore((s) => s.completeAndNext);
  const addTenMinutes = useChefeStore((s) => s.addTenMinutes);
  const resetDemo = useChefeStore((s) => s.resetDemo);
  const extra = useChefeStore((s) => s.extraMinutes);
  const pendentes = useChefeStore((s) => s.pendentes);
  const aceitarPendente = useChefeStore((s) => s.aceitarPendente);
  const recusarPendente = useChefeStore((s) => s.recusarPendente);
  const pessoasNoSalao = useChefeStore((s) => s.pessoasNoSalao);
  const setPessoasNoSalao = useChefeStore((s) => s.setPessoasNoSalao);
  const profile = useChefeStore((s) => s.profile);
  const instrucoesDoChefe = useChefeStore((s) => s.instrucoesDoChefe);

  const current = queue[0];

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-6">
      <header className="mb-6 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>
        <div className="flex items-center gap-2">
        <button
          onClick={() => {
            resetDemo();
            toast("Demo resetada");
          }}
          className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-[11px] font-semibold text-muted-foreground"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
        </div>
      </header>

      {/* ORDEM 92: a central Empresa Viva abre o painel — primeira coisa que o
          profissional vê, antes da identidade e das ferramentas. */}
      <CentralEmpresaViva
        onAbrirChat={() => setChatAberto(true)}
        onIr={(destino) => {
          setTab(destino.tab);
          if (destino.tela1Tab) setTela1Tab(destino.tela1Tab);
          requestAnimationFrame(() =>
            document.getElementById("painel-conteudo")?.scrollIntoView({ behavior: "smooth" }),
          );
        }}
      />

      {/* ORDEM 136: operação, conversas e gestão não disputam a mesma tela */}
      <nav aria-label="Áreas do painel" className="mx-auto mb-2 flex w-full max-w-md gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-white/10">
        {([["operacao","Operação"],["conversas","Conversas"],["gestao","Gestão"]] as const).map(([id,rotulo]) => (
          <button key={id} type="button" onClick={() => setArea(id)}
            className={`flex-1 rounded-full py-2.5 text-sm font-black transition ${area === id ? "bg-blue-600 text-white" : "text-zinc-400"}`}>
            {rotulo}
          </button>
        ))}
      </nav>
      {area === "conversas" && <CaixaEntrada />}
      {area === "gestao" && <GestaoPrecision />}

      <div className="mb-4 flex items-center gap-2">
        <h2 className="max-w-[9rem] truncate text-xl font-black tracking-wider uppercase">{profile.brandName || "CHEFE"}</h2>
        <img src={profile.brandLogoUrl ?? "/icon-192.png"} alt="Logo da marca" className="mx-auto h-9 w-9 rounded-full object-cover" />
        <ThemeToggle />
        <ShareButton />
      </div>
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={() => setSocialAberto(socialAberto === "stories" ? null : "stories")} className="relative shrink-0" aria-label="Postar story">
          <GradientAvatar size={64} animated={false} src={profile.avatarUrl} />
          <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-foreground text-sm font-black text-background ring-2 ring-background">+</span>
        </button>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Painel privado
          </p>
          <h1 className="truncate text-2xl font-black leading-tight">{profile.username || "Comando CHEFE"}</h1>
          <p className="truncate text-xs text-muted-foreground">{profile.headline}</p>
          <p className="truncate text-xs">{profile.bio}</p>
        </div>
      </div>
      <div className="mb-6 flex gap-4 overflow-x-auto pb-1">
        <button type="button" onClick={() => setSocialAberto(socialAberto === "destaques" ? null : "destaques")} className="flex shrink-0 flex-col items-center gap-1">
          <span className="grid h-16 w-16 place-items-center rounded-full border border-border text-2xl">+</span>
          <span className="text-[11px] text-muted-foreground">Novo</span>
        </button>
        {highlights.map((h) => (
          <button key={h.id} type="button" onClick={() => setSocialAberto("destaques")} className="flex shrink-0 flex-col items-center gap-1">
            <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-full border border-border bg-muted/20 text-lg font-black">
              {h.coverImage ? <img src={h.coverImage} alt={h.title} className="h-full w-full object-cover" /> : h.title.slice(0, 1)}
            </span>
            <span className="max-w-16 truncate text-[11px] text-muted-foreground">{h.title}</span>
          </button>
        ))}
      </div>
      {socialAberto && (
        <div className="mb-6">
          <StoriesManager />
        </div>
      )}

      {area === "gestao" && (<RecepcaoProfissional
        onIr={(destino) => {
          setTab(destino.tab);
          if (destino.tela1Tab) setTela1Tab(destino.tela1Tab);
        }}
      />)}

      {/* ORDEM 92: assistente protagonista no painel, mesmo chat contextual da vitrine */}
      <button
        type="button"
        onClick={() => setChatAberto(true)}
        aria-label="Falar com seu assistente"
        className="fixed bottom-20 right-4 z-50 h-14 w-12 transition active:scale-95"
      >
        <img src={MASCOTES[profile.mascote || "lobinho"] ?? MASCOTES.lobinho} alt="" className="h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,.45)]" />
      </button>
      <CEOChefeChat open={chatAberto} onClose={() => setChatAberto(false)} contexto="painel" />

      {/* Tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto grid w-full max-w-md grid-cols-3 border-t border-border bg-background/90 backdrop-blur">
        {(
          [
            { id: "tela1", label: "Tela 1 · Vitrine", icon: Home },
            { id: "tela2", label: "Tela 2 · Ferramentas", icon: UserCog },
            { id: "tela3", label: "Tela 3 · Acompanhar", icon: MapPin },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-label={t.label}
              className={`flex items-center justify-center py-3.5 transition ${
                active ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-6 w-6" strokeWidth={active ? 2.2 : 1.8} />
            </button>
          );
        })}
      </nav>
      <div id="painel-conteudo" className="scroll-mt-4" />
      {tab === "tela1" && (
        <nav className="mb-4 flex border-b border-border">
          {(
            [
              { id: "maozinha", icon: Hand },
              { id: "servicos", icon: Layers },
              { id: "grade", icon: LayoutGrid },
              { id: "elo", icon: Link2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tela1Tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTela1Tab(t.id)}
                className={`flex flex-1 items-center justify-center border-b-2 py-2 transition ${
                  active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.8} />
              </button>
            );
          })}
        </nav>
      )}

      {tab === "tela1" && tela1Tab === "maozinha" && <EditorPerfil secao="identidade" />}
      {tab === "tela1" && tela1Tab === "servicos" && <EditorPerfil secao="servicos" />}
      {tab === "tela1" && tela1Tab === "grade" && <EditorPortfolio />}
      {tab === "tela1" && tela1Tab === "elo" && <ContasVinculadas editavel />}
      {tab === "tela2" && (<div className="space-y-4"><p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Operação · controle</p><BlocoSeguro nome="central"><CentralOperacao /></BlocoSeguro><BlocoSeguro nome="relogio"><RelogioOperacional /></BlocoSeguro><p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Agentes · recomendação</p><BlocoSeguro nome="agentes"><AgentesEspecializados /></BlocoSeguro><p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Ferramentas · configuração</p><BlocoSeguro nome="mascote"><MascotePicker /></BlocoSeguro><BlocoSeguro nome="ambiente"><EditorPerfil secao="ambiente" /></BlocoSeguro><BlocoSeguro nome="configai"><ConfigAI /></BlocoSeguro></div>)}
      {tab === "tela3" && (<div className="space-y-4"><EditorPerfil secao="contato" />
        <section className="space-y-3">
          <div className="rounded-2xl glass-strong p-4">
            <p className="text-[11px] font-black uppercase tracking-widest text-sky-300">
              Radar de Clientes · Tempo Real
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Mapa dark centralizado no salão. Clientes com GPS ativo aparecem se movendo ao vivo, com distância e ETA.
            </p>
          </div>
          <AdminMap />
        </section>
      </div>)}
      {tab !== "tela2" ? null : (
        <>
      {/* Alertas de emergência (IA → CHEFE) + respostas rápidas de clientes */}
      <EmergencyBanner />

      {/* Share link block */}
      <section className="mb-4">
        <ShareButton variant="block" />
      </section>

      {/* Banner direcionando para o Chat Privado (aba IA) */}
      <button
        onClick={() => setTab("tela2")}
        className="mb-4 flex w-full items-center gap-3 rounded-3xl p-[1.5px] text-left"
        style={{ background: "var(--gradient-ig)" }}
      >
        <div className="flex w-full items-center gap-3 rounded-[calc(1.5rem-1.5px)] glass-strong p-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-ig">
            <Cpu className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-sky-300">
              Canal privado de comando · CHEFE
            </p>
            <p className="mt-0.5 text-sm font-bold leading-tight">
              Digite ordens no <span className="text-gradient-ig">Chat Privado</span> → aba IA
            </p>
            {instrucoesDoChefe && (
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                Última ordem ao vivo: “{instrucoesDoChefe}”
              </p>
            )}
          </div>
          <span className="text-lg">→</span>
        </div>
      </button>

      {/* Solicitações pendentes da IA */}
      <section className="mb-4 glass rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4" style={{ color: "#38bdf8" }} />
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Solicitações da IA
            </p>
          </div>
          <span className="rounded-full bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-black tabular-nums text-sky-300 ring-1 ring-sky-400/30">
            {pendentes.length}
          </span>
        </div>

        {pendentes.length === 0 ? (
          <p className="rounded-2xl bg-white/[0.03] px-4 py-6 text-center text-xs text-muted-foreground">
            Nenhuma solicitação pendente.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {pendentes.map((p) => (
              <li
                key={p.id}
                className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/5"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">👤 {p.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      📱 {p.phone} · 👥 {p.qtd} corte{p.qtd > 1 ? "s" : ""}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      📍 {p.referencia}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {p.perfil}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={async () => {
                      const senha = (queue.at(-1)?.position ?? 0) + 1;
                      const ok = await aceitarPendente(p.id);
                      if (ok) toast.success(`${p.name} na fila · senha nº ${senha}`);
                      else toast.error("Não foi possível aceitar agora — solicitação mantida.");
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500/15 px-2 py-2 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30"
                  >
                    <Check className="h-3.5 w-3.5" /> Aceitar
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      const msg = encodeURIComponent(
                        `Fala ${p.name.split(" ")[0]}! Aqui é o CHEFE. Precisamos remarcar seu corte, tudo bem?`,
                      );
                      window.open(
                        `https://api.whatsapp.com/send?phone=${p.phone.replace(/\D/g, "")}&text=${msg}`,
                        "_blank",
                        "noopener,noreferrer",
                      );
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-cyan-500/15 px-2 py-2 text-[11px] font-bold text-cyan-300 ring-1 ring-cyan-400/30"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Remarcar
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={async () => {
                      const ok = await recusarPendente(p.id);
                      if (ok) toast(`${p.name} recusado`);
                      else toast.error("Não foi possível recusar agora.");
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/15 px-2 py-2 text-[11px] font-bold text-rose-300 ring-1 ring-rose-400/30"
                  >
                    <X className="h-3.5 w-3.5" /> Recusar
                  </motion.button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Status selector */}
      <section className="glass rounded-3xl p-4">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Alterar Status
        </p>
        <div className="grid grid-cols-2 gap-2">
          {statuses.map((s) => {
            const meta = statusMeta[s];
            const active = status === s;
            return (
              <motion.button
                key={s}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setStatus(s);
                  toast(`Status: ${meta.label}`);
                }}
                className={`relative flex items-center gap-2 rounded-2xl px-4 py-4 text-left transition ${
                  active
                    ? "bg-foreground/10 ring-2 ring-foreground shadow-[0_0_18px_rgba(255,255,255,0.25)]"
                    : "bg-white/[0.02] ring-1 ring-border opacity-70"
                }`}
              >
                <span className="text-2xl">{meta.emoji}</span>
                <span className="text-sm font-bold">{meta.label}</span>
                {active && (
                  <span className="absolute right-3 top-3 h-2 w-2 animate-pulse rounded-full bg-foreground" />
                )}
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Current client */}
      <section className="mt-4 relative overflow-hidden rounded-3xl p-[1.5px]">
        <div className="absolute inset-0 bg-gradient-ig" />
        <div className="relative rounded-[calc(1.5rem-1.5px)] glass-strong p-5">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gradient-ig">
            Cliente atual
          </p>
          <h2 className="text-2xl font-black">{current?.name ?? "Nenhum cliente"}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {queue.length > 0
              ? `${queue.length} na fila · estágio ${stage + 1}/4`
              : "Adicione um novo cliente abaixo."}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <BigActionButton
              icon={Play}
              label="Iniciar Corte"
              disabled={!current || stage >= 2}
              onClick={() => {
                startCut();
                toast("Corte iniciado ✂️");
              }}
              variant="neon"
            />
            <BigActionButton
              icon={Scissors}
              label="Concluir / Próximo"
              disabled={!current}
              onClick={() => {
                completeAndNext();
                toast("Cliente concluído. Próximo na cadeira!");
              }}
              variant="ig"
            />
          </div>
        </div>
      </section>

      {/* Pessoas no Salão — ajuste rápido */}
      <section className="mt-4 glass rounded-3xl p-5">
        <div className="mb-1 flex items-center gap-2">
          <Users className="h-4 w-4 text-cyan-300" />
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            📍 Pessoas no Salão Agora (sofá)
          </p>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Informativo público de movimento — separado da fila virtual e da rua.
        </p>
        <div className="flex items-center justify-center gap-6">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setPessoasNoSalao(pessoasNoSalao - 1);
              toast("Salão: -1");
            }}
            disabled={pessoasNoSalao === 0}
            className="grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.05] ring-1 ring-border text-white disabled:opacity-30"
          >
            <Minus className="h-6 w-6" />
          </motion.button>
          <div className="min-w-[80px] text-center">
            <div className="text-5xl font-black tabular-nums leading-none text-cyan-300">
              {pessoasNoSalao}
            </div>
            <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              no sofá
            </div>
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setPessoasNoSalao(pessoasNoSalao + 1);
              toast("Salão: +1");
            }}
            className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 to-rose-500 text-white shadow-lg"
          >
            <Plus className="h-6 w-6" />
          </motion.button>
        </div>
      </section>

      {/* Add 10 min */}
      <section className="mt-4">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            addTenMinutes();
            toast("+10 min adicionados. Fila notificada.");
          }}
          className="flex w-full items-center justify-between rounded-3xl glass p-5 text-left"
        >
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-ig">
              <Clock className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-base font-black">+10 Minutos</p>
              <p className="text-xs text-muted-foreground">Recalcula e notifica toda a fila</p>
            </div>
          </div>
          <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-bold tabular-nums text-neon">
            +{extra} min
          </span>
        </motion.button>
      </section>

      {/* Queue mini */}
      <section className="mt-4 glass rounded-3xl p-5">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Fila atual · arraste para reordenar
        </p>
        <SortableQueue />
      </section>

      {/* Agenda (horários marcados) */}
      <div className="mt-4">
        <AgendaAdmin />
      </div>
        </>
      )}

      <footer className="mt-10 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        <Plus className="mx-auto mb-2 h-4 w-4 opacity-40" />
        Painel restrito · CHEFE
      </footer>
    </main>
  );
}

function EditorPerfil({ secao }: { secao: "identidade" | "servicos" | "ambiente" | "contato" }) {
  const servicos = useChefeStore((s) => s.servicos);
  const addServico = useChefeStore((s) => s.addServico);
  const updateServico = useChefeStore((s) => s.updateServico);
  const removeServico = useChefeStore((s) => s.removeServico);
  const profile = useChefeStore((s) => s.profile);
  const updateProfile = useChefeStore((s) => s.updateProfile);

  const [form, setForm] = useState(profile);
  const [servicoAberto, setServicoAberto] = useState<string | null>(null);
  useEffect(() => setForm(profile), [profile]);
  const avatarInput = useRef<HTMLInputElement>(null);
  const workspaceInput = useRef<HTMLInputElement>(null);

  const onSaveProfile = async () => {
    localStorage.setItem("chefe-brand-name", form.brandName || "CHEFE");
    if (form.brandLogoUrl && !form.brandLogoUrl.startsWith("blob:")) localStorage.setItem("chefe-brand-logo", form.brandLogoUrl);
    const ok = await updateProfile({ ...form, servicosLista: servicos });
    // ORDEM 76: sucesso só com persistência confirmada pelo retorno.
    if (ok) toast.success("Perfil atualizado");
    else toast.error("Não consegui salvar no banco. Nada foi confirmado — tenta de novo.");
  };

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const path = `avatar/${crypto.randomUUID()}.${file.name.split(".").pop() || "jpg"}`;
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.storage
        .from("chefe-media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data: signed } = await supabase.storage
        .from("chefe-media")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
      await updateProfile({ avatarUrl: signed?.signedUrl ?? null });
      toast.success("Foto atualizada");
    } catch (err) {
      toast.error("Erro ao enviar foto");
      console.error(err);
    }
    e.target.value = "";
  };

  const onWorkspaceChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const path = `bancada/${crypto.randomUUID()}.${file.name.split(".").pop() || "jpg"}`;
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.storage
        .from("chefe-media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data: signed } = await supabase.storage
        .from("chefe-media")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
      await updateProfile({ workspacePhotoUrl: signed?.signedUrl ?? null });
      toast.success("Foto da bancada atualizada");
    } catch (err) {
      toast.error("Erro ao enviar foto da bancada");
      console.error(err);
    }
    e.target.value = "";
  };

  return (
    <div className="space-y-4">
      {secao === "identidade" && (
      <section className="rounded-3xl border border-border bg-background p-4">
        <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Identidade da marca · o site do profissional</p>
        <div className="mb-4 flex items-center gap-4">
          <GradientAvatar size={72} animated={false} src={form.brandLogoUrl} />
          <div>
            <p className="text-sm font-black">Logo da marca</p>
            <p className="mb-2 text-xs text-muted-foreground">É o que aparece no site e no app instalado.</p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-ig px-3 py-1.5 text-[11px] font-bold text-background">
              <Upload className="h-3 w-3" /> Logo da marca
              <input type="file" accept="image/*" className="hidden" onChange={async (e)=>{const f=e.target.files?.[0]; if(!f) return; try{const path=`brand/${crypto.randomUUID()}.${f.name.split(".").pop()||"png"}`; const {supabase}=await import("@/integrations/supabase/client"); const {error}=await supabase.storage.from("chefe-media").upload(path,f,{contentType:f.type,upsert:false}); if(error) throw error; const {data:signed}=await supabase.storage.from("chefe-media").createSignedUrl(path,60*60*24*365*5); const url=signed?.signedUrl??null; if(url){localStorage.setItem("chefe-brand-logo",url); setForm({...form,brandLogoUrl:url}); await updateProfile({brandLogoUrl:url}); toast.success("Logo da marca atualizada");}}catch(err){toast.error("Erro ao enviar logo"); console.error(err);} e.target.value="";}} />
            </label>
          </div>
        </div>
        <Field label="Nome da marca">
          <input value={form.brandName} onChange={(e)=>setForm({...form, brandName:e.target.value})} className={inputCls} />
        </Field>
        <p className="mb-4 mt-7 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Perfil do profissional</p>
        <div className="mb-4 flex items-center gap-4">
          <GradientAvatar size={72} animated={false} src={profile.avatarUrl} />
          <div>
            <input
              ref={avatarInput}
              type="file"
              accept="image/*"
              onChange={onAvatarChange}
              className="hidden"
            />
            <button
              onClick={() => avatarInput.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-ig px-3 py-1.5 text-[11px] font-bold text-background"
            >
              <Upload className="h-3 w-3" /> Foto de perfil
            </button>
          </div>
        </div>
        <div className="mb-5 rounded-3xl bg-background p-4 ring-1 ring-border">
          <p className="mb-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Prévia na vitrine</p>
          <div className="flex items-center gap-3">
            <GradientAvatar size={56} animated={false} src={form.brandLogoUrl ?? profile.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-base font-black">{form.brandName}</p>
              <p className="truncate text-xs text-muted-foreground">{form.headline}</p>
              <p className="truncate text-xs">{form.bio}</p>
            </div>
          </div>
        </div>
        <Field label="Nome de perfil">
          <input
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Profissão / apresentação">
          <input
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Bio">
          <textarea
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            rows={2}
            className={inputCls}
          />
        </Field>
        <Field label="Apresentação · legenda / descrição">
          <textarea value={form.apresentacao ?? ""} onChange={(e)=>{localStorage.setItem("chefe-apresentacao",e.target.value); setForm({...form, apresentacao: e.target.value});}} rows={2} className={inputCls} />
        </Field>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onSaveProfile}
          className="mt-3 w-full rounded-2xl bg-gradient-ig px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background shadow-lg"
        >
          Salvar perfil e marca
        </motion.button>
        <div className="mt-4 rounded-2xl border border-border bg-transparent p-4 opacity-70">
          <p className="text-sm font-bold">👋 Bem-vindo ao {form.brandName || "CHEFE"}.</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Criamos este espaço para deixar nosso atendimento mais <strong className="text-foreground">organizado, transparente e inteligente</strong>. Aqui você acompanha tudo em tempo real, sem precisar perguntar nada pelo WhatsApp.</p>
          <div className="mt-3 flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3.5">
            <div className="mt-0.5 rounded-lg bg-muted p-2 text-foreground"><Sparkles size={16} /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider">O {form.brandName || "CHEFE"} pensa por você</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">O sistema avisa a hora exata de sair de casa, calcula a fila e atualiza seu celular automaticamente com total visão de status.</p>
            </div>
          </div>
        </div>
      </section>

      )}
      {secao === "servicos" && (
      <section className="rounded-3xl border border-border bg-background p-4">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Serviços do profissional</p>
        <div className="mb-4 rounded-3xl bg-background p-4 ring-1 ring-border">
          <p className="mb-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Prévia na vitrine</p>
          {servicos.length === 0 && <p className="py-1 text-sm text-muted-foreground">Nenhum serviço cadastrado ainda. Adicione o primeiro abaixo — só o que você salvar aparece na vitrine.</p>}
          {servicos.map((sv)=>(
            <div key={sv.id} className="flex items-center justify-between py-1">
              <div><p className="text-sm font-black">{sv.nome}</p><p className="text-[11px] text-muted-foreground">{sv.tempoMin} min de atendimento</p></div>
              <p className="text-base font-black">R$ {sv.preco}</p>
            </div>
          ))}
          <p className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">{["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].filter((_,i)=>(form.serviceDays??[]).includes(i)).join(" · ")} · {form.serviceOpenHour}h às {form.serviceCloseHour}h</p>
        </div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Meus serviços · toque para editar</p>
        <div className="mb-4 divide-y divide-border rounded-3xl bg-background px-4 ring-1 ring-border">
          {servicos.map((sv) => (
            <div key={sv.id}>
              <button type="button" onClick={() => setServicoAberto(servicoAberto === sv.id ? null : sv.id)} className="flex w-full items-center justify-between py-3 text-left">
                <span><span className="block text-sm font-black">{sv.nome || "Novo serviço"}</span><span className="block text-[11px] text-muted-foreground">{sv.tempoMin} min · R$ {sv.preco || "0,00"}</span>{orientacaoServico(sv) && <span className="mt-0.5 block text-[11px] font-semibold text-cyan-300/90">{orientacaoServico(sv)}</span>}</span>
                <span className="text-muted-foreground">{servicoAberto === sv.id ? "⌄" : "›"}</span>
              </button>
              {servicoAberto === sv.id && (
                <div className="pb-4">
                  <Field label="Nome do serviço">
                    <input value={sv.nome} onChange={(e) => updateServico(sv.id, { nome: e.target.value })} className={inputCls} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Preço (R$)">
                      <input value={sv.preco} onChange={(e) => updateServico(sv.id, { preco: e.target.value })} className={inputCls} />
                    </Field>
                    <Field label="Tempo (min)">
                      <input type="number" min={1} value={sv.tempoMin} onChange={(e) => updateServico(sv.id, { tempoMin: Number(e.target.value) || 0 })} className={inputCls} />
                    </Field>
                  </div>
                  <button type="button" onClick={() => removeServico(sv.id)} className="mt-1 text-[11px] font-bold text-red-400">Remover serviço</button>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mb-4">
          <button
            type="button"
            onClick={() => addServico({ nome: "", preco: "", tempoMin: 30 })}
            className="w-full rounded-2xl border border-dashed border-border px-4 py-3 text-sm font-black"
          >
            {servicos.length === 0 ? "+ Adicionar meu primeiro serviço" : "+ Adicionar outro serviço"}
          </button>
        </div>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSaveProfile} className="w-full rounded-2xl bg-gradient-ig px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background shadow-lg">Salvar serviços</motion.button>
        <p className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Horário de expediente</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Abre (h)">
            <input
              type="number"
              min={0}
              max={23}
              value={form.serviceOpenHour}
              onChange={(e) =>
                setForm({ ...form, serviceOpenHour: Number(e.target.value) })
              }
              className={inputCls}
            />
          </Field>
          <Field label="Fecha (h)">
            <input
              type="number"
              min={1}
              max={24}
              value={form.serviceCloseHour}
              onChange={(e) =>
                setForm({ ...form, serviceCloseHour: Number(e.target.value) })
              }
              className={inputCls}
            />
          </Field>
        </div>
        <div className="mt-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Dias da semana
          </p>
          <div className="flex gap-1.5">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((label, idx) => {
              const on = (form.serviceDays ?? []).includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const cur = new Set(form.serviceDays ?? []);
                    if (cur.has(idx)) cur.delete(idx);
                    else cur.add(idx);
                    setForm({
                      ...form,
                      serviceDays: [...cur].sort((a, b) => a - b),
                    });
                  }}
                  className={`flex-1 rounded-full px-1 py-2 text-[10px] font-black uppercase tracking-wide ring-1 transition ${
                    on
                      ? "bg-foreground text-background ring-foreground"
                      : "bg-transparent text-muted-foreground ring-border"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSaveProfile} className="mt-3 w-full rounded-2xl bg-gradient-ig px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background shadow-lg">Salvar expediente</motion.button>
      </section>
      )}
      {secao === "ambiente" && (
      <section className="rounded-3xl border border-border bg-background p-4">
        <Field label="Foto do ambiente de trabalho">
          <div className="flex items-center gap-3">
            <div className="h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/20">
              {profile.workspacePhotoUrl && (
                <img
                  src={profile.workspacePhotoUrl}
                  alt="Prévia da bancada"
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <input
              ref={workspaceInput}
              type="file"
              accept="image/*"
              onChange={onWorkspaceChange}
              className="hidden"
            />
            <button
              onClick={() => workspaceInput.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-ig px-3 py-1.5 text-[11px] font-bold text-background"
            >
              <Upload className="h-3 w-3" /> Enviar foto
            </button>
          </div>
        </Field>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSaveProfile} className="mt-3 w-full rounded-2xl bg-gradient-ig px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background shadow-lg">Salvar</motion.button>
      </section>
      )}
      {secao === "contato" && (
      <section className="rounded-3xl border border-border bg-background p-4">
        <p className="mb-4 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
          Contato & localização
        </p>
        <Field label="Número de Telefone Oficial">
          <input
            placeholder="+55 11 99999-9999"
            value={form.phoneOfficial ?? ""}
            onChange={(e) => setForm({ ...form, phoneOfficial: e.target.value || null })}
            className={inputCls}
          />
        </Field>
        <button
          type="button"
          onClick={() => {
            if (!navigator.geolocation) return toast.error("Geolocalização indisponível");
            navigator.geolocation.getCurrentPosition(
              async (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                setForm((f) => ({ ...f, latitude: lat, longitude: lng }));
                await updateProfile({ latitude: lat, longitude: lng });
                toast.success("📍 Localização capturada e salva");
              },
              () => toast.error("Não foi possível obter localização"),
              { enableHighAccuracy: true },
            );
          }}
          className="mt-1 w-full rounded-xl bg-sky-500/15 px-3 py-3 text-xs font-black uppercase tracking-widest text-sky-300 ring-1 ring-sky-400/40 hover:bg-sky-500/25"
        >
          📍 Usar minha localização atual
        </button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onSaveProfile}
          className="mt-3 w-full rounded-2xl bg-gradient-ig px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-background shadow-lg"
        >
          Salvar contato & localização
        </motion.button>
      </section>
      )}
    </div>
  );
}

function EditorPortfolio() {
  const portfolio = useChefeStore((s) => s.portfolio);
  const uploadPortfolio = useChefeStore((s) => s.uploadPortfolio);
  const deletePortfolio = useChefeStore((s) => s.deletePortfolio);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [aba, setAba] = useState<"posts" | "reels">("posts");
  const itens = portfolio.filter((p) => (aba === "reels" ? p.mediaType === "video" : p.mediaType !== "video"));

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      for (const f of files) await uploadPortfolio(f);
      toast.success(`${files.length} foto(s) enviada(s)`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao enviar fotos");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Portfólio do profissional</p>
      <input ref={input} type="file" accept={aba === "reels" ? "video/*" : "image/*"} multiple onChange={onFiles} className="hidden" />
      <nav className="mt-3 flex border-b border-border">
        <button type="button" aria-label="Posts" onClick={() => setAba("posts")} className={`flex flex-1 items-center justify-center border-b-2 py-2 transition ${aba === "posts" ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}><LayoutGrid className="h-[18px] w-[18px]" /></button>
        <button type="button" aria-label="Reels" onClick={() => setAba("reels")} className={`flex flex-1 items-center justify-center border-b-2 py-2 transition ${aba === "reels" ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}><Play className="h-[18px] w-[18px]" /></button>
      </nav>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid aspect-[0.78] place-items-center rounded-lg border border-dashed border-border disabled:opacity-50">
          <span className="text-center"><span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-foreground text-xl font-black text-background">+</span><span className="mt-1.5 block text-[10px] font-black">{busy ? "Enviando..." : aba === "reels" ? "Novo reel" : "Novo post"}</span></span>
        </button>
        {itens.map((p) => (
          <div key={p.id} className="group relative aspect-[0.78] overflow-hidden rounded-lg">
            {p.mediaType === "video" ? <video src={p.url} autoPlay loop muted playsInline className="h-full w-full object-cover" /> : <img src={p.url} alt="Portfolio" className="h-full w-full object-cover" loading="lazy" />}
            {p.mediaType === "video" && <span className="absolute right-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white"><Play className="inline h-3 w-3" /></span>}
            <button onClick={async () => { if (!confirm("Excluir esta mídia?")) return; await deletePortfolio(p.id, p.storagePath); toast("Mídia excluída"); }} className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-rose-500/90 py-1 text-[10px] font-bold text-white opacity-0 transition-opacity group-active:opacity-100"><Trash2 className="h-3 w-3" /> Excluir</button>
          </div>
        ))}
      </div>
    </section>
  );
}

const inputCls =
  "w-full rounded-lg bg-white/[0.05] px-3 py-2 text-[13px] font-normal text-foreground outline-none ring-1 ring-white/10 transition placeholder:text-muted-foreground/50 focus:bg-white/[0.08] focus:ring-2 focus:ring-neon/70";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function BigActionButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  variant,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant: "neon" | "ig";
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      disabled={disabled}
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center font-black disabled:opacity-40"
      style={{
        background:
          variant === "neon"
            ? "color-mix(in oklab, var(--neon) 20%, transparent)"
            : "var(--gradient-ig)",
        color: variant === "neon" ? "var(--neon)" : "#fff",
        boxShadow:
          variant === "neon"
            ? "0 0 24px rgba(74,222,128,0.25), inset 0 0 0 1px rgba(74,222,128,0.4)"
            : "0 8px 32px rgba(233,65,121,0.35)",
      }}
    >
      <Icon className="h-6 w-6" />
      <span className="text-sm leading-tight">{label}</span>
    </motion.button>
  );
}

function MascotePicker() {
  const mascote = useChefeStore((s) => s.profile.mascote) || "lobinho";
  const updateProfile = useChefeStore((s) => s.updateProfile);
  const nomes = ["lobinho", "ursinho", "cachorrinho", "coelhinha", "gatinha", "raposinha"];
  return (
    <section className="rounded-3xl border border-border bg-background p-4">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Seu mascotinho</p>
      <div className="grid grid-cols-3 gap-2.5">
        {nomes.map((n) => (
          <button key={n} type="button" onClick={() => void updateProfile({ mascote: n })} className={`overflow-hidden rounded-2xl ring-2 ${mascote === n ? "ring-foreground" : "ring-border opacity-80"}`}>
            <img src={MASCOTES[n]} alt={n} className="h-28 w-full object-contain" loading="lazy" />
            <span className="block py-1.5 text-[11px] font-bold capitalize">{n}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
