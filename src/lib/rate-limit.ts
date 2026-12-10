/**
 * Rate limit em memória (por processo) — ORDEM 11 (§11.2).
 *
 * Janela deslizante simples: N requisições por chave em W milissegundos.
 * Mesma limitação do rate limit do PIN legado (ORDEM 02): por processo, sem
 * persistência — suficiente para conter abuso de endpoint público, sem
 * fingir proteção distribuída.
 */
export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Milissegundos até a próxima tentativa, quando bloqueado. */
  retryAfterMs: number;
}

export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private readonly options: RateLimitOptions) {}

  check(key: string, now = Date.now()): RateLimitResult {
    const { limit, windowMs } = this.options;
    const cutoff = now - windowMs;
    const recent = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= limit) {
      const retryAfterMs = recent[0]! + windowMs - now;
      this.hits.set(key, recent);
      return { allowed: false, retryAfterMs: Math.max(0, retryAfterMs) };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }

  /** Limpa chaves sem hits recentes (chamado raramente, para não crescer sem fim). */
  prune(now = Date.now()): void {
    const cutoff = now - this.options.windowMs;
    for (const [key, times] of this.hits) {
      if (times.every((t) => t <= cutoff)) this.hits.delete(key);
    }
  }
}
