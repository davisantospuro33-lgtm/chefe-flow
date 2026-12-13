import type { Permission } from "./identity";

/**
 * Mapa de autorização das server functions — ORDEM 16 (§6).
 *
 * Cada server function da aplicação tem uma linha aqui: quem é o ator,
 * como autentica, o que autoriza HOJE e qual permissão de membership
 * ela exigirá quando a identidade existir. O teste
 * `server-function-authorization.test.ts` varre os arquivos
 * `*.functions.ts` e falha se alguma função exportada não estiver
 * neste mapa — função nova sem classificação não entra.
 *
 * Estados:
 * - `public`: pública por desenho (validação + rate limit). Não é
 *   descuido: é a entrada do cliente (check-in, inscrição push,
 *   resolução de mídia pública, atendente).
 * - `dual-session-singleton`: JWT + PIN no servidor, alvo singleton.
 *   Temporário e declarado — NÃO é autorização por profissional.
 * - `blocked`: FEATURE_DISABLED até membership + propriedade + A/B.
 * - `platform-owner`: só o dono da plataforma (variável no servidor).
 * - `identity`: resolve membership a partir da sessão (NOT_CONFIGURED
 *   até a migration de identidade ser aplicada).
 * - `auth-flow`: fluxo de autenticação em si (PIN legado).
 *
 * PLATFORM_OWNER ≠ PROFESSIONAL_OWNER: nenhuma linha concede operação
 * de negócio ao dono da plataforma, e nenhuma linha de negócio concede
 * o Laboratório. O Laboratório e a simulação local não têm server
 * function de escrita — simulação não produz efeito real.
 */

export type ServerFunctionState =
  | "public"
  | "dual-session-singleton"
  | "blocked"
  | "platform-owner"
  | "identity"
  | "auth-flow";

export interface ServerFunctionAuthorization {
  name: string;
  file: string;
  actor: string;
  authentication: string;
  authorization: string;
  state: ServerFunctionState;
  /** Permissão de membership exigida no futuro; null = não é operação
   * de negócio de um profissional. */
  membershipPermission: Permission | null;
}

const DUAL = "JWT (requireSupabaseAuth) + sessão PIN no servidor";
const DUAL_AUTH =
  "Alvo singleton fixo no servidor; residual declarado: não prova vínculo com o profissional";
const BLOCKED_AUTH = "Bloqueada: exige membership + propriedade do recurso + testes A/B";
const PUBLIC_AUTH = "Pública por desenho: validação Zod + rate limit por IP";

