import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";
import {
  conflitoAgenda,
  solicitacaoDuplicada,
  podeConfirmar,
  encaixeDuplicado,
  transicaoValida,
} from "@/lib/jornada-operacional";

// ORDEM 61: trava de reentrada — aceitar o mesmo pendente duas vezes
// (clique duplo / duas abas) não pode duplicar o cliente na fila.
let hydrateSeq = 0;
const aceitesEmCurso = new Set<string>();

export type ChefeStatus = "available" | "busy" | "break" | "closed";

export interface QueueClient {
  id: string;
  name: string;
  phone: string | null;
  position: number;
}

export interface Pendente {
  id: string;
  name: string;
  phone: string;
  referencia: string;
  perfil: string;
  qtd: number;
}

export type ResultadoAgenda =
  | "sucesso" | "conflito_horario" | "duplicado" | "nao_encontrado"
  | "falha_persistencia" | "recuperacao_necessaria";

export interface AgendaItem {
  id: string;
  name: string;
  phone: string | null;
  scheduledAt: number;
  status: string;
  notifiedLeave: boolean;
}

export interface PortfolioItem {
  id: string;
  url: string;
  mediaType: "image" | "video";
  storagePath: string;
  position: number;
}

export interface Review {
  id: string;
  name: string;
  rating: number;
  comment: string;
  position: number;
}

export interface Story {
  id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  storagePath: string | null;
  caption: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface Highlight {
  id: string;
  title: string;
  coverImage: string | null;
  storyIds: string[];
  orderIndex: number;
}

export interface HighlightMedia {
  id: string;
  highlightId: string;
  url: string;
  mediaType: "image" | "video";
  storagePath: string | null;
  position: number;
}

export interface StoryInteraction {
  id: string;
  storyId: string;
  type: "like" | "rating" | "comment";
  value: string | number | boolean;
  timestamp: number;
}

/** ORDEM 50: evidência de cadastro real por campo (true = salvo pelo profissional; false = valor padrão do sistema). */
export interface OrigemSalva {
  marca: boolean; logo: boolean; avatar: boolean; apresentacao: boolean;
  contato: boolean; localizacao: boolean; redes: boolean; servicos: boolean; expediente: boolean;
}
export const ORIGEM_NENHUMA: OrigemSalva = { marca:false, logo:false, avatar:false, apresentacao:false, contato:false, localizacao:false, redes:false, servicos:false, expediente:false };

export interface Profile {
  origemSalva: OrigemSalva;
  username: string;
  bio: string;
  headline: string;
  avatarUrl: string | null;
  brandName: string;
  brandLogoUrl: string | null;
  workspacePhotoUrl: string | null;
  postsCount: string;
  cutsCount: string;
  rating: string;
  phoneOfficial: string | null;
  latitude: number | null;
  longitude: number | null;
  servicePrice: string;
  serviceDurationMin: number;
  serviceOpenHour: number;
  serviceCloseHour: number;
  /** 0=domingo ... 6=sábado */
  serviceDays: number[];
  /** margem operacional entre atendimentos (min) */
  serviceBufferMin: number;
  aiGreeting: string;
  apresentacao: string;
  contasVinculadas: { instagram?: string; tiktok?: string; x?: string };
  servicosLista: ServicoProfissional[];
  mascote: string;
  operacao: { modalidade: string; prioridadePresencial: boolean; tom: string; atrasoMin?: number; atrasoEm?: string };
}

export interface MainService {
  name: string;
  price: string;
  duration: string;
  hours: string;
}

export interface ServicoProfissional {
  id: string;
  nome: string;
  preco: string;
  tempoMin: number;
}
// --- TIPOS DE CHAT E MENSAGENS ---
export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'story_reply' | 'call_log';

export interface Message {
  id: string;
  senderId: 'customer' | 'chefe';
  text?: string;
  mediaUrl?: string;
  type: MessageType;
  timestamp: number;
  storyContext?: {
    storyId: string;
    mediaUrl: string;
  };
}

export interface Conversation {
  id: string;
  customerName: string;
  unreadCount: number;
  lastMessage: string;
  messages: Message[];
}
const DEFAULT_PROFILE: Profile = {
  origemSalva: ORIGEM_NENHUMA,
  username: "Comando CHEFE",
  bio: "Barbearia de Alto Padrão · Atendimento Direto",
  headline: "CHEFE | Barbearia & Estilo",
  avatarUrl:
    "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=400&auto=format&fit=crop&q=80",
  brandName: "CHEFE",
  brandLogoUrl: null,
  workspacePhotoUrl: null,
  postsCount: "128",
  cutsCount: "1.2k+",
  rating: "4.9",
  phoneOfficial: null,
  latitude: -23.68735,
  longitude: -46.50292,
  servicePrice: "R$ 25,00",
  serviceDurationMin: 40,
  serviceOpenHour: 9,
  serviceCloseHour: 20,
  serviceDays: [0, 2, 3, 4, 5, 6],
  serviceBufferMin: 0,
  aiGreeting:
    "Salve! Aqui é a Atendente do CHEFE. Como posso te ajudar hoje?",
  apresentacao: "",
  contasVinculadas: {},
  servicosLista: [],
  mascote: "lobinho",
  operacao: { modalidade: "hibrido", prioridadePresencial: true, tom: "acolhedor" },
};

interface ChefeState {
  // Estado global
  status: ChefeStatus;
  stage: number;
  extraMinutes: number;
  presencialCount: number;
  pessoasNoSalao: number;
  instrucoesDoChefe: string;

