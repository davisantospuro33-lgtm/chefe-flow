import { createFileRoute } from "@tanstack/react-router";
import { PostsReelsCarousel } from "@/components/chefe/PostsReelsCarousel";
import { SectionShell } from "@/components/flow/SectionShell";

export const Route = createFileRoute("/painel/publicacoes")({
  head: () => ({
    meta: [{ title: "Publicações — Painel CHEFE FLOW" }, { name: "robots", content: "noindex" }],
  }),
  component: PublicacoesSection,
});

function PublicacoesSection() {
  return (
    <SectionShell
      title="Publicações"
      description="Posts, stories e destaques da vitrine — como o cliente vê."
      status="preparing"
      statusNote="Abaixo está a visão do cliente do conteúdo atual (singleton). O gerenciador de publicações com visibilidade (publicado/rascunho) chega na Fase B."
      nextSteps={[
        "Publicação com estado (rascunho/publicado/arquivado).",
        "Moderação e controle de visibilidade por profissional.",
      ]}
    >
      <PostsReelsCarousel />
    </SectionShell>
  );
}