export const SERVER_FUNCTION_AUTHORIZATION: ServerFunctionAuthorization[] = [
  // --- Cliente público -------------------------------------------------
  {
    name: "atendentePublicaChat",
    file: "atendente-publica.functions.ts",
    actor: "visitante/cliente",
    authentication: "nenhuma (pública)",
    authorization: PUBLIC_AUTH + "; contexto minimizado, sem nomes de clientes",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "addQueueEntry",
    file: "client-checkin.functions.ts",
    actor: "cliente",
    authentication: "nenhuma (pública)",
    authorization: PUBLIC_AUTH + "; destino singleton; RPC transacional candidato",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "requestFitIn",
    file: "client-checkin.functions.ts",
    actor: "cliente",
    authentication: "nenhuma (pública)",
    authorization: PUBLIC_AUTH + "; destino singleton",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "bookAgendaEntry",
    file: "client-checkin.functions.ts",
    actor: "cliente",
    authentication: "nenhuma (pública)",
    authorization: PUBLIC_AUTH + "; fuso oficial do estabelecimento; destino singleton",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "resolveMediaUrls",
    file: "panel-operations.functions.ts",
    actor: "visitante/cliente",
    authentication: "nenhuma (pública)",
    authorization: "Só pasta classificada pública; TTL 1 h; rate limit por IP",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "subscribePush",
    file: "panel-operations.functions.ts",
    actor: "cliente (próprio dispositivo)",
    authentication: "nenhuma (pública)",
    authorization: PUBLIC_AUTH + "; cliente não escolhe associação",
    state: "public",
    membershipPermission: null,
  },
  {
    name: "quick-reply (rota)",
    file: "routes/api/public/quick-reply.ts",
    actor: "remetente externo",
    authentication: "nenhuma (pública)",
    authorization: "Zod + rate limit 5/min/IP; payload mínimo action/tag/ts",
    state: "public",
    membershipPermission: null,
  },

  // --- Plataforma / identidade / auth ----------------------------------
  {
    name: "getCeoAccess",
    file: "ceo.functions.ts",
    actor: "dono da plataforma",
    authentication: "JWT (requireSupabaseAuth)",
    authorization: "userId comparado no servidor com a variável do proprietário",
    state: "platform-owner",
    membershipPermission: null,
  },
  {
    name: "getMyAccessContext",
    file: "identity.functions.ts",
    actor: "usuário autenticado",
    authentication: "JWT (requireSupabaseAuth)",
    authorization: "Memberships resolvidas no servidor; NOT_CONFIGURED sem a migration",
    state: "identity",
    membershipPermission: null,
  },
  {
    name: "switchProfessional",
    file: "identity.functions.ts",
    actor: "usuário autenticado",
    authentication: "JWT (requireSupabaseAuth)",
    authorization: "professionalId validado contra as memberships do próprio usuário",
    state: "identity",
    membershipPermission: null,
  },
  {
    name: "chefeLogin",
    file: "chefe-auth.functions.ts",
    actor: "profissional (legado)",
    authentication: "PIN legado conferido no servidor",
    authorization: "Emite sessão PIN (HMAC só-expiração) — dívida V-01/V-02",
    state: "auth-flow",
    membershipPermission: null,
  },
  {
    name: "chefeLogout",
    file: "chefe-auth.functions.ts",
    actor: "profissional (legado)",
    authentication: "cookie de sessão PIN",
    authorization: "Limpa o cookie; sem revogação server-side (residual)",
    state: "auth-flow",
    membershipPermission: null,
  },
  {
    name: "chefeCheckSession",
    file: "chefe-auth.functions.ts",
    actor: "profissional (legado)",
    authentication: "cookie de sessão PIN",
    authorization: "Só informa validade da sessão PIN",
    state: "auth-flow",
    membershipPermission: null,
  },
  {
    name: "requestDemoReset",
    file: "demo-reset.functions.ts",
    actor: "operador da demo",
    authentication: DUAL,
    authorization: "Confirmação explícita + bloqueio em produção no servidor",
    state: "dual-session-singleton",
    membershipPermission: null,
  },

  // --- Painel singleton temporário (dupla sessão) ----------------------
  ...(
    [
      ["setPanelStatus", "queue:operate"],
      ["setPessoasNoSalao", "queue:operate"],
      ["incPresencial", "queue:operate"],
      ["decPresencial", "queue:operate"],
      ["startCut", "queue:operate"],
      ["addTenMinutes", "queue:operate"],
      ["reorderQueue", "queue:operate"],
      ["confirmAgenda", "schedule:manage"],
      ["markAgendaNotified", "schedule:manage"],
      ["updateProfile", "settings:manage"],
      ["createHighlight", "content:manage"],
      ["requestMediaUpload", "content:manage"],
      ["registerMediaEntry", "content:manage"],
    ] as [string, Permission][]
  ).map(
    ([name, membershipPermission]): ServerFunctionAuthorization => ({
      name,
      file: "panel-operations.functions.ts",
      actor: "profissional (singleton)",
      authentication: DUAL,
      authorization: DUAL_AUTH,
      state: "dual-session-singleton",
      membershipPermission,
    }),
  ),

  // --- Bloqueadas até membership + propriedade + A/B --------------------
  ...(
    [
      ["removeQueueEntry", "operational-delete.functions.ts", "queue:operate"],
      ["cancelAgendaEntry", "operational-delete.functions.ts", "schedule:manage"],
      ["rejectPendingRequest", "operational-delete.functions.ts", "schedule:manage"],
      ["deleteReviewEntry", "operational-delete.functions.ts", "content:manage"],
      ["deletePortfolioEntry", "operational-delete.functions.ts", "content:manage"],
      ["deleteStoryEntry", "operational-delete.functions.ts", "content:manage"],
      ["deleteHighlightEntry", "operational-delete.functions.ts", "content:manage"],
      ["deleteHighlightMediaEntry", "operational-delete.functions.ts", "content:manage"],
      ["completeAndNextRequest", "operational-delete.functions.ts", "queue:operate"],
      ["acceptPendingRequest", "pending-accept.functions.ts", "schedule:manage"],
      ["saveReviewRequest", "panel-operations.functions.ts", "content:manage"],
      ["saveHighlightRequest", "panel-operations.functions.ts", "content:manage"],
      ["configAssistantChat", "config-ai.functions.ts", "settings:manage"],
      ["translateDailyInstruction", "instruction-ai.functions.ts", "settings:manage"],
      ["broadcastPush", "push.functions.ts", "settings:manage"],
    ] as [string, string, Permission][]
  ).map(
    ([name, file, membershipPermission]): ServerFunctionAuthorization => ({
      name,
      file,
      actor: "profissional",
      authentication: "JWT (requireSupabaseAuth) — handler bloqueia antes de qualquer efeito",
      authorization: BLOCKED_AUTH,
      state: "blocked",
      membershipPermission,
    }),
  ),
];
