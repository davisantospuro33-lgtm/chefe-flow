# CEO CHEFE — BLUEPRINT DO PRODUTO

> **ORDEM 15 (§10) — 11/12/2026.** Documento de alinhamento do produto.
> Registra a visão, as três experiências, a essência do protótipo original,
> o motor operacional compartilhado e a universalização — e, com a mesma
> franqueza, o que já existe, o que foi preservado e o que ainda não existe.
> Nada aqui é prova de funcionamento: as evidências vivem nos relatórios
> das ordens, nos testes e no código.
>
> Referência funcional: o vídeo do protótipo original CHEFE (~104 s)
> enviado pelo criador. **Correção (ORDEM 16 §9):** o vídeo foi
> disponibilizado pelo criador na conversa do ChatGPT, mas não
> necessariamente no workspace do Muse — neste chat ele não estava
> anexado nem acessível (nenhum arquivo do protótipo foi encontrado no
> workspace; só um clipe não relacionado de 48 s, de 08/12). A essência
> registrada abaixo vem da descrição funcional detalhada da ORDEM 15
> (§2 A–E) e do comportamento real do código auditado nas ORDENS 01–15.
> Quando o vídeo estiver disponível neste workspace, esta seção deve ser
> confrontada com ele, fluxo a fluxo, e corrigida onde divergir.
>
> Referências: `docs/CEO_CHEFE_IDENTITY.md`, `docs/FLOW_FOUNDATION.md`,
> `docs/CEO_CHEFE_LAB.md`, `docs/CEO_CHEFE_DEPLOYMENT_SEQUENCE.md`,
> `docs/CEO_CHEFE_OPERATIONAL_SECURITY_MATRIX.md`.

---

## 1. Visão do produto

**CEO CHEFE** é uma plataforma universal única para profissionais de
serviços presenciais com atendimento — barbearias, salões, manicures e
beleza, estúdios, estética, lava-rápidos e detalhamento automotivo, e
outras atividades de atendimento presencial.

Não é um aplicativo de barbearia. Não é um app por profissional. Não é
um marketplace genérico nem um app de delivery. É **uma plataforma, com
experiências conectadas**: o profissional personaliza a própria identidade
comercial **dentro** do CEO CHEFE (nome, marca, logo, foto, capa,
descrição, serviços, preços, horários, portfólio, conteúdo), e o cliente
descobre, escolhe e acompanha profissionais dentro da mesma plataforma.

A marca **CEO CHEFE identifica a plataforma; nunca substitui a marca do
profissional**. O criador pode ser identificado discretamente como
proprietário da plataforma / contato institucional, sem dominar a vitrine
de nenhum profissional.

---

## 2. As três experiências

| Experiência | Quem | O que faz | Onde vive hoje |
|---|---|---|---|
| **CEO / proprietário da plataforma** | Criador | Governança, comando, navegação, validação do produto completo; testa os fluxos como CEO e como primeiro profissional, com contextos e permissões separados e auditáveis | Rota `/ceo` — Laboratório CEO CHEFE (`CeoGate` + `getCeoAccess`) |
| **Profissional** | Dono/manager/staff do negócio | Identidade comercial, catálogo, operação diária (status, agenda, fila, encaixes, atendimento atual, conteúdo) | Rota `/painel` (11 seções; ver `docs/FLOW_FOUNDATION.md`) |
| **Cliente** | Visitante / cliente autenticado | Descobrir profissionais, consultar perfil/serviços/preços/disponibilidade, solicitar atendimento/encaixe/agendamento, acompanhar etapas, distância e previsão quando autorizadas | Rota `/` (vitrine) + `/descobrir` e `/acompanhar` (em preparação) |

Regra estrutural: **a operação do profissional e a experiência do cliente
não são dois sistemas independentes**. Compartilham o mesmo motor (ver
§4). Uma mudança válida no motor reflete corretamente nas experiências
autorizadas; uma mudança que só existe numa interface é simulação, não
operação.

---

## 3. LABORATÓRIO CEO CHEFE

O ambiente privado do criador não é um painel de estatísticas: é o
**laboratório de validação do produto completo** — comando, navegação,
desenvolvimento operacional e validação integral do ecossistema.

- Acesso: só `PLATFORM_OWNER` (userId validado no servidor comparado com
  `CEO_CHEFE_OWNER_USER_ID`); sem a variável, `OWNER_NOT_CONFIGURED`
  (bloqueado por desenho — ver `docs/CEO_CHEFE_LAB.md`).
- 15 módulos nas 3 experiências; alternância de contexto **só de
  visualização**; modo simulação marcado.
