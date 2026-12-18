import React, { useState, type ReactNode } from 'react';
import {
  MessageCircle,
  Sparkles,
  BadgeCheck,
  Hand,
  Layers,
  Grid,
  Link2,
  DollarSign,
  Clock,
  Instagram,
} from "lucide-react";
import { ChefeHeader } from './ChefeHeader';
import { Highlights } from './Highlights';
import { ContasVinculadas } from "./ContasVinculadas";
import { Reviews } from "./Reviews";
import { useChefeStore } from '@/lib/chefe-store';
import { servicoCompleto } from '@/lib/servicos-validacao';

interface TelaPerfilFeedProps {
  headerActions?: ReactNode;
  /** Abre o assistente único da experiência, preservando conversa e contexto. */
  onOpenChat?: () => void;
  /** Carrossel de Posts & Reels renderizado logo abaixo do card institucional */
  mediaSlot?: ReactNode;
}

export const TelaPerfilFeed: React.FC<TelaPerfilFeedProps> = ({ mediaSlot, onOpenChat }) => {
  const [aba, setAba] = useState<"bemvindo" | "servicos" | "portfolio" | "vinculadas">("bemvindo");
  const profile = useChefeStore((s) => s.profile);
  // ORDEM 76: vitrine só mostra serviço completo salvo; rascunho incompleto
  // e valor padrão não aparecem como oferta real.
  const servicos = useChefeStore((s) => s.servicos).filter(servicoCompleto);
  const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
    .filter((_, i) => (profile.serviceDays ?? []).includes(i))
    .join(" · ");
  const horario = `${profile.serviceOpenHour}h-${profile.serviceCloseHour}h`;

  const openChat = () => onOpenChat?.();

  return (
    <div className="relative w-full font-sans text-foreground">
      {/* 1. HEADER GLOBAL */}
      <ChefeHeader onOpenChat={openChat} />

      {/* 2. HEADER PERFIL (IDENTIDADE E BIO) */}
      <section className="px-4 pt-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="h-20 w-20 rounded-full bg-foreground p-[2px]">
              <img
                src={profile.avatarUrl ?? ''}
                alt={`Foto de perfil de ${profile.username}`}
                className="h-full w-full rounded-full border-2 border-background object-cover"
              />
            </div>
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="text-lg font-bold">{profile.username}</h2>
            <BadgeCheck className="w-3.5 h-3.5 fill-[#0095F6] text-white stroke-[1.5] shrink-0" aria-label="Perfil Verificado" />
            </div>

          </div>
        </div>

        <div className="mt-3">
          <h3 className="text-xs font-bold">{profile.headline}</h3>
          <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{profile.bio}</p>
        </div>

        {/* CARROSSEL DE DESTAQUES (dinâmico · Painel) */}
        <div className="border-b border-border py-2">
          <Highlights />
        </div>
      </section>

      {/* 3. ABAS DA TELA 1 — mesmo modelo das abas de posts/reels */}
      <div className="mt-2 px-4">
        <div className="flex border-b border-border">
          {(
            [
              { id: "bemvindo", label: "Bem-vindo", Icon: Hand },
              { id: "servicos", label: "Serviços", Icon: Layers },
              { id: "portfolio", label: "Portfólio", Icon: Grid },
              { id: "vinculadas", label: "Contas vinculadas", Icon: Link2 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setAba(id)}
              aria-label={label}
              title={label}
              aria-current={aba === id}
              className={`flex flex-1 items-center justify-center border-b-2 py-2.5 transition-all ${
                aba === id
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground"
              }`}
            >
              <Icon size={22} />
            </button>
          ))}
        </div>
      </div>

      {aba === "bemvindo" && (
        <section className="mt-2 p-4">
          {(profile.apresentacao || (typeof localStorage !== "undefined" && localStorage.getItem("chefe-apresentacao"))) && (
            <p className="mb-3 whitespace-pre-line text-sm leading-relaxed">{profile.apresentacao || localStorage.getItem("chefe-apresentacao")}</p>
          )}
          <div className="glass-strong rounded-2xl border border-border p-5 shadow-xl">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xl">👋</span>
              <h3 className="text-lg font-bold">
                Bem-vindo ao <span className="text-foreground">CHEFE</span>.
              </h3>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
              Criamos este espaço para deixar nosso atendimento mais{" "}
              <strong className="text-foreground">organizado, transparente e inteligente</strong>. Aqui
              você acompanha tudo em tempo real, sem precisar perguntar nada pelo WhatsApp.
            </p>
            <div className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3.5">
              <div className="mt-0.5 rounded-lg bg-muted p-2 text-foreground">
                <Sparkles size={16} />
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  O CHEFE pensa por você
                </h4>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  O sistema avisa a hora exata de sair de casa, calcula a fila e atualiza seu celular
                  automaticamente com total visão de status.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {aba === "servicos" && (
        <section className="mt-2 space-y-3 p-4">
          <div className="glass-strong flex items-center justify-between rounded-2xl border border-border px-5 py-3 shadow-xl">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Clock size={14} className="text-amber-500" /> {dias}
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-500">
              {horario}
            </span>
          </div>
          {servicos.length === 0 && (
            <div className="glass-strong rounded-2xl border border-border p-5 text-sm text-muted-foreground shadow-xl">
              Serviços em cadastro. Assim que o profissional publicar no painel, eles aparecem aqui com preço e duração.
            </div>
          )}
          {servicos.map((sv) => (
            <div key={sv.id} className="glass-strong rounded-2xl border border-border p-5 shadow-xl">
              <h3 className="mb-3 text-lg font-extrabold">{sv.nome}</h3>
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <DollarSign size={16} className="text-emerald-500" /> R$ {sv.preco}
                </span>
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Clock size={16} className="text-sky-500" /> {sv.tempoMin} min
                </span>
              </div>
            </div>
          ))}
          <div className="mt-6">
            <Reviews />
          </div>
        </section>
      )}

      {aba === "portfolio" && mediaSlot}

      {aba === "vinculadas" && (<section className="mt-2 p-4"><ContasVinculadas /></section>)}

      {/* 5. BOTÃO FLUTUANTE — COPILOTO CEOCHEFE */}
      <div className="fixed bottom-24 right-4 z-50">
        <button
          onClick={openChat}
          className="relative flex items-center justify-center rounded-full border border-border bg-foreground p-3.5 text-background shadow-2xl transition-transform active:scale-95 hover:opacity-90"
          title="CEOCHEFE - Atendimento & Copiloto IA"
          aria-label="Abrir CEOCHEFE"
        >
          <MessageCircle size={24} />
          <span className="absolute -right-1 -top-1 h-3.5 w-3.5 animate-pulse rounded-full border-2 border-background bg-foreground" />
        </button>
      </div>
    </div>
  );
};