  // Localização
  distanceKm: number | null;
  latitude: number | null;
  longitude: number | null;
  endereco: string;

  // Dados
  profile: Profile;
  queue: QueueClient[];
  mainService: MainService;
  servicos: ServicoProfissional[];
  addServico: (s: Omit<ServicoProfissional, "id">) => void;
  updateServico: (id: string, patch: Partial<ServicoProfissional>) => void;
  removeServico: (id: string) => void;
  agenda: AgendaItem[];
  pendentes: Pendente[];
  portfolio: PortfolioItem[];
  reviews: Review[];
  stories: Story[];
  highlights: Highlight[];
  highlightMedia: HighlightMedia[];
  storyInteractions: StoryInteraction[];
  // Setters / actions
  setStatus: (s: ChefeStatus) => Promise<void>;
  setDistance: (km: number) => void;
  setPessoasNoSalao: (n: number) => Promise<void>;

  incPresencial: () => Promise<void>;
  decPresencial: () => Promise<void>;

  startCut: () => Promise<boolean>;
  completeAndNext: () => Promise<boolean>;
  addTenMinutes: () => Promise<void>;
  resetDemo: () => Promise<void>;

  addToQueue: (name: string, phone?: string) => Promise<void>;
  removeClient: (id: string) => Promise<void>;
  reorderQueue: (ids: string[]) => Promise<void>;

  aceitarPendente: (id: string) => Promise<boolean>;
  recusarPendente: (id: string) => Promise<boolean>;
  pedirEncaixe: (input: { name: string; referencia: string }) => Promise<Pendente | null>;

  bookAgenda: (input: {
    name: string;
    phone: string;
    scheduledAt: Date;
  }) => Promise<AgendaItem | null>;
  cancelAgenda: (id: string) => Promise<boolean>;
  confirmAgenda: (id: string) => Promise<boolean>;
  markAgendaNotified: (id: string) => Promise<void>;

  updateProfile: (patch: Partial<Profile>) => Promise<boolean>;
  updateMainService: (patch: Partial<MainService>) => void;

  saveReview: (r: Omit<Review, "id"> & { id?: string }) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;

  uploadPortfolio: (file: File) => Promise<void>;
  deletePortfolio: (id: string, storagePath: string) => Promise<void>;

  uploadStory: (file: File, caption?: string) => Promise<void>;
  deleteStory: (id: string, storagePath: string | null) => Promise<void>;
  saveHighlight: (h: Omit<Highlight, "id"> & { id?: string }) => Promise<void>;
  createHighlight: (title?: string) => Promise<string | null>;
  deleteHighlight: (id: string) => Promise<void>;
  uploadHighlightMedia: (highlightId: string, file: File) => Promise<void>;
  deleteHighlightMedia: (id: string, storagePath: string | null) => Promise<void>;
  uploadHighlightCover: (highlightId: string, file: File) => Promise<void>;

  recordStoryInteraction: (storyId: string, type: "like" | "rating" | "comment", value: string | number | boolean) => void;

  syncConectado: boolean;
  ultimaSync: number | null;
  hydrate: () => Promise<void>;
  subscribe: () => () => void;
}

function mapQueue(row: {
  id: string;
  name: string;
  phone: string | null;
  position: number;
}): QueueClient {
  return { id: row.id, name: row.name, phone: row.phone, position: row.position };
}

function mapAgenda(row: {
  id: string;
  name: string;
  phone: string | null;
  scheduled_at: string;
  status: string;
  notified_leave: boolean;
}): AgendaItem {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    scheduledAt: new Date(row.scheduled_at).getTime(),
    status: row.status,
    notifiedLeave: row.notified_leave,
  };
}

