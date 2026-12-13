# CEO CHEFE — MATRIZ DE SEGURANÇA OPERACIONAL

> **ORDEM 15 (§10) — 11/12/2026.** Uma linha por operação, com o estado
> **antes** e **depois** da ORDEM 15, a autorização real (não a imaginada),
> o risco residual e a dependência que falta. Esta matriz é a versão
> operacional de `docs/ADMIN_FUNCTIONS_MATRIX.md` (server functions) e
> `docs/DIRECT_WRITES_INVENTORY.md` (escritas do cliente) — use as três
> juntas. Nenhuma linha aqui fecha V-03/V-04: o RLS remoto continua
> aberto, e os bloqueios/migrações são **só no caminho da aplicação**.
>
> Legenda — Estado:
> - **SERVIDOR (dupla sessão)** — server function com `requireSupabaseAuth`
>   (JWT) + sessão PIN, validação Zod, alvo fixo no servidor. Não é
>   autorização por profissional (ver "Risco residual").
> - **SERVIDOR (público)** — server function pública por desenho, com
>   validação Zod + rate limit; sem sessão.
> - **BLOQUEADA** — lança `FEATURE_DISABLED` como primeira ação; o caminho
>   destrutivo foi removido do arquivo.
> - **ABERTA** — escrita direta com a chave anônima (só leituras restam
>   nesta categoria após a ORDEM 15).
>
> Matriz executável correspondente: `src/lib/authorization-matrix.test.ts`
> (papéis e separação de contextos), `src/lib/panel-operations.test.ts`
> (validação e migração do painel), `src/lib/checkin-integrity.test.ts`
> (check-ins), `src/lib/blocked-operations.test.ts` (bloqueios),
> `src/lib/operational-writes.test.ts` (esquemas e proteção estática).
>
> **Atualização ORDEM 16 (13/12/2026):** mídia classificada
> (público/privado) com o banco guardando **caminho**, não URL assinada
> de 5 anos (§2); fuso oficial do estabelecimento (§4); idempotência +
> RPC transacional candidato (§4); push público classificado sem
> associação escolhida pelo cliente (§5); registro executável de
> autorização de **todas** as server functions em
> `src/lib/server-function-authorization.ts` (função nova sem
> classificação falha o teste). Nenhuma operação bloqueada foi
> reativada; nenhuma migration foi aplicada.

---

## 1. Painel — operações do dia a dia (ORDEM 15 §4)

Todas migradas na ORDEM 15 de escrita direta com a chave anônima para
server functions em `src/lib/panel-operations.functions.ts`, com camada
de validação pura em `src/lib/panel-operations.ts`. Antes: qualquer pessoa
com a chave pública podia escrever. Depois: o servidor exige JWT válido
**e** sessão PIN, valida o payload com Zod (chaves desconhecidas
rejeitadas — o cliente não injeta `professional_id`/`id`), fixa o alvo
no servidor (singleton id 1 ou linha verificada antes da escrita),
computa contadores no servidor e registra auditoria best-effort.

