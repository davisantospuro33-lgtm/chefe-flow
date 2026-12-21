import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Home, UserRoundCog, MapPin } from 'lucide-react'
import { GradientAvatar } from '@/components/chefe/GradientAvatar'
import { StatusCard } from '@/components/chefe/StatusCard'
import { WorkspaceBanner } from '@/components/chefe/WorkspaceBanner'
import { CopilotoGrid } from '@/components/chefe/CopilotoGrid'
import { StoriesViewer } from '@/components/chefe/StoriesViewer'
import { ServiceCard } from '@/components/chefe/ServiceCard'
import { ProgressTracker } from '@/components/chefe/ProgressTracker'
import { AIAlertBox } from '@/components/chefe/AIAlertBox'
import { SalonMap } from '@/components/chefe/SalonMap'
import { LeaveNotifier } from '@/components/chefe/LeaveNotifier'
import { SmartTracking } from '@/components/chefe/SmartTracking'
import { InstallBanner } from '@/components/chefe/InstallBanner'
import { ChefeHeader } from '@/components/chefe/ChefeHeader'
import { CEOChefeChat } from '@/components/chefe/CEOChefeChat'
import { Reviews } from '@/components/chefe/Reviews'
import { useChefeStore } from '@/lib/chefe-store'
import { PostsReelsCarousel } from '@/components/chefe/PostsReelsCarousel'
import { TelaPerfilFeed } from '@/components/chefe/TelaPerfilFeed';
import { JornadaCliente } from '@/components/chefe/JornadaCliente';
import { AberturaVitrine } from '@/components/chefe/AberturaVitrine';
import { ClientAuthGate } from '@/components/chefe/ClientAuthGate'
export const Route = createFileRoute('/')({
  component: IndexGated,
  head: () => ({
    meta: [
      { title: 'CHEFE · Barbearia inteligente em tempo real' },
      { name: 'description', content: 'Acompanhe a fila, status e agenda do CHEFE ao vivo. Corte CHEFE por R$ 25 em 40 min.' },
      { property: 'og:title', content: 'CHEFE · Barbearia inteligente em tempo real' },
      { property: 'og:description', content: 'Fila ao vivo, status do barbeiro e agendamento inteligente.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
})

function IndexGated() {
  return (
    <ClientAuthGate>
      <Index />
    </ClientAuthGate>
  )
}

function Index() {
  const stories = useChefeStore((s) => s.stories)
  const [storiesOpen, setStoriesOpen] = useState(false)
  const [tab, setTab] = useState<'home' | 'copiloto' | 'mapa'>('home')
  const [chatOpen, setChatOpen] = useState(false)

  return (
    <main className="relative mx-auto min-h-screen w-full max-w-md bg-background pb-28 text-foreground overflow-hidden">
      <InstallBanner />

      {/* 🏠 TELA 1 — PERFIL & FEED */}
      {tab === 'home' && (<><AberturaVitrine onSolicitar={() => setTab('copiloto')} /><TelaPerfilFeed mediaSlot={<PostsReelsCarousel />} onOpenChat={() => setChatOpen(true)} onSolicitar={() => setTab('copiloto')} /></>)}

      {/* 👨‍✈️ TELA 2 — CO-PILOTO (STATUS, FILA, AGENDA, MAPA) */}
      {tab === 'copiloto' && (
        <>
      <JornadaCliente etapa="atendimento" />
      <div className="relative z-10 mt-4 px-4">
        <WorkspaceBanner />
      </div>

      <div className="relative z-10 mt-4 px-4">
        <ServiceCard />
      </div>

      <div className="relative z-10 mt-4 px-4">
        <CopilotoGrid />
      </div>

      <div className="relative z-10 mt-6 px-4">
        <Reviews />
      </div>

      <footer className="relative z-10 mt-10 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        Powered by <span className="font-black text-foreground">CHEFE AI</span>
      </footer>
        </>
      )}

      {/* 📍 TELA 3 — MAPA & RASTREAMENTO */}
      {tab === 'mapa' && (
        <>
          <JornadaCliente etapa="acompanhar" />

          <div className="relative z-10 mt-4 px-4">
            <AIAlertBox />
          </div>

          <LeaveNotifier />
          <SmartTracking />

          <div className="relative z-10 mt-3 px-4">
            <ProgressTracker />
          </div>

          <div className="relative z-10 mt-4 px-4">
            <SalonMap />
          </div>
        </>
      )}

      {/* BARRA DE NAVEGAÇÃO ESTILO INSTAGRAM */}
      <nav className="fixed bottom-3 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-[24rem] -translate-x-1/2 overflow-hidden rounded-full border border-white/15 bg-zinc-950/85 shadow-2xl backdrop-blur-xl">
        <div className="grid grid-cols-3">
          <button
            onClick={() => setTab('home')}
            aria-label="Perfil e Feed"
            aria-current={tab === 'home'}
            className={`flex flex-col items-center justify-center gap-1 py-3 text-[11px] font-semibold transition-opacity ${tab === 'home' ? 'text-white' : 'text-zinc-400'}`}
          >
            <Home size={24} strokeWidth={tab === 'home' ? 2.6 : 2} />Vitrine
          </button>
          <button
            onClick={() => setTab('copiloto')}
            aria-label="Co-piloto, status e fila"
            aria-current={tab === 'copiloto'}
            className={`flex flex-col items-center justify-center gap-1 py-3 text-[11px] font-semibold transition-opacity ${tab === 'copiloto' ? 'text-white' : 'text-zinc-400'}`}
          >
            <UserRoundCog size={24} strokeWidth={tab === 'copiloto' ? 2.6 : 2} />Atendimento
          </button>
          <button
            onClick={() => setTab('mapa')}
            aria-label="Mapa e trajeto ao vivo"
            aria-current={tab === 'mapa'}
            className={`flex flex-col items-center justify-center gap-1 py-3 text-[11px] font-semibold transition-opacity ${tab === 'mapa' ? 'text-white' : 'text-zinc-400'}`}
          >
            <MapPin size={24} strokeWidth={tab === 'mapa' ? 2.6 : 2} />Acompanhar
          </button>
        </div>
      </nav>

      <StoriesViewer
        stories={stories}
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
      />

      <CEOChefeChat open={chatOpen} onClose={() => setChatOpen(false)} contexto={tab} />
    </main>
  )
}
