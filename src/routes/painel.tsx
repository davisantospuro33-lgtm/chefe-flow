import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ProfessionalAuthGate } from "@/components/flow/ProfessionalAuthGate";
import { PanelLayout } from "@/components/flow/PanelLayout";

/**
 * Rota-pai do painel profissional (ORDEM 08 + ORDEM 09).
 * Antes: este arquivo continha o painel inteiro (929 linhas).
 * ORDEM 08: virou casco — PinLock protegia TODAS as sub-rotas.
 * ORDEM 09: o casco agora usa `ProfessionalAuthGate` (Supabase Auth,
 * sessão validada no servidor). O PIN legado continua protegendo apenas a
 * página legada (`painel/index.tsx`) e aparece como caminho de transição
 * dentro do próprio gate — nunca como autenticação profissional segura.
 */
export const Route = createFileRoute("/painel")({
  head: () => ({
    meta: [
      { title: "Painel do CHEFE — Controle Manual" },
      { name: "description", content: "Painel privado de controle do atendimento em tempo real." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PainelShell,
});

function PainelShell() {
  return (
    <ProfessionalAuthGate>
      <PanelLayout>
        <Outlet />
      </PanelLayout>
    </ProfessionalAuthGate>
  );
}
