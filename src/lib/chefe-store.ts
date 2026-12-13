import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";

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

export interface Profile {
  username: string;
  bio: string;
  headline: string;
  avatarUrl: string | null;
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
}

export interface MainService {
  name: string;
  price: string;
  duration: string;
  hours: string;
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
  username: "Comando CHEFE",
  bio: "Barbearia de Alto Padrão · Atendimento Direto",
  headline: "CHEFE | Barbearia & Estilo",
  avatarUrl:
    "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=400&auto=format&fit=crop&q=80",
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
  distanceKm: number;
  latitude: number | null;
  longitude: number | null;
  endereco: string;

  // Dados
  profile: Profile;
  queue: QueueClient[];
  mainService: MainService;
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

  startCut: () => Promise<void>;
  completeAndNext: () => Promise<void>;
  addTenMinutes: () => Promise<void>;
  resetDemo: (opts: { confirmed: true }) => Promise<void>;

  addToQueue: (name: string, phone?: string) => Promise<void>;
  removeClient: (id: string) => Promise<void>;
  reorderQueue: (ids: string[]) => Promise<void>;

  aceitarPendente: (id: string) => Promise<void>;
  recusarPendente: (id: string) => Promise<void>;
  pedirEncaixe: (input: { name: string; referencia: string }) => Promise<Pendente | null>;

  bookAgenda: (input: {
    name: string;
    phone: string;
    scheduledAt: Date;
  }) => Promise<AgendaItem | null>;
  cancelAgenda: (id: string) => Promise<void>;
  confirmAgenda: (id: string) => Promise<void>;
  markAgendaNotified: (id: string) => Promise<void>;

  updateProfile: (patch: Partial<Profile>) => Promise<void>;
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
  return {
    username: (row.username as string) ?? DEFAULT_PROFILE.username,
    bio: (row.bio as string) ?? DEFAULT_PROFILE.bio,
    headline: (row.headline as string) ?? DEFAULT_PROFILE.headline,
    avatarUrl: (row.avatar_url as string | null) ?? DEFAULT_PROFILE.avatarUrl,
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
  };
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
  status: "available",
  stage: 0,
  extraMinutes: 0,
  presencialCount: 0,
  pessoasNoSalao: 0,
  instrucoesDoChefe: "",

