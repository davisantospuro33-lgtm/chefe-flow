# Auditoria dos check-ins públicos e escritas operacionais (ORDEM 14 §4)

Data: 11/12/2026. Base: `877aff6` (ORDEM 13). Arquivos auditados:
`src/lib/client-checkin.functions.ts`, `src/lib/client-checkin.ts`,
`src/lib/chefe-store.ts`, `src/lib/operational-delete.functions.ts`,
`src/lib/pending-accept.functions.ts`, `docs/DIRECT_WRITES_INVENTORY.md`.

## Check-ins públicos — o que foi verificado

| Item | `addQueueEntry` | `requestFitIn` | `bookAgendaEntry` |
|---|---|---|---|
| Identificação do profissional de destino | **Singleton** — não há `professional_id` nas tabelas; o destino é o único profissional do modelo atual. NÃO é identificação por profissional. | Idem | Idem |
| Profissional publicado e habilitado | **Não verificável** — não existe flag `is_published` nas `chefe_*`; ela só existe na tabela `professionals` da migration de identidade (não aplicada). | Idem | Idem |
| Validação de campos | Zod: nome 1–80, telefone opcional ≤30 | Zod: nome 1–80, referência ≤120 | Zod: nome 1–80, telefone opcional ≤30, `scheduledAt` ISO com offset |
| Escolha/sobrescrita de IDs internos | **Impossível** — os schemas não aceitam `id` nem `professional_id` (Zod descarta chaves desconhecidas); `status` (`"pendente"`), `perfil` (`"encaixe"`) e `qtd` (1) são fixos no servidor. | Idem | Idem |
| Isolamento entre profissionais | **Não declarado** — modelo singleton; isolamento multi-tenant só existe após a migration de identidade + RLS (não aplicado). | Idem | Idem |
| Idempotência | **Ausente** — sem chave de idempotência; dois envios iguais criam duas entradas. Mitigação atual: nenhuma no servidor. | Idem | Idem |
| Concorrência e duplicidade | **Corrida na posição**: `addQueueEntry` lê `max(position)+1` e insere em duas operações separadas — duas chamadas simultâneas podem receber a mesma posição (sem constraint única, sem transação). | Sem posição (insert simples) | Sem posição |
| Rate limit | 10/min/IP, em memória, por processo — não distribuído; `x-forwarded-for` manipulável (ver docs/RATE_LIMIT_AUDIT.md). | Idem | Idem |
| Uso de `service_role` | Sim (`supabaseAdmin`) — contorna o RLS; justificado porque a operação é pública por desenho e a validação é feita no servidor antes da escrita. | Idem | Idem |
| Leitura de dados pessoais | Nenhuma — as funções só inserem; não leem nomes, telefones nem agenda de terceiros. | Idem | Idem |
| Falhas parciais | Insert único por chamada — sem falha parcial interna. Erro de banco vira erro explícito (sem sucesso falso). | Idem | Idem |

**Veredicto dos check-ins:** MANTIDOS (públicos por desenho — são o fluxo
de entrada do cliente, sem o qual a vitrine não funciona). A proteção
existente (validação + rate limit + campos fixos no servidor) é real, mas
NÃO é isolamento multi-tenant — e não é apresentada como tal. Resíduos
documentados: sem idempotência por chave, corrida na posição, destino
singleton, sem verificação de publicado. Correção da corrida e da
idempotência por chave exige a migration de identidade (coluna +
constraint) e é pré-condição da implantação multi-profissional, não
desta ordem.

## Atualização ORDEM 15 §5 — duplicidade, futuro e horário de funcionamento

Data: 11/12/2026. Base: `ac48de6` (ORDEM 14). Arquivos:
`src/lib/client-checkin.functions.ts`, `src/lib/client-checkin.ts`,
`src/components/chefe/ChefeAI.tsx`.

| Item | `addQueueEntry` | `requestFitIn` | `bookAgendaEntry` |
|---|---|---|---|
| Duplicidade | **Mitigada** — se `phone` informado e já existir linha na fila com esse telefone, a server fn rejeita: "Você já está na fila. Aguarde sua vez ou fale com o salão." Sem telefone não há chave de dedup (a vitrine permite entrada só com nome); só o rate limit protege | **Mitigada** — mesmo (nome, referência, perfil="encaixe") já existente em `chefe_pendentes` rejeita: "Esse encaixe já foi pedido. Aguarde a resposta do salão." Chave fraca contra homônimos; bloqueia duplo clique/reenvio | **Mitigada** — mesmo (telefone, scheduled_at) já existente rejeita: "Você já tem uma reserva nesse horário." |
| Idempotência por chave | **Ausente** — a mitigação é checagem prévia, não chave de idempotência com constraint. Dois envios simultâneos do mesmo telefone ainda podem passar na checagem antes de qualquer insert. Exige migration (coluna + constraint) | Idem | Idem |
| Validação de estado | — | — | **Futuro**: `scheduledAt <= now` rejeita ("Escolha um horário no futuro."). **Horário de funcionamento**: lê `chefe_profile` (id 1: `service_open_hour`, `service_close_hour`, `service_days`) e valida com `isWithinOperatingHours` — dia permitido e `openHour ≤ hora < closeHour`. Dia e hora são extraídos do **fuso do próprio ISO** (`scheduledWallClock`), nunca de `Date.getHours()` (o servidor roda em UTC). Se a linha do perfil não existir, a checagem de horário é pulada (nunca bloquear por configuração que o salão não preencheu); futuro e dedup continuam valendo. **Sem coluna de timezone** no perfil: a validação assume o fuso do ISO enviado. Alinhamento de slot (duração/buffer) **não** é validado no servidor por desenho (conveniência da UI, não regra de negócio) |
| Concorrência | Corrida na posição **mantida como residual declarado** (comentário no código: "não há como fechar esta corrida no código" sem migration) | Sem posição | Sem posição |
| Resposta ao cliente | Erro explícito na falha (sem sucesso falso). Contratos do store preservados: `pedirEncaixe`/`bookAgenda` retornam `null` na falha — as mensagens específicas de duplicidade chegam à UI como erro genérico (melhoria de contrato pendente, não segurança) | Idem | Idem |

