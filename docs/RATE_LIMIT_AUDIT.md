# Auditoria do rate limiting — ORDEM 12 (§6)

Data: 2026-12-10. Base: `99bcbb8`.

## O que existe

`src/lib/rate-limit.ts` — `RateLimiter` em memória, janela deslizante por
processo. Usado em:

| Endpoint | Limite | Resposta de bloqueio |
|---|---|---|
| `POST /api/public/quick-reply` | 5/min por IP | 429 + `Retry-After` (provado por código; rota) |
| `atendentePublicaChat` (server fn) | 10/min por IP | erro da server fn (o transporte de server fn não garante status 429 — limitação documentada) |

## Limitações reais (não apresentar como proteção distribuída)

1. **Por instância**: cada processo/instância do servidor tem seu próprio contador. Em deploy com N instâncias, o limite efetivo é N × o limite nominal.
2. **Perdido na reinicialização**: o estado vive em memória; um restart zera os contadores.
3. **Requisições simultâneas**: dentro de um processo a checagem é síncrona (sem corrida); entre instâncias, requisições simultâneas somam limites independentes.
4. **IP manipulável**: a chave usa o primeiro valor de `x-forwarded-for`. Qualquer cliente pode enviar esse cabeçalho com um IP inventado e girar IPs para contornar o limite. A confiança no cabeçalho depende do proxy à frente (Vercel) — e mesmo assim o cliente pode forjar o valor que o proxy repassa.
5. **Consumo de recursos**: o limite protege o endpoint, mas a checagem acontece depois do roteamento; um flood ainda consome conexões do servidor. Não é mitigação de DDoS.

## Infraestrutura distribuída disponível no projeto

**Nenhuma.** Verificado em 2026-12-10: `package.json`/`bun.lock` não
contêm Redis, Upstash, KV ou fila (bull etc.). Não foi inventada
persistência e nenhuma dependência ou credencial foi adicionada.

## Integração futura (somente com autorização do dono)

Opção tecnicamente compatível: Upstash Redis (REST) com contador atômico
(`INCR` + `EXPIRE`) por chave `rl:<endpoint>:<ip>`. Critérios antes de
adotar:

1. Conta Upstash criada pelo dono (ou outro KV aprovado por ele).
2. Credencial (URL + token) configurada como segredo no servidor — nunca no chat, nunca no cliente.
3. Fallback fail-closed: se o KV estiver indisponível, o endpoint bloqueia (não libera sem limite).
4. Teste de carga provando o limite agregado com 2+ instâncias.

Até lá: manter a validação existente, documentar a limitação e não afirmar
proteção distribuída.