  distanceKm: 0,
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
    // ORDEM 15 (§4): via servidor (dupla sessão + validação + alvo fixo
    // singleton id 1). O estado local só muda depois que o servidor
    // confirma — sem sucesso falso.
    const { setPanelStatus } = await import("@/lib/panel-operations.functions");
    const { status } = await setPanelStatus({ data: { status: s } });
    set({ status });
  },

  setDistance: (km) => set({ distanceKm: km }),

  setPessoasNoSalao: async (n) => {
    // ORDEM 15 (§4): via servidor. O clamp local preserva o UX (o botão
    // "-" em zero não vira erro); o servidor valida 0..500 de novo.
    const val = Math.max(0, n);
    const { setPessoasNoSalao: setPessoasNoSalaoFn } =
      await import("@/lib/panel-operations.functions");
    const { count } = await setPessoasNoSalaoFn({ data: { count: val } });
    set({ pessoasNoSalao: count });
  },

  incPresencial: async () => {
    // ORDEM 15 (§4): o servidor lê o valor atual e calcula o próximo —
    // o cliente nunca dita o novo contador.
    const { incPresencial: incPresencialFn } = await import("@/lib/panel-operations.functions");
    const { count } = await incPresencialFn();
    set({ presencialCount: count });
  },
  decPresencial: async () => {
    const { decPresencial: decPresencialFn } = await import("@/lib/panel-operations.functions");
    const { count } = await decPresencialFn();
    set({ presencialCount: count });
  },

  startCut: async () => {
    const { startCut: startCutFn } = await import("@/lib/panel-operations.functions");
    const { stage } = await startCutFn();
    set({ stage });
  },
  completeAndNext: async () => {
    // ORDEM 14 (§4): BLOQUEADO — a server function lança
    // FEATURE_DISABLED antes de qualquer escrita (o delete da fila e o
    // update do estado nunca acontecem enquanto bloqueado).
    const { completeAndNextRequest } = await import("@/lib/operational-delete.functions");
    await completeAndNextRequest();
    const q = get().queue;
    if (q.length > 0) {
      await supabase.from("chefe_queue").delete().eq("id", q[0].id);
    }
    set({ stage: 0, extraMinutes: 0 });
    await supabase
      .from("chefe_state")
      .update({ stage: 0, extra_minutes: 0 })
      .eq("id", 1);
  },
  addTenMinutes: async () => {
    const { addTenMinutes: addTenMinutesFn } = await import("@/lib/panel-operations.functions");
    const { extraMinutes } = await addTenMinutesFn();
    set({ extraMinutes });
  },
  resetDemo: async (opts: { confirmed: true }) => {
    // ORDEM 12 (§4, GATE 3): o reset NÃO escreve mais direto com a chave
    // anônima. A operação passa pelo servidor (requestDemoReset), que exige
    // sessão Supabase validada + sessão profissional PIN + confirmação +
    // ambiente não-produção. O estado local só é zerado depois que o
    // servidor confirma — sem execução parcial no cliente.
    const { canResetDemo } = await import("./reset-demo-guard");
    const check = canResetDemo({
      confirmed: opts?.confirmed === true,
      isProd: import.meta.env.PROD,
    });
    if (!check.allowed) throw new Error(check.reason);
    const { requestDemoReset } = await import("./demo-reset.functions");
    await requestDemoReset({ data: { confirmed: true } });
    set({ stage: 0, extraMinutes: 0, presencialCount: 0, pessoasNoSalao: 0 });
  },

  addToQueue: async (name, phone) => {
    // ORDEM 13 (§5): check-in via servidor (validação + rate limit).
    const { addQueueEntry } = await import("@/lib/client-checkin.functions");
    // ORDEM 16 (§4): chave de idempotência por ação do cliente.
    await addQueueEntry({
      data: { name, phone: phone ?? null, idempotencyKey: crypto.randomUUID() },
    });
  },
  removeClient: async (id) => {
    // ORDEM 14 (§3): BLOQUEADA — a server function lança FEATURE_DISABLED
    // até a identidade por profissional existir. O erro propaga para o
    // chamador, que mostra o bloqueio (sem toast de sucesso falso).
    const { removeQueueEntry } = await import("@/lib/operational-delete.functions");
    await removeQueueEntry({ data: { id } });
  },
  reorderQueue: async (ids) => {
    // ORDEM 15 (§4): o servidor valida que o conjunto é exatamente a fila
    // atual (sem dropar, duplicar ou injetar) e aplica as posições. O
    // estado local só muda depois que o servidor confirma.
    const map = new Map(get().queue.map((c) => [c.id, c]));
    const next = ids
      .map((id, i) => {
        const c = map.get(id);
        return c ? { ...c, position: i + 1 } : null;
      })
      .filter((x): x is QueueClient => x !== null);
    const { reorderQueue: reorderQueueFn } = await import("@/lib/panel-operations.functions");
    await reorderQueueFn({ data: { ids } });
    set({ queue: next });
  },

  aceitarPendente: async (id) => {
    // ORDEM 14 (§4): BLOQUEADO — o fluxo legado fazia insert + delete
    // direto com a chave anônima. A server function lança
    // FEATURE_DISABLED até a identidade por profissional existir.
    const p = get().pendentes.find((x) => x.id === id);
    if (!p) return;
    const { acceptPendingRequest } = await import("@/lib/pending-accept.functions");
    await acceptPendingRequest({ data: { id } });
  },
  recusarPendente: async (id) => {
    // ORDEM 14 (§3): BLOQUEADA — a server function lança FEATURE_DISABLED
    // até a identidade por profissional existir.
    const { rejectPendingRequest } = await import("@/lib/operational-delete.functions");
    await rejectPendingRequest({ data: { id } });
  },

  pedirEncaixe: async ({ name, referencia }) => {
    // ORDEM 13 (§5): check-in via servidor (validação + rate limit).
    // Contrato preservado: falha retorna null (o chamador já trata).
    try {
      const { requestFitIn } = await import("@/lib/client-checkin.functions");
      const row = await requestFitIn({
        data: { name, referencia, idempotencyKey: crypto.randomUUID() },
      });
      return row as Pendente;
    } catch {
      return null;
    }
  },

  bookAgenda: async ({ name, phone, scheduledAt }) => {
    // ORDEM 13 (§5): check-in via servidor (validação + rate limit).
    // Contrato preservado: falha retorna null (o chamador já trata).
    try {
      const { bookAgendaEntry } = await import("@/lib/client-checkin.functions");
      const row = await bookAgendaEntry({
        data: {
          name,
          phone,
          scheduledAt: scheduledAt.toISOString(),
          idempotencyKey: crypto.randomUUID(),
        },
      });
      return mapAgenda(row);
    } catch {
      return null;
    }
  },
  cancelAgenda: async (id) => {
    // ORDEM 14 (§3): BLOQUEADA — a server function lança FEATURE_DISABLED
    // até a identidade por profissional existir.
    const { cancelAgendaEntry } = await import("@/lib/operational-delete.functions");
    await cancelAgendaEntry({ data: { id } });
  },
  confirmAgenda: async (id) => {
    // ORDEM 15 (§4): via servidor (a linha precisa existir; sem ela, erro
    // explícito em vez de update silencioso em 0 linhas).
    const { confirmAgenda: confirmAgendaFn } = await import("@/lib/panel-operations.functions");
    await confirmAgendaFn({ data: { id } });
  },
  markAgendaNotified: async (id) => {
    const { markAgendaNotified: markAgendaNotifiedFn } =
      await import("@/lib/panel-operations.functions");
    await markAgendaNotifiedFn({ data: { id } });
  },

  updateProfile: async (patch) => {
    // ORDEM 15 (§4): via servidor (validação Zod por campo + alvo fixo
    // singleton id 1). O estado local só muda depois que o servidor
    // confirma — sem sucesso falso.
    const { updateProfile: updateProfileFn } = await import("@/lib/panel-operations.functions");
    await updateProfileFn({ data: patch });
    set({ profile: { ...get().profile, ...patch } });
  },

  saveReview: async (r) => {
    // ORDEM 15 (§4): BLOQUEADA — sem chamador na aplicação; a escrita
    // direta permitia avaliações falsas pelo console. A server function
    // lança FEATURE_DISABLED.
    const { saveReviewRequest } = await import("@/lib/panel-operations.functions");
    await saveReviewRequest({ data: r });
  },
  deleteReview: async (id) => {
    // ORDEM 14 (§3): BLOQUEADA — a server function lança FEATURE_DISABLED
    // até a identidade por profissional existir.
    const { deleteReviewEntry } = await import("@/lib/operational-delete.functions");
    await deleteReviewEntry({ data: { id } });
  },

  uploadPortfolio: async (file) => {
    // ORDEM 15 (§7): o servidor emite a URL assinada de upload (caminho
    // gerado no servidor, tipo/tamanho validados) e registra a linha. O
    // cliente só envia os bytes para a URL assinada.
    const { requestMediaUpload, registerMediaEntry } =
      await import("@/lib/panel-operations.functions");
    const { mediaExtFromFilename } = await import("@/lib/panel-operations");
    const ext = mediaExtFromFilename(file.name);
    if (!ext) throw new Error("tipo de arquivo não suportado.");
    const { storagePath, token } = await requestMediaUpload({
      data: { folder: "portfolio", ext, contentType: file.type, sizeBytes: file.size },
    });
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .uploadToSignedUrl(storagePath, token, file, { contentType: file.type });
    if (upErr) throw upErr;
    await registerMediaEntry({ data: { kind: "portfolio", storagePath } });
  },
  deletePortfolio: async (id, storagePath) => {
    // ORDEM 14 (§4): BLOQUEADO — a server function lança
    // FEATURE_DISABLED antes de qualquer escrita.
    const { deletePortfolioEntry } = await import("@/lib/operational-delete.functions");
    await deletePortfolioEntry({ data: { id } });
    await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    await supabase.from("chefe_portfolio").delete().eq("id", id);
  },

  uploadStory: async (file, caption) => {
    // ORDEM 15 (§7): upload via URL assinada emitida pelo servidor.
    const { requestMediaUpload, registerMediaEntry } =
      await import("@/lib/panel-operations.functions");
    const { mediaExtFromFilename } = await import("@/lib/panel-operations");
    const ext = mediaExtFromFilename(file.name);
    if (!ext) throw new Error("tipo de arquivo não suportado.");
    const { storagePath, token } = await requestMediaUpload({
      data: { folder: "stories", ext, contentType: file.type, sizeBytes: file.size },
    });
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .uploadToSignedUrl(storagePath, token, file, { contentType: file.type });
    if (upErr) throw upErr;
    await registerMediaEntry({
      data: { kind: "story", storagePath, caption: caption ?? null },
    });
  },
  deleteStory: async (id, storagePath) => {
    // ORDEM 14 (§4): BLOQUEADO — a server function lança
    // FEATURE_DISABLED antes de qualquer escrita.
    const { deleteStoryEntry } = await import("@/lib/operational-delete.functions");
    await deleteStoryEntry({ data: { id } });
    if (storagePath) {
      await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    }
    await supabase.from("chefe_stories").delete().eq("id", id);
  },
  saveHighlight: async (h) => {
    // ORDEM 15 (§4): BLOQUEADA — sem chamador na aplicação. A server
    // function lança FEATURE_DISABLED.
    const { saveHighlightRequest } = await import("@/lib/panel-operations.functions");
    await saveHighlightRequest({ data: h });
  },
  deleteHighlight: async (id) => {
    // ORDEM 14 (§4): BLOQUEADO — a server function lança
    // FEATURE_DISABLED antes de qualquer escrita.
    const { deleteHighlightEntry } = await import("@/lib/operational-delete.functions");
    await deleteHighlightEntry({ data: { id } });
    await supabase.from("chefe_highlights").delete().eq("id", id);
  },

  createHighlight: async (title) => {
    // ORDEM 15 (§4): via servidor (o order_index é calculado no servidor
    // a partir da contagem atual).
    const { createHighlight: createHighlightFn } = await import("@/lib/panel-operations.functions");
    const { id } = await createHighlightFn({ data: { title: title ?? "" } });
    await get().hydrate();
    return id;
  },

  uploadHighlightMedia: async (highlightId, file) => {
    // ORDEM 15 (§7): upload via URL assinada emitida pelo servidor.
    const { requestMediaUpload, registerMediaEntry } =
      await import("@/lib/panel-operations.functions");
    const { mediaExtFromFilename } = await import("@/lib/panel-operations");
    const ext = mediaExtFromFilename(file.name);
    if (!ext) throw new Error("tipo de arquivo não suportado.");
    const { storagePath, token } = await requestMediaUpload({
      data: { folder: "highlights", ext, contentType: file.type, sizeBytes: file.size },
    });
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .uploadToSignedUrl(storagePath, token, file, { contentType: file.type });
    if (upErr) throw upErr;
    await registerMediaEntry({
      data: { kind: "highlight-media", storagePath, highlightId },
    });
    await get().hydrate();
  },

  deleteHighlightMedia: async (id, storagePath) => {
    // ORDEM 14 (§4): BLOQUEADO — a server function lança
    // FEATURE_DISABLED antes de qualquer escrita.
    const { deleteHighlightMediaEntry } = await import("@/lib/operational-delete.functions");
    await deleteHighlightMediaEntry({ data: { id } });
    if (storagePath) {
      await supabase.storage.from("chefe-media").remove([storagePath]).catch(() => {});
    }
    await supabase.from("chefe_highlight_media").delete().eq("id", id);
    await get().hydrate();
  },

  uploadHighlightCover: async (highlightId, file) => {
    // ORDEM 15 (§7): upload via URL assinada emitida pelo servidor.
    const { requestMediaUpload, registerMediaEntry } =
      await import("@/lib/panel-operations.functions");
    const { mediaExtFromFilename } = await import("@/lib/panel-operations");
    const ext = mediaExtFromFilename(file.name);
    if (!ext) throw new Error("tipo de arquivo não suportado.");
    const { storagePath, token } = await requestMediaUpload({
      data: { folder: "highlights", ext, contentType: file.type, sizeBytes: file.size },
    });
    const { error: upErr } = await supabase.storage
      .from("chefe-media")
      .uploadToSignedUrl(storagePath, token, file, { contentType: file.type });
    if (upErr) throw upErr;
    await registerMediaEntry({
      data: { kind: "highlight-cover", storagePath, highlightId },
    });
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
  },

  hydrate: async () => {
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
    const mappedProfile = mapProfile(profile.data as Record<string, unknown> | null);
    const mappedPortfolio = (portfolio.data ?? []).map(mapPortfolio);
    const mappedStories = (stories.data ?? []).map((r) => ({
      id: r.id,
      mediaUrl: r.media_url,
      mediaType: r.media_type === "video" ? ("video" as const) : ("image" as const),
      storagePath: r.storage_path,
      caption: r.caption,
      createdAt: new Date(r.created_at).getTime(),
      expiresAt: new Date(r.expires_at).getTime(),
    }));
    const mappedHighlights = (highlights.data ?? []).map((r) => ({
      id: r.id,
      title: r.title ?? "",
      coverImage: r.cover_image,
      storyIds: (r.story_ids ?? []) as string[],
      orderIndex: r.order_index,
    }));
    const mappedHighlightMedia = (hlMedia ?? []).map((r) => ({
      id: r.id,
      highlightId: r.highlight_id,
      url: r.url,
      mediaType: r.media_type === "video" ? ("video" as const) : ("image" as const),
      storagePath: r.storage_path,
      position: r.position,
    }));

    // ORDEM 16 (§2): o banco guarda o caminho do objeto, não URL
    // assinada. A exibição resolve os caminhos públicos no servidor
    // (TTL curto, com cache). Linha legada com URL completa passa
    // intacta; falha de resolução mantém o valor armazenado.
    try {
      const { isMediaStoragePath } = await import("@/lib/panel-operations");
      const { resolveMediaPaths } = await import("@/lib/media-urls");
      const paths: string[] = [];
      const collect = (value: string | null | undefined) => {
        if (isMediaStoragePath(value)) paths.push(value);
      };
      collect(mappedProfile.avatarUrl);
      collect(mappedProfile.workspacePhotoUrl);
      for (const item of mappedPortfolio) collect(item.storagePath || item.url);
      for (const story of mappedStories) collect(story.storagePath || story.mediaUrl);
      for (const hl of mappedHighlights) collect(hl.coverImage);
      for (const media of mappedHighlightMedia) collect(media.storagePath || media.url);
      if (paths.length > 0) {
        const resolved = await resolveMediaPaths(paths);
        const swap = (pathValue: string | null | undefined, fallback: string | null) =>
          pathValue && resolved.has(pathValue) ? resolved.get(pathValue)! : fallback;
        mappedProfile.avatarUrl = swap(mappedProfile.avatarUrl, mappedProfile.avatarUrl);
        mappedProfile.workspacePhotoUrl = swap(
          mappedProfile.workspacePhotoUrl,
          mappedProfile.workspacePhotoUrl,
        );
        for (const item of mappedPortfolio) {
          item.url = swap(item.storagePath || item.url, item.url) ?? item.url;
        }
        for (const story of mappedStories) {
          story.mediaUrl = swap(story.storagePath || story.mediaUrl, story.mediaUrl) ?? story.mediaUrl;
        }
        for (const hl of mappedHighlights) hl.coverImage = swap(hl.coverImage, hl.coverImage);
        for (const media of mappedHighlightMedia) {
          media.url = swap(media.storagePath || media.url, media.url) ?? media.url;
        }
      }
    } catch {
      // Resolução é exibição, não operação: sem ela, a tela usa o valor
      // armazenado (URL legada funciona; caminho vira imagem quebrada).
    }

    set({
      status: ((s?.status as ChefeStatus) ?? "available") as ChefeStatus,
      stage: s?.stage ?? 0,
      extraMinutes: s?.extra_minutes ?? 0,
      presencialCount: s?.presencial_count ?? 0,
      instrucoesDoChefe: s?.instrucoes_do_chefe ?? "",
      pessoasNoSalao: salao.data?.pessoas_no_salao ?? 0,
      profile: mappedProfile,
      queue: (queue.data ?? []).map(mapQueue),
      agenda: (agenda.data ?? []).map(mapAgenda),
      pendentes: (pendentes.data ?? []) as Pendente[],
      portfolio: mappedPortfolio,
      reviews: (reviews.data ?? []) as Review[],
      stories: mappedStories,
      highlights: mappedHighlights,
      highlightMedia: mappedHighlightMedia,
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
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  },
}));
