import { useMemo, useState } from "react";
import { Check, ChevronRight, CircleAlert, X } from "lucide-react";
import { useChefeStore } from "@/lib/chefe-store";
import { MASCOTES } from "@/lib/mascotes";

export type DestinoPainel = {
  tab: "tela1" | "tela2" | "tela3";
  tela1Tab?: "maozinha" | "servicos" | "grade" | "elo";
};

type Estado = "configurado" | "pendente" | "indisponivel";

interface ItemConfig {
  id: string;
  rotulo: string;
  detalhe: string;
  estado: Estado;
  destino: DestinoPainel;
}

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Recepção do profissional (ORDEM 49): o mascote escolhido recebe quem entra
 * no painel e mostra, a partir da leitura real do perfil carregado, o que já
 * está configurado e o que falta — levando cada pendência à ferramenta que já
 * existe. Não grava nada e não sobrescreve a saudação pública da Vitrine.
 */
export function RecepcaoProfissional({
  onIr,
}: {
  onIr: (destino: DestinoPainel) => void;
}) {
  const profile = useChefeStore((s) => s.profile);
  const [aberta, setAberta] = useState(true);
  const [resposta, setResposta] = useState<string | null>(null);

  const itens = useMemo<ItemConfig[]>(() => {
    const servicosValidos = (profile.servicosLista ?? []).filter(
      (sv) => sv.nome?.trim() && sv.preco?.trim() && sv.tempoMin > 0,
    );
    const redes = [
      profile.contasVinculadas?.instagram,
      profile.contasVinculadas?.tiktok,
      profile.contasVinculadas?.x,
    ].filter(Boolean) as string[];
    const dias = (profile.serviceDays ?? []).filter((d) => d >= 0 && d <= 6);

    return [
      {
        id: "marca",
        rotulo: "Nome da marca",
        detalhe: profile.brandName?.trim() || "Sem nome definido",
        estado: profile.brandName?.trim() ? "configurado" : "pendente",
        destino: { tab: "tela1", tela1Tab: "maozinha" },
      },
      {
        id: "logo",
        rotulo: "Logotipo",
        detalhe: profile.brandLogoUrl ? "Logo enviada" : "Nenhuma logo enviada",
        estado: profile.brandLogoUrl ? "configurado" : "pendente",
        destino: { tab: "tela1", tela1Tab: "maozinha" },
      },
      {
        id: "avatar",
        rotulo: "Avatar principal",
        detalhe: profile.mascote
          ? `Mascote escolhido: ${profile.mascote}`
          : "Nenhum mascote escolhido",
        estado: profile.mascote ? "configurado" : "pendente",
        destino: { tab: "tela2" },
      },
      {
        id: "apresentacao",
        rotulo: "Apresentação",
        detalhe:
          profile.apresentacao?.trim() ||
          profile.headline?.trim() ||
          "Sem apresentação escrita",
        estado:
          profile.apresentacao?.trim() || profile.headline?.trim()
            ? "configurado"
            : "pendente",
        destino: { tab: "tela1", tela1Tab: "maozinha" },
      },
      {
        id: "contato",
        rotulo: "Contato",
        detalhe: profile.phoneOfficial?.trim() || "Telefone oficial não informado",
        estado: profile.phoneOfficial?.trim() ? "configurado" : "pendente",
        destino: { tab: "tela3" },
      },
      {
        id: "localizacao",
        rotulo: "Localização",
        detalhe:
          profile.latitude != null && profile.longitude != null
            ? "Ponto no mapa definido"
            : "Localização não definida",
        estado:
          profile.latitude != null && profile.longitude != null
            ? "configurado"
            : "pendente",
        destino: { tab: "tela3" },
      },
      {
        id: "redes",
        rotulo: "Redes sociais",
        detalhe: redes.length
          ? `${redes.join(" · ")} (perfil à mostra; vínculo oficial ainda não disponível)`
          : "Nenhuma rede cadastrada",
        estado: redes.length ? "configurado" : "pendente",
        destino: { tab: "tela1", tela1Tab: "elo" },
      },
      {
        id: "servicos",
        rotulo: "Serviços, preços e durações",
        detalhe: servicosValidos.length
          ? servicosValidos
              .map((sv) => `${sv.nome} · R$ ${sv.preco} · ${sv.tempoMin} min`)
              .join(" · ")
          : "Nenhum serviço completo salvo",
        estado: servicosValidos.length ? "configurado" : "pendente",
        destino: { tab: "tela1", tela1Tab: "servicos" },
      },
      {
        id: "expediente",
        rotulo: "Dias e horários",
        detalhe:
          dias.length && profile.serviceCloseHour > profile.serviceOpenHour
            ? `${dias.map((d) => DIAS[d]).join(" · ")} · ${profile.serviceOpenHour}h às ${profile.serviceCloseHour}h`
            : "Expediente incompleto",
        estado:
          dias.length && profile.serviceCloseHour > profile.serviceOpenHour
            ? "configurado"
            : "pendente",
        destino: { tab: "tela1", tela1Tab: "servicos" },
      },
    ];
  }, [profile]);

  const prontos = itens.filter((i) => i.estado === "configurado");
  const pendentes = itens.filter((i) => i.estado === "pendente");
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
              aria-label={`${item.rotulo}: ${item.estado === "configurado" ? "configurado" : "pendente"}. Abrir ferramenta.`}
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
                    {item.estado === "configurado" ? "Configurado" : "Pendente"}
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