function mapPortfolio(row: {
  id: string;
  url: string;
  media_type: string;
  storage_path: string;
  position: number;
}): PortfolioItem {
  return {
    id: row.id,
    url: row.url,
    mediaType: row.media_type === "video" ? "video" : "image",
    storagePath: row.storage_path,
    position: row.position,
  };
}

function mapProfile(row: Record<string, unknown> | null): Profile {
  if (!row) return DEFAULT_PROFILE;
  const ls = (k: string) => (typeof localStorage !== "undefined" ? localStorage.getItem(k) : null);
  const texto = (v: unknown) => typeof v === "string" && v.trim().length > 0;
  const redesRow = (row.contas_vinculadas as Profile["contasVinculadas"] | null) ?? {};
  return {
    origemSalva: {
      marca: texto(row.brand_name) || texto(ls("chefe-brand-name")),
      logo: texto(row.brand_logo_url) || texto(ls("chefe-brand-logo")),
      avatar: texto(row.mascote),
      apresentacao: texto(row.apresentacao) || texto(row.headline) || texto(ls("chefe-apresentacao")),
      contato: texto(row.phone_official),
      localizacao: row.latitude != null && row.longitude != null,
      redes: Boolean(redesRow.instagram || redesRow.tiktok || redesRow.x),
      servicos: Array.isArray(row.servicos_lista) && row.servicos_lista.length > 0,
      expediente: Array.isArray(row.service_days) && row.service_days.length > 0 && row.service_open_hour != null && row.service_close_hour != null,
    },
    username: (row.username as string) ?? DEFAULT_PROFILE.username,
    bio: (row.bio as string) ?? DEFAULT_PROFILE.bio,
    headline: (row.headline as string) ?? DEFAULT_PROFILE.headline,
    avatarUrl: (row.avatar_url as string | null) ?? DEFAULT_PROFILE.avatarUrl,
    brandName: (row.brand_name as string) || (typeof localStorage !== "undefined" && localStorage.getItem("chefe-brand-name")) || DEFAULT_PROFILE.brandName,
    brandLogoUrl: (row.brand_logo_url as string | null) || (typeof localStorage !== "undefined" && localStorage.getItem("chefe-brand-logo")) || DEFAULT_PROFILE.brandLogoUrl,
    workspacePhotoUrl: (row.workspace_photo_url as string | null) ?? null,
    postsCount: (row.posts_count as string) ?? DEFAULT_PROFILE.postsCount,
    cutsCount: (row.cuts_count as string) ?? DEFAULT_PROFILE.cutsCount,
    rating: (row.rating as string) ?? DEFAULT_PROFILE.rating,
    phoneOfficial: (row.phone_official as string | null) ?? null,
    latitude: (row.latitude as number | null) ?? DEFAULT_PROFILE.latitude,
    longitude: (row.longitude as number | null) ?? DEFAULT_PROFILE.longitude,
    servicePrice: (row.service_price as string) ?? DEFAULT_PROFILE.servicePrice,
    serviceDurationMin:
      (row.service_duration_min as number) ?? DEFAULT_PROFILE.serviceDurationMin,
    serviceOpenHour:
      (row.service_open_hour as number) ?? DEFAULT_PROFILE.serviceOpenHour,
    serviceCloseHour:
      (row.service_close_hour as number) ?? DEFAULT_PROFILE.serviceCloseHour,
    serviceDays:
      (row.service_days as number[] | null) ?? DEFAULT_PROFILE.serviceDays,
    serviceBufferMin:
      (row.service_buffer_min as number) ?? DEFAULT_PROFILE.serviceBufferMin,
    aiGreeting: (row.ai_greeting as string) ?? DEFAULT_PROFILE.aiGreeting,
    apresentacao: (row.apresentacao as string) ?? (typeof localStorage !== "undefined" ? localStorage.getItem("chefe-apresentacao") ?? "" : ""),
    contasVinculadas: (row.contas_vinculadas as Profile["contasVinculadas"]) ?? {},
    servicosLista: (row.servicos_lista as ServicoProfissional[]) ?? [],
    mascote: (row.mascote as string) || "lobinho",
    operacao: (row.operacao as Profile["operacao"]) ?? { modalidade: "hibrido", prioridadePresencial: true, tom: "acolhedor" },
  };
}