- **A simulação de cliente é estado local puro** (`src/lib/client-simulation.ts`
  + `ClientSimulation.tsx`): descobrir → vitrine → serviços → solicitação
  simulada → acompanhamento. Nenhuma reserva real é criada, nenhuma
  notificação externa é disparada, nenhum dado do servidor é escrito
  (provado por teste estático em `src/lib/authorization-matrix.test.ts`).
- O CEO pode acumular `PLATFORM_OWNER` e `PROFESSIONAL_OWNER`, mas cada
  papel é validado separadamente (`resolveCeoAccess` ≠ `resolveAccessContext`).
  Ser dono da plataforma não opera o negócio; ser dono de um negócio não
  governa a plataforma.

---

## 4. Essência do protótipo original

O protótipo CHEFE (referência em vídeo) é a referência de **comportamento
e fluxo**, não de interface antiga para copiar. A essência que orienta a
evolução:

### A. Experiência do profissional

- Identidade e perfil público próprios: foto, nome, especialidade,
  apresentação e localização.
- Serviços, preços e duração.
- Portfólio, publicações, Stories e Destaques.
- Estado operacional: disponível, atendendo, pausa e encerrado.
- Cliente atual e controle do atendimento: iniciar, estender tempo,
  concluir e chamar o próximo.
- Fila, encaixe virtual, agenda e confirmações.
- Visão da rotina e informações relevantes do negócio.

### B. Experiência do cliente

- Descobrir profissionais; consultar perfil, serviços, preços e
  disponibilidade.
- Solicitar atendimento, encaixe ou agendamento — e receber informação
  clara sobre a solicitação (não um "sucesso" inventado: a ORDEM 15
  corrigiu o `ChefeAI`, que confirmava check-in antes do servidor).
- Acompanhar as etapas do atendimento.
- Visualizar distância, localização e previsão de chegada **quando
  autorizadas** (consentimento e privacidade — ver §7).
- Receber atualizações pertinentes, sem notificações falsas ou duplicadas.

### C. CHEFE AI

A IA é uma interface inteligente **sobre o motor real**:

- consulta informações autorizadas; explica a situação operacional;
  orienta o profissional; identifica ações disponíveis; **propõe ações
  sem executá-las automaticamente**; exige autorização apropriada antes
  de qualquer alteração.
- Nunca simula leitura de dados, execução ou integração que não existam.

Estado atual (honesto):

| Componente de IA | Estado real |
|---|---|
| `ChefeAI` (vitrine, "cérebro") | Respostas por palavra-chave, estado local; o check-in agora aguarda a confirmação do servidor (ORDEM 15 §5). Não é um modelo: não interpreta intenção, não consulta o motor além do estado local. |
| Atendente pública (`atendentePublicaChat`) | LLM real (Lovable AI gateway) com Zod + rate limit + minimização de dados (ORDEM 12); lê contagem da fila, preço/duração e agenda sem nomes; tem tools limitadas (criar encaixe/agendamento via server functions). Pública por desenho. |
| Assistente de configuração (`configAssistantChat`) | **BLOQUEADO** (ORDEM 13 §4). Expunha `runSQL`/`listTables` (removidos na ORDEM 11); sem chamadores; sem autorização por profissional. |
| `translateDailyInstruction`, `broadcastPush` | **BLOQUEADAS** (ORDEM 13 §4). Nenhuma notificação real disparada. |

### D. O que o protótipo tinha e o produto preserva

- Modelo singleton funcional: um perfil, um estado operacional, uma
  fila, uma agenda — com dados persistentes no Supabase (não mock).
- Sincronização por Realtime (`chefe-store-sync` + `painel_operacao`):
  implementada no código, **não provada ao vivo** com dois clientes
  simultâneos (8 testes de aceitação da ORDEM 06 pendentes).
- Geolocalização e estimativa de saída por heurística (haversine +
  `watchPosition`); **não** é roteamento por provedor.

---

## 5. Motor operacional compartilhado

O motor é o conjunto de regras e estados que profissional e cliente
compartilham. Hoje ele vive em `src/lib/chefe-store.ts` (estado) +
tabelas `chefe_*` (persistência) + server functions (validação e
autorização no servidor).

### Estados