| Operação | Experiência | Ator | Autenticação | Autorização | Profissional de destino | Recurso | Risco | Antes | Depois | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `setPanelStatus` (`setStatus`) | Painel | Profissional (painel) | JWT + PIN | **Dupla sessão** — não prova profissional | Singleton id 1 | `chefe_state.status` | Alterar o status de outro profissional (quando houver 2+) | Escrita direta anônima | SERVIDOR (dupla sessão) | `panel-operations.test.ts` (schema + estático) + `chefe-store.test.ts` (chamada + rejeição preserva estado) | Membership (B) para virar autorização por profissional |
| `setPessoasNoSalao` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_status_salao.pessoas_no_salao` | Alterar lotação alheia | Direta anônima | SERVIDOR (dupla sessão) | Idem (contagem retornada pelo servidor; negativo vira 0) | Membership (B) |
| `incPresencial` / `decPresencial` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_state.presencial_count` | Contador adulterado | Direta anônima | SERVIDOR (dupla sessão) — contador computado no servidor (dec não passa de 0) | Idem | Membership (B) |
| `startCut` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_state.stage` | Avançar atendimento alheio | Direta anônima | SERVIDOR (dupla sessão) — etapa `max(atual, 2)` no servidor | Idem | Membership (B) |
| `addTenMinutes` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_state.extra_minutes` | Estender atendimento alheio | Direta anônima | SERVIDOR (dupla sessão) — +10 no servidor | Idem | Membership (B) |
| `reorderQueue` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_queue.position` (N) | Reordenar fila alheia; conjunto trocado | Direta anônima | SERVIDOR (dupla sessão) — conjunto validado (`validateReorderSet`: mesmo tamanho, sem duplicata, sem id desconhecido) antes de qualquer escrita | Idem (rejeição preserva a ordem local) | Membership (B) + checagem de propriedade por linha |
| `confirmAgenda` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_agenda.status` | Confirmar agendamento alheio | Direta anônima | SERVIDOR (dupla sessão) — linha verificada antes (`reserva não encontrada` se inexistente) | Idem | Membership (B) + propriedade da reserva |
| `markAgendaNotified` | Painel (sistema) | Sistema (via painel) | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_agenda.notified_leave` | Marcar aviso falso | Direta anônima | SERVIDOR (dupla sessão) — idem | Idem | Membership (B) |
| `updateProfile` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_profile` (upsert) | Reescrever a identidade de outro profissional | Direta anônima | SERVIDOR (dupla sessão) — Zod por campo (limites de tamanho, latitude/longitude, `close > open`, dias 0–6 únicos) + mapa só para colunas reais | Idem (rejeição preserva o perfil local) | Membership (B) + `professional_id` |
| `createHighlight` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton id 1 | `chefe_highlights` | Criar destaque alheio | Direta anônima | SERVIDOR (dupla sessão) — `order_index` lido no servidor | Idem (retorna o id do servidor) | Membership (B) |

**Risco residual comum (declarado):** a dupla sessão prova que o
chamador é um usuário Auth **e** conhece o PIN compartilhado. Não prova
que ele é dono/manager/staff daquele profissional — porque não existe
membership, nem `professional_id` nas tabelas. Com dois profissionais,
esta camada não isola nada. A migração para membership é a pré-condição
da operação multi-profissional (ver `docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md` §5).

---

## 2. Painel — mídia (ORDEM 15 §7)

Uploads migrados de escrita direta para **URL assinada emitida pelo
servidor + registro no servidor**. O cliente nunca mais escolhe o path:
o servidor gera `pasta/<uuid>.<ext>`, valida tipo/tamanho/contentType e
emite a URL assinada; o cliente faz o upload com o token; o servidor
**verifica a existência do objeto** (`storage.list`) antes de registrar
a linha e insere/atualiza com dados computados no servidor.
**ORDEM 16 (§2):** todas as categorias atuais são **vitrine pública
intencional** (avatar, bancada, portfólio, stories, destaques, capas —
`MEDIA_VISIBILITY` em `panel-operations.ts`); o defeito corrigido foi o
mecanismo: o banco guardava URL assinada de **5 anos** (capability
irrevogável). Agora guarda o **caminho**; a leitura resolve no servidor
(`resolveMediaUrls`, pública só para pasta pública, TTL 1 h; privado —
quando existir — 5 min e nunca pela rota pública). Linhas legadas com
URL completa continuam exibindo até reescrita/reupload. Exclusões
**bloqueadas** (ORDEM 14 §4).

