import { createFileRoute, Outlet } from "@tanstack/react-router";
import { PinLock } from "@/components/chefe/PinLock";
import { PanelLayout } from "@/components/flow/PanelLayout";

/**
 * Rota-pai do painel profissional (ORDEM 08).
 * Antes: este arquivo continha o painel inteiro (929 linhas).
 * Agora: é só o casco — PinLock protege TODAS as sub-rotas e o
 * PanelLayout organiza a navegação. O conteúdo legado vive intacto em
 * `src/routes/painel/index.tsx` (Visão geral).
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
    <PinLock>
      <PanelLayout>
        <Outlet />
      </PanelLayout>
    </PinLock>
  );
}
