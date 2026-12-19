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
import { statusEfetivo } from '@/lib/status-expediente';
import { MASCOTES } from '@/lib/mascotes';
import { LogoInstagram, LogoTikTok } from './ContasVinculadas';

interface TelaPerfilFeedProps {
  headerActions?: ReactNode;
  /** Abre o assistente único da experiência, preservando conversa e contexto. */
  onOpenChat?: () => void;
  onSolicitar?: () => void;
  /** Carrossel de Posts & Reels renderizado logo abaixo do card institucional */
  mediaSlot?: ReactNode;
}

export const TelaPerfilFeed: React.FC<TelaPerfilFeedProps> = ({ mediaSlot, onOpenChat, onSolicitar }) => {
  const [aba, setAba] = useState<"bemvindo" | "servicos" | "portfolio" | "vinculadas">("bemvindo");
  const profile = useChefeStore((s) => s.profile);
  // ORDEM 76: vitrine só mostra serviço completo salvo; rascunho incompleto
  // e valor padrão não aparecem como oferta real.
  const servicos = useChefeStore((s) => s.servicos).filter(servicoCompleto);
  const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
    .filter((_, i) => (profile.serviceDays ?? []).includes(i))
    .join(" · ");
  const horario = `${profile.serviceOpenHour}h-${profile.serviceCloseHour}h`;
  const statusBruto = useChefeStore((st) => st.status);
  const status = statusEfetivo(statusBruto, new Date(), profile.serviceOpenHour, profile.serviceCloseHour, profile.serviceDays, profile.origemSalva.expediente);
  const rotuloStatus = { available: 'Disponível agora', busy: 'Em atendimento', break: 'Em pausa', closed: 'Encerrado no momento' }[status];
  const corStatus = { available: 'bg-emerald-400', busy: 'bg-amber-400', break: 'bg-yellow-300', closed: 'bg-zinc-500' }[status];
  const servicoDestaque = servicos[0];
  const mascote = profile.mascote || 'lobinho';
  const redes = profile.contasVinculadas ?? {};

  const openChat = () => onOpenChat?.();

  return (
    <div className="relative w-full font-sans text-foreground">
      {/* 1. HEADER GLOBAL */}
      <ChefeHeader onOpenChat={openChat} />

      {/* 2. UNIVERSO DO PROFISSIONAL — primeira impressão (ORDEM 115) */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {profile.avatarUrl && <img src={profile.avatarUrl} alt="" className="h-full w-full scale-110 object-cover opacity-45 blur-[2px]" />}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,7,12,.35),rgba(5,7,12,.72)_55%,#07090f)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_18%,rgba(255,190,80,.28),transparent_42%),radial-gradient(circle_at_8%_88%,rgba(70,150,255,.22),transparent_45%)]" />
        </div>
        <div className="relative px-5 pb-6 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[.28em] text-amber-200/90">CEO CHEFE · Empresa viva</p>
              <h2 className="mt-2 text-[42px] font-black leading-[.92] tracking-tight drop-shadow">{profile.brandName || profile.headline}</h2>
              <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-white/90">
                {profile.username}
                <BadgeCheck className="h-4 w-4 shrink-0 fill-[#0095F6] text-white" aria-label="Perfil Verificado" />
              </p>
              <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-white/70">{profile.headline}</p>
            </div>
            <button type="button" onClick={openChat} aria-label={`Falar com ${mascote}, seu assistente`} className="relative shrink-0 active:scale-95">
              <span className="absolute inset-x-3 bottom-1 h-5 rounded-full bg-black/70 blur-md" aria-hidden />
              <img src={MASCOTES[mascote] ?? MASCOTES.lobinho} alt={`Assistente ${mascote}`} className="ceo-flutua relative h-40 w-32 object-contain drop-shadow-[0_24px_28px_rgba(0,0,0,.6)]" />
              <span className={`absolute bottom-3 right-2 h-3.5 w-3.5 rounded-full ring-2 ring-black ${corStatus}`} aria-hidden />
            </button>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur">
              <span className={`h-2 w-2 rounded-full ${corStatus}`} aria-hidden /> {rotuloStatus}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur">
              <Clock size={13} /> {dias} · {horario}
            </span>
            {redes.instagram && (
              <a href={`https://www.instagram.com/${redes.instagram}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur">
                <LogoInstagram size={13} /> @{redes.instagram}
              </a>
            )}
            {redes.tiktok && (
              <a href={`https://www.tiktok.com/@${redes.tiktok}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur">
                <LogoTikTok size={13} /> @{redes.tiktok}
              </a>
            )}
            {profile.phoneOfficial && (
              <a href={`https://wa.me/${profile.phoneOfficial.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/85 px-3 py-1.5 text-white">
                <MessageCircle size={13} /> WhatsApp
              </a>
            )}
          </div>

          {servicoDestaque ? (
            <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/15 pt-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.24em] text-white/60">Serviço em destaque</p>
                <p className="mt-1 text-2xl font-black leading-none">{servicoDestaque.nome}</p>
                <p className="mt-1 text-xs text-white/70">{servicoDestaque.tempoMin} min de atendimento</p>
              </div>
              <p className="text-3xl font-black leading-none text-amber-200">R$ {servicoDestaque.preco}</p>
            </div>
          ) : (
            <p className="mt-4 border-t border-white/15 pt-4 text-sm text-white/70">Serviços em cadastro — em breve aqui com preço e duração.</p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => (onSolicitar ? onSolicitar() : setAba('servicos'))} className="rounded-full bg-white px-4 py-3 text-sm font-black text-zinc-950 active:scale-[.98]">
              Solicitar atendimento
            </button>
            <button type="button" onClick={openChat} className="rounded-full bg-white/12 px-4 py-3 text-sm font-black text-white ring-1 ring-white/25 backdrop-blur active:scale-[.98]">
              Falar com o {mascote}
            </button>
          </div>
          <div className="mt-4 border-t border-white/10 pt-1 [&_*]:text-white">
            <Highlights />
          </div>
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
        <section className="px-5 py-5">
          <p className="text-[10px] font-black uppercase tracking-[.28em] text-muted-foreground">Bem-vindo ao universo</p>
          <h3 className="mt-2 text-3xl font-black leading-tight">{profile.brandName || 'CHEFE'}<span className="text-amber-400">.</span></h3>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {profile.apresentacao || profile.bio || 'Atendimento organizado, transparente e inteligente: status, fila e agenda em tempo real, sem precisar perguntar nada.'}
          </p>
          <div className="mt-5 space-y-3">
            {[
              ['Status em tempo real', `${rotuloStatus} · expediente ${dias} · ${horario}`],
              ['Assistente presente', `O ${mascote} recebe você, apresenta serviços e acompanha seu atendimento.`],
              ['Sem espera cega', 'Você sabe sua posição, a previsão e a hora de sair de casa.'],
            ].map(([titulo, texto]) => (
              <div key={titulo} className="flex gap-3 border-l-2 border-amber-400/70 pl-3">
                <div>
                  <p className="text-sm font-black">{titulo}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{texto}</p>
                </div>
              </div>
            ))}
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
          <img src={MASCOTES[mascote] ?? MASCOTES.lobinho} alt="" className="h-9 w-9 object-contain" />
          <span className="absolute -right-1 -top-1 h-3.5 w-3.5 animate-pulse rounded-full border-2 border-background bg-foreground" />
        </button>
      </div>
    </div>
  );
};