| Operação | Experiência | Ator | Autenticação | Autorização | Profissional de destino | Recurso | Risco | Antes | Depois | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `uploadPortfolio` | Painel | Profissional | JWT + PIN (emissão + registro) | Dupla sessão | Singleton (pasta `portfolio/`) | Storage `chefe-media` + `chefe_portfolio` | Upload arbitrário; registro de arquivo inexistente | Upload direto anônimo + insert direto | SERVIDOR (dupla sessão) — `requestMediaUpload` + `uploadToSignedUrl` + `registerMediaEntry` (posição `max+1` no servidor) | `panel-operations.test.ts` + `chefe-store.test.ts` (fluxo em 3 passos, args exatos; tipo não suportado rejeitado antes de pedir upload) | Membership (B) + path por profissional |
| `uploadStory` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton (pasta `stories/`) | Storage + `chefe_stories` | Idem | Direta anônima | SERVIDOR (dupla sessão) | Idem | Idem |
| `uploadHighlightMedia` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton (pasta `highlights/`) | Storage + `chefe_highlight_media` | Idem; mídia órfã sem destaque | Direta anônima | SERVIDOR (dupla sessão) — destaque verificado antes do registro; posição por destaque no servidor | Idem | Idem |
| `uploadHighlightCover` | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton (pasta `highlights/`) | Storage + `chefe_highlights.cover_image` | Troca de capa alheia | Direta anônima | SERVIDOR (dupla sessão) — destaque verificado antes | Idem | Idem |
| Avatar do perfil (`onAvatarChange`) | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton (pasta `avatar/`) | Storage + `chefe_profile.avatar_url` (caminho) | Troca de avatar alheio | Upload direto anônimo em `painel/index.tsx` | SERVIDOR (dupla sessão) + `hydrate()` após confirmação | Cobertura via fluxo de mídia (mesma server fn) | Idem |
| `resolveMediaUrls` (leitura) | Vitrine + painel | Visitante | Nenhuma (pública) | Só pasta pública | — | Storage (assinatura) | Oráculo de assinatura; acesso cruzado | URL de 5 anos persistida no banco | SERVIDOR (público) — caminho validado por formato + classificação, TTL 1 h, rate limit 120/min/IP; pasta privada recusada por construção | `media-classification.test.ts` | Path por profissional + checagem de publicado na resolução |
| Foto da bancada (`onWorkspaceChange`) | Painel | Profissional | JWT + PIN | Dupla sessão | Singleton (pasta `bancada/`) | Storage + `chefe_profile.workspace_photo_url` | Idem | Upload direto anônimo | SERVIDOR (dupla sessão) + `hydrate()` | Idem | Idem |
| `deletePortfolioEntry` / `deleteStoryEntry` / `deleteHighlightEntry` / `deleteHighlightMediaEntry` | Painel | Profissional | JWT (middleware) | **Nenhuma** — sem prova de propriedade | — | Storage + tabelas de mídia | Apagar mídia alheia | Escrita direta anônima | **BLOQUEADA** (ORDEM 14 §4) — `FEATURE_DISABLED`; o código legado abaixo da chamada fica inalcançável enquanto bloqueado | `blocked-operations.test.ts` | Reativação: B + membership + apagar arquivo (service_role) e linha na mesma operação |

**Limites do Storage (honesto):** o bucket `chefe-media` continua com
policies abertas (V-04) até a candidata RLS ser aplicada. A URL assinada
fecha o **caminho da aplicação** (só o servidor emite o token, com tipo
e tamanho validados), mas não fecha o Storage remoto. Não afirmar
isolamento de Storage enquanto as policies não forem aplicadas e
verificadas. Caminhos legados (`portfolio/<uuid>.jpg`) não seguem o
padrão `<professional_id>/<arquivo>` da candidata RLS — a migração de
paths é um passo da implantação (ver §7 da sequência).

---

## 3. Painel — operações bloqueadas (ORDEM 14 §3/§4 + ORDEM 15 §4)

| Operação | Experiência | Ator | Autenticação | Autorização | Recurso | Risco | Antes | Depois | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|---|
| `removeQueueEntry`, `cancelAgendaEntry`, `rejectPendingRequest`, `deleteReviewEntry` | Painel | Profissional | JWT (middleware) | **Nenhuma** — exclusão por `id` sem propriedade | `chefe_queue` / `chefe_agenda` / `chefe_pendentes` / `chefe_reviews` | Apagar registro de outro cliente/profissional | Server fn com Auth+PIN (não provava propriedade) | **BLOQUEADA** (ORDEM 14 §3) | `blocked-operations.test.ts` + `operational-writes.test.ts` | B + `professional_id` + backfill + membership + checagem de propriedade (`.eq("professional_id", professionalId)`) + distinção inexistente vs não autorizado + testes A/B |
| `acceptPendingRequest` | Painel | Profissional | JWT | Nenhuma | `chefe_queue` insert + `chefe_pendentes` delete | Aceite sem autorização; falha entre as duas escritas = duplicata ou perda | Escrita direta anônima (insert + delete) | **BLOQUEADA** (ORDEM 14 §4) | Idem | Idem — reativação em uma única server fn (nunca insert + delete separados no cliente) |
| `completeAndNextRequest` | Painel | Profissional | JWT | Nenhuma | `chefe_queue` delete + `chefe_state` update | Concluir atendimento alheio | Escrita direta anônima | **BLOQUEADA** (ORDEM 14 §4) | Idem | Idem |
| `saveReviewRequest` (`saveReview`) | Painel + vitrine | — | JWT | Nenhuma | `chefe_reviews` insert/update | Avaliação falsa / edição de avaliação alheia | Escrita direta anônima | **BLOQUEADA (ORDEM 15 §4)** — sem chamador na aplicação (grep: zero callers em `src/` fora do store e testes) | `panel-operations.test.ts` (estático) + `chefe-store.test.ts` (rejeição sem escrita) | Fluxo real de avaliação com autorização (quando existir) |
| `saveHighlightRequest` (`saveHighlight`) | Painel | — | JWT | Nenhuma | `chefe_highlights` insert/update | Alterar destaque alheio | Escrita direta anônima | **BLOQUEADA (ORDEM 15 §4)** — sem chamador na aplicação | Idem | Fluxo real com autorização |
| `configAssistantChat`, `translateDailyInstruction`, `broadcastPush` | IA / sistema | — | PIN (legado) | Incompleta | LLM externo / push | `runSQL` arbitrário (removido ORDEM 11); notificação real sem controle | Server fns com PIN | **BLOQUEADAS** (ORDEM 13 §4) — sem chamadores | `operational-writes.test.ts` (estático) | Reativação só com desenho novo (sem `runSQL`, com autorização por profissional) |

