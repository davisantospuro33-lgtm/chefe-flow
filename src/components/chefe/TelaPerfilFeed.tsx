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
import { CEOChefeChat } from './CEOChefeChat';
import { ChefeHeader } from './ChefeHeader';
import { Highlights } from './Highlights';
import { Reviews } from "./Reviews";
import { useChefeStore } from '@/lib/chefe-store';

interface TelaPerfilFeedProps {
  headerActions?: ReactNode;
  /** Carrossel de Posts & Reels renderizado logo abaixo do card institucional */
  mediaSlot?: ReactNode;
}

export const TelaPerfilFeed: React.FC<TelaPerfilFeedProps> = ({ mediaSlot }) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [aba, setAba] = useState<"bemvindo" | "servicos" | "portfolio" | "vinculadas">("bemvindo");
  const profile = useChefeStore((s) => s.profile);
  const portfolio = useChefeStore((s) => s.portfolio);
  const service = useChefeStore((s) => s.mainService) ?? {
    name: "Corte CHEFE",
    price: "25,00",
    duration: "40 min",
    hours: "9h-20h",
  };

  const openChat = () => setChatOpen(true);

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

            <div className="mt-2 flex gap-4 text-center text-xs">
              <div>
                <strong className="block text-sm font-bold">
                  {profile.postsCount || portfolio.length}
                </strong>
                <span className="text-muted-foreground">Posts</span>
              </div>
              <div>
                <strong className="block text-sm font-bold">{profile.cutsCount}</strong>
                <span className="text-muted-foreground">Clientes</span>
              </div>
              <div>
                <strong className="block text-sm font-bold">{profile.rating} ★</strong>
                <span className="text-muted-foreground">Avaliação</span>
              </div>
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
        <section className="mt-2 p-4">
          <div className="glass-strong rounded-2xl border border-border p-5 shadow-xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Layers size={14} />
              <span>Serviço Principal</span>
            </div>
            <h3 className="mb-4 text-xl font-extrabold">{service.name}</h3>
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <DollarSign size={16} className="text-emerald-500" /> Preço:
                </span>
                <strong className="text-base font-bold">R$ {service.price}</strong>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Clock size={16} className="text-sky-500" /> Tempo Estimado:
                </span>
                <strong className="font-semibold">{service.duration}</strong>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Clock size={16} className="text-amber-500" /> Horário:
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-500">
                  {service.hours}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-6">
            <Reviews />
          </div>
        </section>
      )}

      {aba === "portfolio" && mediaSlot}

      {aba === "vinculadas" && (
        <section className="mt-2 space-y-3 p-4">
          {[
            { nome: "Instagram", Icon: Instagram },
            { nome: "TikTok", Icon: Link2 },
          ].map(({ nome, Icon }) => (
            <div
              key={nome}
              className="glass-strong flex items-center gap-3 rounded-2xl border border-border p-4 shadow-xl"
            >
              <div className="rounded-xl bg-muted p-2.5 text-foreground">
                <Icon size={20} />
              </div>
              <div>
                <p className="text-sm font-bold">{nome}</p>
                <p className="text-xs text-muted-foreground">
                  Conta vinculada pelo profissional no painel
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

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

      <CEOChefeChat open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
};
