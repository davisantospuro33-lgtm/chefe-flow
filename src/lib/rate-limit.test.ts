import { describe, expect, it } from "vitest";
import { RateLimiter } from "./rate-limit";

describe("RateLimiter", () => {
  it("permite até o limite e bloqueia a próxima", () => {
    const limiter = new RateLimiter({ limit: 5, windowMs: 60_000 });
    for (let i = 0; i < 5; i++) {
      expect(limiter.check("ip-1", 1_000 + i).allowed).toBe(true);
    }
    const blocked = limiter.check("ip-1", 1_005);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("limites são por chave (um IP não bloqueia o outro)", () => {
    const limiter = new RateLimiter({ limit: 1, windowMs: 60_000 });
    expect(limiter.check("ip-1", 1_000).allowed).toBe(true);
    expect(limiter.check("ip-1", 1_001).allowed).toBe(false);
    expect(limiter.check("ip-2", 1_001).allowed).toBe(true);
  });

  it("a janela expira e o acesso volta", () => {
    const limiter = new RateLimiter({ limit: 1, windowMs: 1_000 });
    expect(limiter.check("ip-1", 0).allowed).toBe(true);
    expect(limiter.check("ip-1", 500).allowed).toBe(false);
    expect(limiter.check("ip-1", 1_001).allowed).toBe(true);
  });
});