Total de operações bloqueadas no caminho da aplicação: **12 destrutivas/privilegiadas**
(4 exclusões + aceite + concluir + 4 exclusões de mídia + `saveReview` + `saveHighlight`)
+ 3 funções PIN legadas.

---

## 4. Cliente — check-ins públicos (ORDEM 13/14/15 §5)

Públicos **por desenho**: são o fluxo de entrada do cliente; sem eles a
vitrine não funciona. Validação Zod + rate limit 10/min/IP + campos
fixos no servidor. **Não são isolamento multi-tenant.**

| Operação | Experiência | Ator | Autenticação | Autorização | Profissional de destino | Recurso | Risco | Antes (ORDEM 14) | Depois (ORDEM 15) | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `addQueueEntry` (`addToQueue`) | Cliente | Visitante | Nenhuma (pública) | Nenhuma | Singleton | `chefe_queue` insert (posição `max+1`) | Spam; duplicidade; corrida de posição | Dedup por telefone (ORDEM 15) | SERVIDOR (público) — **ORDEM 16 (§4):** tenta o RPC transacional candidato `chefe_queue_enqueue` (advisory lock + replay + dedup na transação); sem o RPC aplicado, caminho sequencial declarado **não atômico**; `idempotencyKey` por ação | `checkin-integrity.test.ts` + `checkin-idempotency.test.ts` (PGlite) | Aplicar a candidata 20261213000001 (backup + autorização + limpar duplicados legados) |
| `requestFitIn` (`pedirEncaixe`) | Cliente | Visitante | Nenhuma | Nenhuma | Singleton | `chefe_pendentes` insert | Spam; duplicidade | Dedup (nome, referência) | SERVIDOR (público) — dedup + **replay por `idempotencyKey`**; índice único parcial candidato garante no banco | Idem | Aplicar a candidata |
| `bookAgendaEntry` (`bookAgenda`) | Cliente | Visitante | Nenhuma | Nenhuma | Singleton | `chefe_agenda` insert | Agendamento no passado; fora de horário; duplicado; truque de offset | Futuro + horário no offset do cliente + dedup | SERVIDOR (público) — **ORDEM 16 (§3):** instante interpretado no **fuso oficial** (`chefe_profile.timezone` candidata; padrão documentado `America/Sao_Paulo` antes dela; inválido = erro explícito); perfil ausente = **agenda indisponível** (não pula mais a validação); replay por `idempotencyKey`; dedup (telefone, horário) | `salon-timezone.test.ts` + idem | Aplicar a candidata de timezone e confirmar o fuso real; alinhamento de slot não validado no servidor por desenho |

Resíduos declarados: destino singleton; sem checagem de publicado
(`is_published` só existe na migration de identidade); **corrida de
posição e idempotência de banco só fecham com a candidata aplicada** —
até lá, checagem prévia (duplo clique) sem garantia transacional, e o
código declara isso. Chaves de dedup confiáveis: telefone (quando
presente) e `idempotencyKey`; (nome, referência) é fraca contra
homônimos; sem telefone e sem chave, só o rate limit protege. Contratos do store preservados: `pedirEncaixe` /
`bookAgenda` retornam `null` na falha (as mensagens específicas de
duplicidade chegam à UI como erro genérico — melhoria de contrato
pendente, não segurança).

---

## 5. Cliente — push e atendente pública