**ChefeAI — sucesso falso corrigido (ORDEM 15 §2D/§9):** o `handleSend`
casava "encaixe/fila/entrar/quero cortar" e imprimia "✅ CHECK-IN
REALIZADO COM SUCESSO!" com posição/tempo estimados **sem aguardar o
servidor** (`addToQueue` fire-and-forget). Agora a chamada é `await` e a
confirmação só é enviada após o servidor responder; na falha, a resposta
é "Não consegui colocar você na fila: <motivo>". A estimativa de
posição/tempo continua calculada do estado local **após** o sucesso.
Teste estático em `src/lib/checkin-integrity.test.ts`.

## Atualização ORDEM 16 (§3/§4) — fuso oficial, idempotência e concorrência

Data: 13/12/2026. Base: `5a8e45e` (ORDEM 15, push 2 recebido com
verificação independente pendente — não repetida).

| Item | Estado ORDEM 16 |
|---|---|
| Fuso horário | O instante é interpretado no **fuso oficial** do estabelecimento (`src/lib/salon-timezone.ts`): `chefe_profile.timezone` (candidata 20261213000000) → padrão documentado `America/Sao_Paulo` antes dela → inválido é erro explícito. O offset do cliente não decide mais nada (truque `18:00-05:00` = 20:00 no salão é rejeitado). Perfil ausente = **agenda indisponível** (fail-closed; a ORDEM 15 pulava a checagem). |
| Chaves de dedup confiáveis | Telefone (quando presente) e `idempotencyKey` (uuid por ação, gerada no store). (nome, referência) é fraca contra homônimos. Sem telefone e sem chave: só rate limit. Schemas agora `strict` — injeção de `id`/`professional_id`/`position`/`status` rejeitada, não só descartada. |
| Idempotência | **Preparada e testada localmente, não aplicada:** replay por `idempotency_key` + índices únicos parciais + RPC transacional `chefe_queue_enqueue` (advisory lock) na candidata 20261213000001, com rollback e prova PGlite (`checkin-idempotency.test.ts`), incluindo falha segura com duplicado legado. Antes da aplicação: checagem prévia apenas — **atomicidade não afirmada**. |
| Concorrência | Posição alocada dentro da transação no RPC candidato; no caminho sequencial atual a corrida permanece e está declarada no código. Concorrência paralela real: **NÃO COMPROVADA** (PGlite é conexão única; exige Supabase de Preview). |
| Conflito para a interface | Unique violation / `QUEUE_PHONE_DUPLICATE` mapeados para mensagem clara (`mapCheckinConflict`); erro desconhecido nunca vira "duplicado" disfarçado. Contratos do store (`null` na falha) preservados. |
| Destino | Continua singleton, sem `professional_id` — o RPC e os check-ins inserem sem dono; na fase multi-profissional o destino vem do contexto do servidor. |

## `aceitarPendente` — bloqueado

O fluxo legado fazia `insert` em `chefe_queue` + `delete` em
`chefe_pendentes` direto com a chave anônima, sem autorização no servidor
e sem atomicidade (falha entre as duas escritas = cliente duplicado ou
solicitação perdida). É operação privilegiada (decide quem entra na fila)
E destrutiva (apaga a solicitação). Pelas mesmas razões da ORDEM 14 §3,
foi BLOQUEADO: o store chama `acceptPendingRequest`, que lança
`FEATURE_DISABLED`. Reativação: migration de identidade →
`professional_id` + backfill → membership validada → verificação de dono
no insert E no delete, em uma única server function (nunca insert + delete
separados no cliente).

## Demais escritas — classificação atualizada (ORDEM 15)

As escritas restantes do inventário **não são mais diretas com a chave
anônima** desde a ORDEM 15 (§4/§7) — o store não emite escrita direta de
tabela. A classificação honesta agora é:

- **BLOQUEADAS (destrutivas):** as 4 exclusões + `aceitarPendente` +
  concluir + 4 exclusões de mídia (ORDEM 14) + `saveReview` e
  `saveHighlight` (ORDEM 15 §4, sem chamadores). Motivo: irreversíveis
  ou privilegiadas sem autorização por profissional.
- **SERVIDOR COM DUPLA SESSÃO (não destrutivas):** `setStatus`,
  `setPessoasNoSalao`, `inc/decPresencial`, `startCut`, `addTenMinutes`,
  `reorderQueue`, `confirmAgenda`, `markAgendaNotified`, `updateProfile`,
  `createHighlight`, uploads de mídia, `push-client` subscribe. Motivo:
  são a operação do painel no modelo singleton atual; bloqueá-las
  desligaria o painel inteiro. A autorização delas hoje é a sessão dupla
  (Auth + PIN) validada no servidor — **não** prova por profissional.
  Isso está declarado na matriz operacional
  (`docs/CEO_CHEFE_OPERATIONAL_SECURITY_MATRIX.md`), não apresentado
  como proteção adequada. A migração para server functions com
  membership é pré-condição da operação multi-profissional (ver
  docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md).
- **O que NÃO foi feito:** inventar `professional_id`, membership ou
  vínculo que não existe; declarar isolamento multi-tenant sem prova no
  banco.