| Estado | Fonte | Regras |
|---|---|---|
| Status do salão | `chefe_state.status` (`available`/`busy`/`break`/`closed`) + `chefe_status_salao.pessoas_no_salao` | Só o painel muda, via server fn com dupla sessão (ORDEM 15 §4) |
| Atendimento atual | `chefe_state.stage` (0 = ocioso, 2 = em atendimento), `extra_minutes`, `presencial_count` | `startCut` (etapa ≥ 2), `addTenMinutes` (+10), `completeAndNext` (**bloqueado** — ORDEM 14 §4) |
| Fila | `chefe_queue` (`position`) | Entrada pública via server fn (validação + dedup por telefone, ORDEM 15 §5); remoção **bloqueada**; reordenação via server fn com conjunto validado |
| Encaixes | `chefe_pendentes` (`perfil = "encaixe"`) | Pedido público via server fn (dedup por nome+referência); aceite **bloqueado**; recusa **bloqueada** |
| Agenda | `chefe_agenda` (`scheduled_at`, `status`, `notified_leave`) | Reserva pública via server fn (futuro + horário de funcionamento + dedup por telefone+horário); confirmação e aviso via server fn; cancelamento **bloqueado** |
| Perfil/identidade | `chefe_profile` (singleton id 1) | Via server fn com Zod por campo (ORDEM 15 §4) |
| Conteúdo/mídia | `chefe_portfolio`, `chefe_stories`, `chefe_highlights`, `chefe_highlight_media` + Storage `chefe-media` | Upload via URL assinada emitida pelo servidor + registro no servidor (ORDEM 15 §7); exclusões **bloqueadas** |
| Avaliações | `chefe_reviews` | Criação/edição **bloqueadas** (ORDEM 15 §4 — sem chamador na aplicação; a escrita direta permitia avaliações falsas) |

### O que ainda NÃO é o motor

- **Não há catálogo de serviços**: o modelo atual tem um único serviço
  (preço `service_price`, duração `service_duration_min` no perfil).
  Catálogo multi-serviço exige tabela + migração — não existe.
- **Não há multi-profissional**: não existe `professional_id` nas
  tabelas `chefe_*` (remoto: zero colunas), nem `professionals`,
  `professional_members` ou `services` no banco. O destino de toda
  operação é o singleton. Isolamento multi-tenant: **não provado** (e
  não declarado como existente).
- **Não há idempotência real**: a duplicidade é mitigada por checagem
  prévia (telefone / nome+referência / telefone+horário), não por chave
  de idempotência com constraint. Dois envios simultâneos do mesmo
  telefone ainda podem passar na checagem antes de qualquer insert.
- **Corrida de posição**: `max(position)+1` em duas operações, sem
  transação nem constraint única. Correção real exige migration
  (constraint/transação) — documentado como residual, não escondido.
- **Notificações**: `chefe_push_subscriptions` existe e a inscrição
  agora passa pelo servidor (validação + rate limit), mas o disparo
  (`broadcastPush`) está **bloqueado** e nenhum push real foi enviado.
  O `LeaveNotifier` estima a saída por heurística local; o aviso de
  saída (`markAgendaNotified`) existe, mas o canal de entrega ao cliente
  não está operante.

---

## 6. Universalização — uma plataforma, várias profissões

### O que já é universal

- **Núcleo operacional compartilhado**: status, fila, agenda, encaixes,
  atendimento, perfil e conteúdo usam as mesmas tabelas e as mesmas
  server functions para qualquer profissão.
- **Especialidades configuráveis**: 6 especialidades com regras
  (`src/lib/specialties.ts` — ver ORDEM 11): barbearia, salão/beleza,
  estética, lava-rápido, estúdio e autônomo genérico. A especialidade é
  configuração, não uma aplicação duplicada.
- **Identidade comercial por profissional**: nome, marca, serviços,
  preços, horários e conteúdo são do profissional — a plataforma não
  impõe a marca dele.
- **Tema monocromático** (ORDEM 08): preto e branco como identidade da
  plataforma; a cor do profissional aparece no conteúdo dele, não na
  identidade do CEO CHEFE.

### Distância até a visão (análise concreta — ORDEM 15 §3)

| Camada | Hoje | Falta para universalizar de verdade |
|---|---|---|
| Modelo de dados | Singleton (`chefe_*`, id 1) | `professional_id` em todas as tabelas + backfill + tabelas de identidade (`professionals`, `professional_members`, `services`) — migration preparada, **não aplicada** (depende de backup + autorização) |
| Catálogo | Um serviço (preço/duração no perfil) | Tabela `services` por profissional (nome, preço, duração, profissão) + UI de catálogo + reserva por serviço |
| Horários | Abertura/fechamento/dias no perfil singleton | Horários por profissional (+ fuso horário — **não existe coluna de timezone**; a validação de horário usa o fuso do ISO enviado, ver `docs/CHECKIN_AUDIT.md`) |
| Autorização | Dupla sessão (Auth + PIN compartilhado) | Membership por profissional (`owner`/`manager`/`staff`) + checagem de propriedade em cada operação — matriz executável em `src/lib/authorization-matrix.test.ts` |
| Isolamento no banco | RLS aberto (48 policies `USING (true)`); grants largos | Migration candidata RLS (preparada, não aplicada) + atribuição de `professional_id` |
| Conteúdo/mídia | Pastas fixas (`portfolio/`, `stories/`, `highlights/`, `avatar/`, `bancada/`) com UUID | Pastas por profissional (`<professional_id>/...`) + policies de Storage por dono (preparado na candidata RLS, não aplicado) |
| Descoberta | `/descobrir` em preparação; vitrine do singleton | Busca por profissão/cidade/disponibilidade sobre `professionals_public` (view preparada na migration de identidade) |

