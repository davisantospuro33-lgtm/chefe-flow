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
documentados: sem idempotência, corrida na posição, destino singleton,
sem verificação de publicado. Correção da corrida e da idempotência exige
a migration de identidade (coluna + constraint) e é pré-condição da
implantação multi-profissional, não desta ordem.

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

## Demais escritas PREPARADO — classificação honesta (ORDEM 14)

As escritas restantes do inventário continuam diretas com a chave anônima
e **não provam autorização por profissional** — a estrutura atual não
permite prová-la para nenhuma delas. A decisão desta ordem:

- **BLOQUEADAS (destrutivas):** as 4 exclusões + `aceitarPendente` (esta
  ordem). Motivo: irreversíveis e com blast radius entre profissionais.
- **MANTIDAS COM RISCO RESIDUAL DECLARADO (não destrutivas):** `setStatus`,
  `setPessoasNoSalao`, `inc/decPresencial`, `startCut`, `addTenMinutes`,
  `reorderQueue`, `confirmAgenda`, `markAgendaNotified`, `updateProfile`,
  `saveReview`, uploads/remoções de mídia, `push-client` subscribe. Motivo:
  são a operação do painel no modelo singleton atual; bloqueá-las
  desligaria o painel inteiro. A autorização delas hoje é SÓ a sessão PIN
  compartilhada (sem prova por profissional) — isso está declarado no
  inventário como `PIN_SESSION_ONLY`, não apresentado como proteção
  adequada. A migração para server functions com membership é pré-condição
  da operação multi-profissional (ver
  docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md).
- **O que NÃO foi feito:** inventar `professional_id`, membership ou
  vínculo que não existe; declarar isolamento multi-tenant sem prova no
  banco.
