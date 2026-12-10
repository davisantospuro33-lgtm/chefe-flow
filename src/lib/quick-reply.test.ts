import { describe, expect, it } from "vitest";
import { parseQuickReplyBody, quickReplyRateLimitKey } from "./quick-reply";
import { canResetDemo } from "./reset-demo-guard";

describe("parseQuickReplyBody", () => {
  it("aceita action curta e tag opcional", () => {
    expect(parseQuickReplyBody({ action: "chegando", tag: "cliente-1" })).toEqual({
      ok: true,
      data: { action: "chegando", tag: "cliente-1" },
    });
    expect(parseQuickReplyBody({ action: "ok" }).ok).toBe(true);
  });

  it("rejeita action vazia, longa, com HTML ou script", () => {
    expect(parseQuickReplyBody({ action: "" }).ok).toBe(false);
    expect(parseQuickReplyBody({ action: "x".repeat(33) }).ok).toBe(false);
    expect(parseQuickReplyBody({ action: "<script>alert(1)</script>" }).ok).toBe(false);
    expect(parseQuickReplyBody({ action: "ok; DROP TABLE chefe_queue" }).ok).toBe(false);
  });

  it("rejeita tag longa", () => {
    expect(parseQuickReplyBody({ action: "ok", tag: "x".repeat(65) }).ok).toBe(false);
  });

  it("chave de rate limit usa o IP do encaminhador", () => {
    const req = new Request("https://exemplo.com/api/public/quick-reply", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(quickReplyRateLimitKey(req)).toBe("quick-reply:1.2.3.4");
  });
});

describe("canResetDemo", () => {
  it("exige confirmação e recusa produção", () => {
    expect(canResetDemo({ confirmed: true, isProd: false }).allowed).toBe(true);
    expect(canResetDemo({ confirmed: false, isProd: false }).allowed).toBe(false);
    expect(canResetDemo({ confirmed: true, isProd: true }).allowed).toBe(false);
    expect(canResetDemo({ confirmed: true, isProd: true }).reason).toContain("produção");
  });
});