**Regra de evolução:** nenhuma profissão ganha uma cópia da aplicação.
Especialidade = configuração + campos específicos sobre o núcleo
compartilhado. Se um fluxo precisa ser duplicado para atender uma
profissão, o desenho está errado.

---

## 7. Autonomia do profissional e privacidade do cliente

- O profissional controla a própria identidade comercial, serviços,
  preços, horários, portfólio e conteúdo — dentro do CEO CHEFE.
- Nenhum profissional visualiza ou altera dados de outro sem
  autorização. Hoje isso é garantido pelo modelo singleton (só existe
  um profissional); com dois ou mais, a garantia passa a depender da
  migration de identidade + RLS — **não declarar isolamento antes
  disso**.
- O cliente só vê o que é público por desenho: perfil publicado,
  serviços, preços, disponibilidade, fila (contagem/posição) e avaliações
  publicadas. Telefone, endereço exato e dados internos do profissional
  não saem na carga pública (`authorizePublicPayload`).
- Localização e acompanhamento: só com autorização; o `LeaveNotifier`
  usa a geolocalização do próprio cliente (navegador), não rastreia o
  profissional. Distância e previsão são estimativas por heurística,
  não roteamento.

---

## 8. Jornada do cliente (estado atual)

| Etapa | Estado |
|---|---|
| Descobrir profissionais | `/descobrir` em preparação (não há lista real de profissionais — singleton) |
| Consultar perfil/serviços/preços | Vitrine lê `chefe_profile` + estado em tempo real (Realtime implementado, não validado ao vivo) |
| Solicitar atendimento (fila) | Ativo — server fn com validação + dedup por telefone (ORDEM 15 §5) |
| Pedir encaixe | Ativo — server fn com dedup por nome+referência |
| Agendar horário | Ativo — server fn com futuro + horário de funcionamento + dedup |
| Receber confirmação | O agendamento retorna a linha criada; o cancelamento pelo cliente está **bloqueado** (ORDEM 14 §3 — reativação exige identidade) |
| Acompanhar etapas | Vitrine mostra fila/posição/estado; o acompanhamento em tempo real depende do Realtime (não validado ao vivo) |
| Distância / previsão de chegada | Heurística local (`SalonMap`, `LeaveNotifier`); sem provedor de rotas |
| Notificações | Inscrição via servidor (ORDEM 15 §4); **disparo bloqueado** — o cliente não recebe push real hoje |
| Avaliar | Criação de avaliação **bloqueada** (ORDEM 15 §4 — sem fluxo real; reativação exige fluxo com autorização) |

---

## 9. Limites entre simulação e operação real

| Item | Simulação (não é operação) | Operação real |
|---|---|---|
| Laboratório — jornada do cliente | `ClientSimulation`: passos locais, marcados "Simulação" | Reservas/agendamentos via server functions |
| Laboratório — alternância de contexto | Visualização apenas (teste estático ORDEM 12) | Troca de profissional via `switchProfessional` (exige membership — não existe) |
| Painel — estado local | `set({ status })` otimista no store | Só após confirmação do servidor (ORDEM 15 §4 — o store não muda o estado local se o servidor recusar) |
| ChefeAI — "check-in realizado" | Antes: mensagem impressa sem aguardar o servidor | Agora: a confirmação só é enviada após o `await` (ORDEM 15 §5); a falha vira mensagem de erro, não sucesso falso |
| Demo reset | `requestDemoReset` com RPC candidato (não aplicado) + fallback sequencial declarado não atômico | Atomicidade real só após aplicar o RPC e provar no Supabase real |
| Auditoria | Log local do admin (`admin-audit.ts`) + escritor server-side best-effort (`server-audit.ts`, tabela inexistente até a candidata RLS) | Trilha persistente só após a migration candidata (`admin_audit_log`) |
| Realtime | Canais configurados (`painel_operacao`, `chefe-store-sync`) | Sincronização com dois clientes simultâneos **não validada** |

**Princípio permanente:** INTENÇÃO ≠ PLANO ≠ AUTORIZAÇÃO ≠ EXECUÇÃO ≠
VALIDAÇÃO. Um fluxo desenhado, uma interface pronta ou um teste local
não são prova de operação real.