| Operação | Experiência | Ator | Autenticação | Autorização | Recurso | Risco | Antes | Depois | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|---|
| `subscribePush` (`push-client`) | Cliente | Visitante | Nenhuma (pública) | Nenhuma — **pública por desenho, registrada** | `chefe_push_subscriptions` upsert | Inscrição de endpoint arbitrário; `clientName` declarado (pode ser de outra pessoa) | Upsert direto anônimo | SERVIDOR (público) — Zod **strict** (endpoint https, chaves base64url; `professional_id`/`user_id` injetados **rejeitados**) + rate limit 10/min/IP; sem associação até a identidade; nenhuma notificação enviada | `push-subscription.test.ts` | Associação derivada no servidor (candidata 20261213000002) antes da candidata RLS; envio futuro nunca confiar só no `clientName` |
| Atendente pública (`atendentePublicaChat`) | Cliente | Visitante | Nenhuma (pública) | Nenhuma | LLM + leitura de fila/perfil/agenda | Abuso de LLM; vazamento de nomes | Sem rate limit nem limites de entrada (ORDEM 12 encontrou pior que o documentado) | Zod (20 msgs, 2000 chars), rate limit 10/min/IP, minimização de dados (fila só contagem; perfil só preço/duração; agenda sem nomes) | `operational-writes.test.ts` + testes da ORDEM 12 | Decisão do dono: exigir conta de cliente para check-in? Lista fechada de ações? |
| Quick-reply (`POST /api/public/quick-reply`) | Sistema | Externo | Nenhuma (pública) | Nenhuma | Canal `painel_operacao` | Broadcast arbitrário | Sem auth, rate limit ou allowlist | Zod + rate limit 5/min/IP + 429 com `Retry-After` + payload só `action/tag/ts` | ORDEM 11/12 | Lista fechada de ações, se o remetente legítimo for identificado |

---

## 6. Plataforma — identidade, Laboratório e demo

| Operação | Experiência | Ator | Autenticação | Autorização | Recurso | Risco | Estado | Testes | Dependências |
|---|---|---|---|---|---|---|---|---|---|
| `getCeoAccess` (`/ceo`) | CEO | Criador | JWT | `userId === CEO_CHEFE_OWNER_USER_ID` (só no servidor) | Laboratório | Acesso indevido ao comando da plataforma | SERVIDOR — sem variável: `OWNER_NOT_CONFIGURED` | `authorization-matrix.test.ts` (owner / não-owner / sem sessão / sem variável) | A (usuário Auth) + F (variável no servidor) |
| `getMyAccessContext` / `switchProfessional` | Profissional | Profissional | JWT | Membership (`professional_members`) | Contexto de acesso | Troca de profissional sem vínculo | SERVIDOR — hoje retorna `NOT_CONFIGURED` (tabela inexistente remotamente); `switchProfessional` valida o id contra as memberships, nunca confia no cliente | ORDEM 09 (8 casos negativos) | B (migration de identidade) |
| `chefeLogin` / `chefeLogout` / `chefeCheckSession` | Painel | Profissional | PIN (legado) | Sessão HMAC só-expiração (30 dias, sem identidade, sem revogação) | Cookie `chefe_session` | PIN compartilhado de 4 dígitos; token roubado vale até expirar | Legado mantido (ORDEM 11: não remover antes de substituição segura validada) | ORDEM 09/10 | Substituição por Auth (migração B + primeiro profissional) |
| `requestDemoReset` (`resetDemo`) | Painel | Profissional | JWT + PIN | Dupla sessão | `chefe_state` + `chefe_status_salao` + `chefe_queue` | Reset destrutivo sem autorização | SERVIDOR — `{ confirmed: true }` + guarda de produção no servidor; RPC transacional candidato (não aplicado) + fallback sequencial declarado não atômico; classificação de erro `PGRST202` (ORDEM 14 §8) | ORDEM 12/13/14 | RPC aplicado + backup (para atomicidade real) |
| Leituras (`hydrate` / `subscribe`) | Vitrine + painel | Qualquer um | Nenhuma | Nenhuma (RLS aberto) | Todas as `chefe_*` | Leitura anônima de dados operacionais | ABERTA por desenho até o RLS fechar | — | Candidata RLS (após B + profissional vinculado) |
| Simulação do Laboratório | CEO | Criador | — | — | Estado local | Simulação confundida com operação real | Local puro, marcado "nenhuma reserva real, nenhuma notificação externa" | `authorization-matrix.test.ts` (estático: sem supabase/server fn) | — |
