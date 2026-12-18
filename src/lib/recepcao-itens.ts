import type { Profile } from "@/lib/chefe-store";
import { servicoCompleto } from "@/lib/servicos-validacao";

export type DestinoPainel = {
  tab: "tela1" | "tela2" | "tela3";
  tela1Tab?: "maozinha" | "servicos" | "grade" | "elo";
};

/** ORDEM 50: configurado só com evidência de cadastro salvo; padrão = pendente; salvo mas inválido/incompleto = revisar. */
export type EstadoItem = "configurado" | "pendente" | "revisar";

export interface ItemConfig {
  id: string;
  rotulo: string;
  detalhe: string;
  estado: EstadoItem;
  destino: DestinoPainel;
}

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function avaliarItensRecepcao(profile: Profile): ItemConfig[] {
  const origem = profile.origemSalva;
  const servicosValidos = (profile.servicosLista ?? []).filter(servicoCompleto);
  const redes = [
    profile.contasVinculadas?.instagram,
    profile.contasVinculadas?.tiktok,
    profile.contasVinculadas?.x,
  ].filter(Boolean) as string[];
  const dias = (profile.serviceDays ?? []).filter((d) => d >= 0 && d <= 6);
  const expedienteValido = dias.length > 0 && profile.serviceCloseHour > profile.serviceOpenHour;
  const apresentacao = profile.apresentacao?.trim() || profile.headline?.trim() || "";

  const estado = (salvo: boolean, valido: boolean): EstadoItem =>
    !salvo ? "pendente" : valido ? "configurado" : "revisar";

  return [
    {
      id: "marca",
      rotulo: "Nome da marca",
      detalhe: origem.marca ? profile.brandName : "Ainda não cadastrado (nome padrão do sistema)",
      estado: estado(origem.marca, Boolean(profile.brandName?.trim())),
      destino: { tab: "tela1", tela1Tab: "maozinha" },
    },
    {
      id: "logo",
      rotulo: "Logotipo",
      detalhe: origem.logo ? "Logo enviada" : "Nenhuma logo enviada",
      estado: estado(origem.logo, Boolean(profile.brandLogoUrl)),
      destino: { tab: "tela1", tela1Tab: "maozinha" },
    },
    {
      id: "avatar",
      rotulo: "Avatar principal",
      detalhe: origem.avatar
        ? `Mascote escolhido: ${profile.mascote}`
        : "Nenhum mascote escolhido ainda",
      estado: estado(origem.avatar, Boolean(profile.mascote)),
      destino: { tab: "tela2" },
    },
    {
      id: "apresentacao",
      rotulo: "Apresentação",
      detalhe: origem.apresentacao && apresentacao ? apresentacao : "Sem apresentação escrita",
      estado: estado(origem.apresentacao, Boolean(apresentacao)),
      destino: { tab: "tela1", tela1Tab: "maozinha" },
    },
    {
      id: "contato",
      rotulo: "Contato",
      detalhe: origem.contato && profile.phoneOfficial ? profile.phoneOfficial : "Telefone oficial não informado",
      estado: estado(origem.contato, Boolean(profile.phoneOfficial?.trim())),
      destino: { tab: "tela3" },
    },
    {
      id: "localizacao",
      rotulo: "Localização",
      detalhe: origem.localizacao ? "Ponto no mapa definido" : "Localização não definida",
      estado: estado(origem.localizacao, profile.latitude != null && profile.longitude != null),
      destino: { tab: "tela3" },
    },
    {
      id: "redes",
      rotulo: "Redes sociais",
      detalhe: redes.length
        ? `${redes.join(" · ")} (perfil à mostra; vínculo oficial ainda não disponível)`
        : "Nenhuma rede cadastrada",
      estado: estado(origem.redes, redes.length > 0),
      destino: { tab: "tela1", tela1Tab: "elo" },
    },
    {
      id: "servicos",
      rotulo: "Serviços, preços e durações",
      detalhe: servicosValidos.length
        ? servicosValidos.map((sv) => `${sv.nome} · R$ ${sv.preco} · ${sv.tempoMin} min`).join(" · ")
        : origem.servicos
          ? "Serviço salvo incompleto — revisar nome, preço e duração"
          : "Nenhum serviço completo salvo",
      estado: estado(origem.servicos, servicosValidos.length > 0),
      destino: { tab: "tela1", tela1Tab: "servicos" },
    },
    {
      id: "expediente",
      rotulo: "Dias e horários",
      detalhe: !origem.expediente
        ? "Expediente ainda não cadastrado"
        : expedienteValido
          ? `${dias.map((d) => DIAS[d]).join(" · ")} · ${profile.serviceOpenHour}h às ${profile.serviceCloseHour}h`
          : "Expediente salvo incompleto — revisar dias e horários",
      estado: estado(origem.expediente, expedienteValido),
      destino: { tab: "tela1", tela1Tab: "servicos" },
    },
  ];
}
