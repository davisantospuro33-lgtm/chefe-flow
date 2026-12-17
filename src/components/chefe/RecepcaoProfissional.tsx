import { useMemo, useState } from "react";
import { Check, ChevronRight, CircleAlert, X } from "lucide-react";
import { useChefeStore } from "@/lib/chefe-store";
import { MASCOTES } from "@/lib/mascotes";
import { avaliarItensRecepcao, type DestinoPainel } from "@/lib/recepcao-itens";

export type { DestinoPainel };

const ROTULO_ESTADO = { configurado: "Configurado", pendente: "Pendente", revisar: "Revisar" } as const;

/**
 * Recepção do profissional (ORDENS 49/50): o mascote escolhido recebe quem
 * entra no painel e mostra, pela origem real dos valores, o que já está
 * configurado, pendente ou a revisar — levando cada item à ferramenta que
 * já existe. Valor padrão do sistema nunca conta como cadastro. Não grava
 * nada e não sobrescreve a saudação pública da Vitrine.
 */
export function RecepcaoProfissional({
  onIr,
}: {
  onIr: (destino: DestinoPainel) => void;
}) {
  const profile = useChefeStore((s) => s.profile);
  const [aberta, setAberta] = useState(true);
  const [resposta, setResposta] = useState<string | null>(null);

  const itens = useMemo(() => avaliarItensRecepcao(profile), [profile]);

  const prontos = itens.filter((i) => i.estado === "configurado");
  const pendentes = itens.filter((i) => i.estado !== "configurado");
  const proximo = pendentes[0];
  const mascote = profile.mascote || "lobinho";

  const perguntar = (pergunta: string) => {
    if (pergunta === "falta") {
      setResposta(
        pendentes.length
          ? `Pela leitura do seu perfil, falta: ${pendentes.map((i) => i.rotulo.toLowerCase()).join(", ")}. Toque numa pendência que eu te levo à ferramenta certa.`
          : "Pela leitura do seu perfil, não falta nada da configuração guiada. 🎉",
      );
    } else if (pergunta === "pronto") {
      setResposta(
        prontos.length
          ? `Já está configurado: ${prontos.map((i) => i.rotulo.toLowerCase()).join(", ")}. Não vou pedir de novo o que já está salvo.`
          : "Ainda não encontrei configuração salva no perfil carregado.",
      );
    } else {
      setResposta(
        proximo
          ? `Próximo passo: ${proximo.rotulo.toLowerCase()} — ${proximo.detalhe.toLowerCase()}. Toque no item para abrir a ferramenta.`
          : "Próximo passo: acompanhar a operação na Tela 2, com agenda, fila e encaixes.",
      );
    }
  };

  if (!aberta) {
    return (
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="mb-4 flex w-full items-center gap-3 rounded-3xl border border-border bg-background p-3 text-left"
        aria-label="Abrir recepção do assistente"
      >
        <img
          src={MASCOTES[mascote] ?? MASCOTES.lobinho}
          alt=""
          className="h-12 w-11 shrink-0 object-contain"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black">Seu assistente</span>
          <span className="block truncate text-xs text-muted-foreground">
            {pendentes.length
              ? `${prontos.length}/${itens.length} configurado · próximo: ${proximo.rotulo.toLowerCase()}`
              : "Configuração guiada completa"}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  return (
    <section
      aria-label="Recepção do profissional"
      className="mb-4 rounded-3xl border border-border bg-background p-4"
    >
      <div className="flex items-start gap-3">
        <img
          src={MASCOTES[mascote] ?? MASCOTES.lobinho}
          alt="Seu assistente"
          className="h-16 w-14 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Seu espaço de trabalho
          </p>
          <h2 className="text-base font-black leading-snug">
            Bem-vindo{profile.brandName ? `, ${profile.brandName}` : ""}! 👋
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Aqui você organiza seu negócio, personaliza sua vitrine, configura
            seus serviços e acompanha seus atendimentos. Conferi seu perfil:
            já são {prontos.length} de {itens.length} itens configurados
            {pendentes.length
              ? ` e ${pendentes.length === 1 ? "falta 1" : `faltam ${pendentes.length}`}.`
              : " — configuração guiada completa."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAberta(false)}
          className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted"
          aria-label="Recolher recepção"
        >
          <X size={16} />
        </button>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={prontos.length}
        aria-valuemin={0}
        aria-valuemax={itens.length}
        aria-label="Progresso da configuração"
      >
        <div
          className="h-full rounded-full bg-foreground transition-all"
          style={{ width: `${Math.round((prontos.length / itens.length) * 100)}%` }}
        />
      </div>

      <ul className="mt-3 divide-y divide-border">
        {itens.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                setAberta(false);
                onIr(item.destino);
              }}
              className="flex w-full items-center gap-2.5 py-2.5 text-left"
              aria-label={`${item.rotulo}: ${ROTULO_ESTADO[item.estado].toLowerCase()}. Abrir ferramenta.`}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                  item.estado === "configurado"
                    ? "bg-foreground text-background"
                    : "border border-border text-muted-foreground"
                }`}
              >
                {item.estado === "configurado" ? (
                  <Check size={12} strokeWidth={3} />
                ) : (
                  <CircleAlert size={12} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold leading-tight">
                  {item.rotulo}
                  <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {ROTULO_ESTADO[item.estado]}
                  </span>
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {item.detalhe}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2">
        {[
          { id: "falta", rotulo: "O que falta configurar?" },
          { id: "pronto", rotulo: "O que já está pronto?" },
          { id: "proximo", rotulo: "Qual o próximo passo?" },
        ].map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => perguntar(q.id)}
            className="max-w-full rounded-full border border-border bg-muted px-3 py-1.5 text-left text-[11px] font-semibold leading-snug transition active:scale-95"
          >
            {q.rotulo}
          </button>
        ))}
      </div>
      {resposta && (
        <p className="mt-3 rounded-2xl border border-border/60 bg-muted/60 px-3.5 py-2.5 text-[13px] leading-relaxed">
          {resposta}
        </p>
      )}
    </section>
  );
}