function profilePatchToRow(p: Partial<Profile>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (p.username !== undefined) out.username = p.username;
  if (p.bio !== undefined) out.bio = p.bio;
  if (p.headline !== undefined) out.headline = p.headline;
  if (p.avatarUrl !== undefined) out.avatar_url = p.avatarUrl;
  if (p.workspacePhotoUrl !== undefined)
    out.workspace_photo_url = p.workspacePhotoUrl;
  if (p.postsCount !== undefined) out.posts_count = p.postsCount;
  if (p.cutsCount !== undefined) out.cuts_count = p.cutsCount;
  if (p.rating !== undefined) out.rating = p.rating;
  if (p.phoneOfficial !== undefined) out.phone_official = p.phoneOfficial;
  if (p.latitude !== undefined) out.latitude = p.latitude;
  if (p.longitude !== undefined) out.longitude = p.longitude;
  if (p.servicePrice !== undefined) out.service_price = p.servicePrice;
  if (p.serviceDurationMin !== undefined)
    out.service_duration_min = p.serviceDurationMin;
  if (p.serviceOpenHour !== undefined) out.service_open_hour = p.serviceOpenHour;
  if (p.serviceCloseHour !== undefined)
    out.service_close_hour = p.serviceCloseHour;
  if (p.serviceDays !== undefined) out.service_days = p.serviceDays;
  if (p.serviceBufferMin !== undefined)
    out.service_buffer_min = p.serviceBufferMin;
  if (p.aiGreeting !== undefined) out.ai_greeting = p.aiGreeting;
  if (p.brandName !== undefined) out.brand_name = p.brandName;
  if (p.brandLogoUrl !== undefined) out.brand_logo_url = p.brandLogoUrl;
  if (p.apresentacao !== undefined) out.apresentacao = p.apresentacao;
  if (p.contasVinculadas !== undefined) out.contas_vinculadas = p.contasVinculadas;
  if (p.servicosLista !== undefined) out.servicos_lista = p.servicosLista;
  if (p.mascote !== undefined) out.mascote = p.mascote;
  if (p.operacao !== undefined) out.operacao = p.operacao;
  return out;
}

export const useChefeStore = create<ChefeState>((set, get) => ({
  mainService: {
    name: "Corte CHEFE",
    price: "25,00",
    duration: "40 min",
    hours: "9h-20h",
  },
  updateMainService: (patch) =>
    set({ mainService: { ...get().mainService, ...patch } }),
  // ORDEM 76: nenhum serviço padrão. Sem cadastro salvo, a lista é vazia —
  // valor de exemplo nunca pode aparecer como serviço real (ORDEM 50).
  servicos: [],
  addServico: (novo) =>
    set({ servicos: [...get().servicos, { ...novo, id: crypto.randomUUID() }] }),
  updateServico: (id, patch) =>
    set({ servicos: get().servicos.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
  removeServico: (id) => set({ servicos: get().servicos.filter((x) => x.id !== id) }),
  status: "available",
  stage: 0,
  extraMinutes: 0,
  presencialCount: 0,
  pessoasNoSalao: 0,
  instrucoesDoChefe: "",

  distanceKm: null,
  latitude: null,
  longitude: null,
  endereco:
    "Rua Renato Russo, 100 - Bloco 7, AP 16 - CDHU / Jardim Santo André, Santo André - SP",

  profile: DEFAULT_PROFILE,
  queue: [],
  agenda: [],
  pendentes: [],
  portfolio: [],
  reviews: [],
  stories: [],
  highlights: [],
  highlightMedia: [],
  storyInteractions: [],

  setStatus: async (s) => {
    set({ status: s });
    await supabase.from("chefe_state").update({ status: s }).eq("id", 1);
  },

  setDistance: (km) => set({ distanceKm: km }),

  setPessoasNoSalao: async (n) => {
    const val = Math.max(0, n);
    set({ pessoasNoSalao: val });
    await supabase
      .from("chefe_status_salao")
      .upsert({ id: 1, pessoas_no_salao: val });
  },

  incPresencial: async () => {
    const next = get().presencialCount + 1;
    set({ presencialCount: next });
    await supabase.from("chefe_state").update({ presencial_count: next }).eq("id", 1);
  },
  decPresencial: async () => {
    const next = Math.max(0, get().presencialCount - 1);
    set({ presencialCount: next });
    await supabase.from("chefe_state").update({ presencial_count: next }).eq("id", 1);
  },

  startCut: async () => {
    const next = Math.max(get().stage, 2);
    const { data, error } = await supabase
      .from("chefe_state")
      .update({ stage: next })
      .eq("id", 1)
      .select("id");
    if (error || !data?.length) return false;
    set({ stage: next });
    return true;
  },
  completeAndNext: async () => {
    const q = get().queue;
    if (q.length > 0) {
      const { error } = await supabase.from("chefe_queue").delete().eq("id", q[0].id);
      if (error) return false;
    }
    const { data, error } = await supabase
      .from("chefe_state")
      .update({ stage: 0, extra_minutes: 0 })
      .eq("id", 1)
      .select("id");
    if (error || !data?.length) return false;
    set({ stage: 0, extraMinutes: 0 });
    return true;
  },
  addTenMinutes: async () => {
    const next = get().extraMinutes + 10;
    set({ extraMinutes: next });
    await supabase.from("chefe_state").update({ extra_minutes: next }).eq("id", 1);
  },
  resetDemo: async () => {
    set({ stage: 0, extraMinutes: 0, presencialCount: 0, pessoasNoSalao: 0 });
    await Promise.all([
      supabase
        .from("chefe_state")
        .update({ stage: 0, extra_minutes: 0, presencial_count: 0 })
        .eq("id", 1),
      supabase
        .from("chefe_status_salao")
        .upsert({ id: 1, pessoas_no_salao: 0 }),
      supabase.from("chefe_queue").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
    ]);
  },

  addToQueue: async (name, phone) => {
    const position = (get().queue.at(-1)?.position ?? 0) + 1;
    await supabase
      .from("chefe_queue")
      .insert({ name, phone: phone ?? null, position });
  },
  removeClient: async (id) => {
    await supabase.from("chefe_queue").delete().eq("id", id);
  },
  reorderQueue: async (ids) => {
    // Optimistic local reorder
    const map = new Map(get().queue.map((c) => [c.id, c]));
    const next = ids
      .map((id, i) => {
        const c = map.get(id);
        return c ? { ...c, position: i + 1 } : null;
      })
      .filter((x): x is QueueClient => x !== null);
    set({ queue: next });
    await Promise.all(
      next.map((c) =>
        supabase.from("chefe_queue").update({ position: c.position }).eq("id", c.id),
      ),
    );
  },

  aceitarPendente: async (id) => {
    if (aceitesEmCurso.has(id)) return false;
    const p = get().pendentes.find((x) => x.id === id);
    if (!p) return false;
    aceitesEmCurso.add(id);
    try {
      const position = (get().queue.at(-1)?.position ?? 0) + 1;
      const { error } = await supabase.from("chefe_queue").insert({
        name: p.name,
        phone: p.phone || null,
        referencia: p.referencia,
        perfil: p.perfil,
        qtd: p.qtd,
        position,
      });
      // Só remove o pendente se a entrada na fila foi aceita de verdade;
      // erro aqui mantém a solicitação visível no painel, sem sumir.
      if (error) return false;
      const { data: removido, error: erroRemocao } = await supabase
        .from("chefe_pendentes").delete().eq("id", id).select("id");
      // Entrou na fila mas o pendente não saiu: declarar falha parcial,
      // nunca sucesso limpo (risco de aceite duplicado fica visível).
      return !erroRemocao && (removido?.length ?? 0) > 0;
    } finally {
      aceitesEmCurso.delete(id);
    }
  },
  recusarPendente: async (id) => {
    // chefe_pendentes não tem coluna de estado: recusar ainda apaga o
    // registro. Estado "recusado" visível exige migração no ambiente
    // isolado — não inventar aqui. Só declarar sucesso com linha removida.
    const { data, error } = await supabase
      .from("chefe_pendentes").delete().eq("id", id).select("id");
    return !error && (data?.length ?? 0) > 0;
  },

  pedirEncaixe: async ({ name, referencia }) => {
    if (encaixeDuplicado(get().pendentes, name, referencia)) return null;
    const { data, error } = await supabase
      .from("chefe_pendentes")
      .insert({ name, phone: "", referencia, perfil: "encaixe", qtd: 1 })
      .select("id,name,phone,referencia,perfil,qtd")
      .maybeSingle();
    if (error || !data) return null;
    return data as Pendente;
  },

  bookAgenda: async ({ name, phone, scheduledAt }) => {
    // ORDEM 61: a guarda vive no motor (store), não só na tela — qualquer
    // entrada (vitrine, assistente) passa pela mesma checagem de conflito
    // e duplicidade contra a agenda real já carregada.
    const dur = get().profile.serviceDurationMin || 40;
    if (solicitacaoDuplicada(get().agenda, phone, scheduledAt.getTime())) return null;
    if (conflitoAgenda(get().agenda, scheduledAt.getTime(), dur)) return null;
    // ORDEM 124: quando a constraint do banco existir, violacao de exclusao
    // (23P01) chega como erro no insert abaixo e vira null = conflito p/ UI,
    // nunca sucesso. Resultado estruturado completo via RPC preparada.
    const iso = scheduledAt.toISOString();
    const { data, error } = await supabase
      .from("chefe_agenda")
      .insert({ name, phone, scheduled_at: iso, status: "pendente" })
      .select("id,name,phone,scheduled_at,status,notified_leave")
      .maybeSingle();
    if (error || !data) return null;
    return mapAgenda(data);
  },
  cancelAgenda: async (id) => {
    // ORDEM 66: cancelar não apaga mais o registro — vira estado
    // "cancelado" (pendente/confirmado -> cancelado), libera a
    // capacidade e continua visível para cliente e painel.
    const item = get().agenda.find((a) => a.id === id);
    if (item && !transicaoValida(item.status, "cancelado")) return false;
    const { data, error } = await supabase
      .from("chefe_agenda")
      .update({ status: "cancelado" })
      .eq("id", id)
      .in("status", ["pendente", "confirmado"])
      .select("id");
    return !error && (data?.length ?? 0) > 0;
  },
  confirmAgenda: async (id) => {
    const dur = get().profile.serviceDurationMin || 40;
    if (!podeConfirmar(get().agenda, id, dur).ok) return false;
    // ORDEM 123: reverifica disponibilidade contra o banco no ato da
    // gravação (store pode estar atrasado); update condicionado a
    // status='pendente' impede confirmação duplicada concorrente.
    const { data: frescos, error: erroLeitura } = await supabase
      .from("chefe_agenda")
      .select("id,name,phone,scheduled_at,status,notified_leave");
    if (erroLeitura || !frescos) return false;
    if (!podeConfirmar(frescos.map(mapAgenda), id, dur).ok) return false;
    const { data, error } = await supabase
      .from("chefe_agenda")
      .update({ status: "confirmado" })
      .eq("id", id)
      .eq("status", "pendente")
      .select("id");
    return !error && (data?.length ?? 0) > 0;
  },
  markAgendaNotified: async (id) => {
    await supabase.from("chefe_agenda").update({ notified_leave: true }).eq("id", id);
  },

  updateProfile: async (patch) => {
    const origem = { ...get().profile.origemSalva };
    if (patch.brandName !== undefined) origem.marca = true;
    if (patch.brandLogoUrl !== undefined) origem.logo = Boolean(patch.brandLogoUrl);
    if (patch.mascote !== undefined) origem.avatar = true;
    if (patch.apresentacao !== undefined || patch.headline !== undefined) origem.apresentacao = true;
    if (patch.phoneOfficial !== undefined) origem.contato = Boolean(patch.phoneOfficial);
    if (patch.latitude !== undefined || patch.longitude !== undefined) origem.localizacao = true;
    if (patch.contasVinculadas !== undefined) origem.redes = Boolean(patch.contasVinculadas.instagram || patch.contasVinculadas.tiktok || patch.contasVinculadas.x);
    if (patch.servicosLista !== undefined) origem.servicos = patch.servicosLista.length > 0;
    if (patch.serviceDays !== undefined || patch.serviceOpenHour !== undefined || patch.serviceCloseHour !== undefined) origem.expediente = true;
    set({ profile: { ...get().profile, ...patch, origemSalva: origem } });
    const row = profilePatchToRow(patch);
    if (Object.keys(row).length === 0) return true;
    const { error } = await supabase.from("chefe_profile").upsert({ id: 1, ...row });
    if (!error) return true;
    // ORDEM 76: o fallback legado NÃO grava servicos_lista (nem marca, logo,
    // apresentação, contas, mascote, operação). Se o patch pedia um desses
    // campos, o salvamento falhou de verdade — retornar false em vez de
    // deixar a interface anunciar sucesso sem persistência.
    const camposNovos = ["brand_name", "brand_logo_url", "apresentacao", "contas_vinculadas", "servicos_lista", "mascote", "operacao"];
    const pediuCampoNovo = camposNovos.some((c) => c in row);
    const legacy = { ...row };
    for (const c of camposNovos) delete legacy[c];
    let legadoOk = true;
    if (Object.keys(legacy).length) {
      const { error: erroLegado } = await supabase.from("chefe_profile").upsert({ id: 1, ...legacy });
      legadoOk = !erroLegado;
    }
    return legadoOk && !pediuCampoNovo;
  },

  saveReview: async (r) => {
    if (r.id) {
      await supabase
        .from("chefe_reviews")
        .update({
          name: r.name,
          rating: r.rating,
          comment: r.comment,
          position: r.position,
        })
        .eq("id", r.id);
    } else {
      await supabase.from("chefe_reviews").insert({
        name: r.name,
        rating: r.rating,
        comment: r.comment,
        position: r.position,
      });
    }
  },
  deleteReview: async (id) => {
    await supabase.from("chefe_reviews").delete().eq("id", id);
  },

  uploadPortfolio: async (file) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `portfolio/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw upErr;
    const { data: signed } = await supabase.storage
      .from("chefe-media")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    const mediaType = file.type.startsWith("video/") ? "video" : "image";
    const position = (get().portfolio.at(-1)?.position ?? 0) + 1;
    await supabase.from("chefe_portfolio").insert({
      url: signed?.signedUrl ?? "",
      media_type: mediaType,
      storage_path: path,
      position,
    });
  },
  deletePortfolio: async (id, storagePath) => {
    await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    await supabase.from("chefe_portfolio").delete().eq("id", id);
  },

  uploadStory: async (file, caption) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `stories/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw upErr;
    const { data: signed } = await supabase.storage
      .from("chefe-media")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    const mediaType = file.type.startsWith("video/") ? "video" : "image";
    await supabase.from("chefe_stories").insert({
      media_url: signed?.signedUrl ?? "",
      media_type: mediaType,
      storage_path: path,
      caption: caption ?? null,
    });
  },
  deleteStory: async (id, storagePath) => {
    if (storagePath) {
      await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    }
    await supabase.from("chefe_stories").delete().eq("id", id);
  },
  saveHighlight: async (h) => {
    if (h.id) {
      await supabase
        .from("chefe_highlights")
        .update({
          title: h.title,
          cover_image: h.coverImage,
          story_ids: h.storyIds,
          order_index: h.orderIndex,
        })
        .eq("id", h.id);
    } else {
      await supabase.from("chefe_highlights").insert({
        title: h.title,
        cover_image: h.coverImage,
        story_ids: h.storyIds,
        order_index: h.orderIndex,
      });
    }
  },
  deleteHighlight: async (id) => {
    await supabase.from("chefe_highlights").delete().eq("id", id);
  },

  createHighlight: async (title) => {
    const { data } = await supabase
      .from("chefe_highlights")
      .insert({
        title: title ?? "",
        cover_image: null,
        story_ids: [],
        order_index: get().highlights.length,
      })
      .select("id")
      .maybeSingle();
    await get().hydrate();
    return data?.id ?? null;
  },

  uploadHighlightMedia: async (highlightId, file) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `highlights/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw upErr;
    const { data: signed } = await supabase.storage
      .from("chefe-media")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    const mediaType = file.type.startsWith("video/") ? "video" : "image";
    const position =
      get().highlightMedia.filter((m) => m.highlightId === highlightId).length + 1;
    await supabase.from("chefe_highlight_media").insert({
      highlight_id: highlightId,
      url: signed?.signedUrl ?? "",
      media_type: mediaType,
      storage_path: path,
      position,
    });
    await get().hydrate();
  },

  deleteHighlightMedia: async (id, storagePath) => {
    if (storagePath) {
      await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    }
    await supabase.from("chefe_highlight_media").delete().eq("id", id);
    await get().hydrate();
  },

  uploadHighlightCover: async (highlightId, file) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `highlights/cover-${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw upErr;
    const { data: signed } = await supabase.storage
      .from("chefe-media")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    await supabase
      .from("chefe_highlights")
      .update({ cover_image: signed?.signedUrl ?? null })
      .eq("id", highlightId);
    await get().hydrate();
  },

  // Registra interações com stories (likes, ratings, comments)
  recordStoryInteraction: (storyId, type, value) => {
    const interaction: StoryInteraction = {
      id: crypto.randomUUID(),
      storyId,
      type,
      value,
      timestamp: Date.now(),
    };
    set((state) => ({
      storyInteractions: [...state.storyInteractions, interaction],
    }));
    const cliente = typeof localStorage !== "undefined" ? localStorage.getItem("chefe-cliente-nome") : null;
    void supabase.from("chefe_story_interactions").insert({ story_id: storyId, cliente, tipo: type, valor: String(value) });
  },

  syncConectado: false,
  ultimaSync: null,
  hydrate: async () => {
    // ORDEM 121: eventos fora de ordem não sobrescrevem estado mais novo.
    const seq = ++hydrateSeq;
    const [state, profile, queue, agenda, pendentes, portfolio, reviews, salao, stories, highlights] =
      await Promise.all([
        supabase.from("chefe_state").select("*").eq("id", 1).maybeSingle(),
        supabase.from("chefe_profile").select("*").eq("id", 1).maybeSingle(),
        supabase.from("chefe_queue").select("id,name,phone,position").order("position"),
        supabase
          .from("chefe_agenda")
          .select("id,name,phone,scheduled_at,status,notified_leave")
          .order("scheduled_at"),
        supabase
          .from("chefe_pendentes")
          .select("id,name,phone,referencia,perfil,qtd")
          .order("created_at", { ascending: false }),
        supabase
          .from("chefe_portfolio")
          .select("id,url,media_type,storage_path,position")
          .order("position"),
        supabase
          .from("chefe_reviews")
          .select("id,name,rating,comment,position")
          .order("position"),
        supabase
          .from("chefe_status_salao")
          .select("pessoas_no_salao")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("chefe_stories")
          .select("id,media_url,media_type,storage_path,caption,created_at,expires_at")
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false }),
        supabase
          .from("chefe_highlights")
          .select("id,title,cover_image,story_ids,order_index")
          .order("order_index"),
      ]);

    const { data: hlMedia } = await supabase
      .from("chefe_highlight_media")
      .select("id,highlight_id,url,media_type,storage_path,position")
      .order("position");

    const s = state.data;
    if (seq !== hydrateSeq) return;
    set({
      status: ((s?.status as ChefeStatus) ?? "available") as ChefeStatus,
      stage: s?.stage ?? 0,
      extraMinutes: s?.extra_minutes ?? 0,
      presencialCount: s?.presencial_count ?? 0,
      instrucoesDoChefe: s?.instrucoes_do_chefe ?? "",
      pessoasNoSalao: salao.data?.pessoas_no_salao ?? 0,
      profile: mapProfile(profile.data as Record<string, unknown> | null),
      // ORDEM 76: servicos_lista é a única fonte; vazia continua vazia.
      servicos: mapProfile(profile.data as Record<string, unknown> | null).servicosLista,
      queue: (queue.data ?? []).map(mapQueue),
      agenda: (agenda.data ?? []).map(mapAgenda),
      pendentes: (pendentes.data ?? []) as Pendente[],
      portfolio: (portfolio.data ?? []).map(mapPortfolio),
      reviews: (reviews.data ?? []) as Review[],
      stories: (stories.data ?? []).map((r) => ({
        id: r.id,
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        storagePath: r.storage_path,
        caption: r.caption,
        createdAt: new Date(r.created_at).getTime(),
        expiresAt: new Date(r.expires_at).getTime(),
      })),
      highlights: (highlights.data ?? []).map((r) => ({
        id: r.id,
        title: r.title ?? "",
        coverImage: r.cover_image,
        storyIds: (r.story_ids ?? []) as string[],
        orderIndex: r.order_index,
      })),
      highlightMedia: (hlMedia ?? []).map((r) => ({
        id: r.id,
        highlightId: r.highlight_id,
        url: r.url,
        mediaType: r.media_type === "video" ? ("video" as const) : ("image" as const),
        storagePath: r.storage_path,
        position: r.position,
      })),
    });
  },

  subscribe: () => {
    const ch = supabase
      .channel("chefe-store-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_state" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_profile" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_queue" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_agenda" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_pendentes" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_portfolio" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_reviews" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_status_salao" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_stories" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_highlights" },
        () => get().hydrate(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chefe_highlight_media" },
        () => get().hydrate(),
      )
      .subscribe((status) => {
        set({ syncConectado: status === "SUBSCRIBED", ultimaSync: Date.now() });
      });
    return () => {
      supabase.removeChannel(ch);
    };
  },
}));
