import { describe, expect, it } from "vitest";
import { paginate, parsePageParams, toOffsetLimit } from "./pagination";

describe("pagination", () => {
  it("padrões: página 1, 20 por página", () => {
    expect(parsePageParams({})).toEqual({ page: 1, pageSize: 20 });
    expect(parsePageParams({ page: "2", pageSize: "10" })).toEqual({
      page: 2,
      pageSize: 10,
    });
  });

  it("limita o tamanho da página a 100 e rejeita página 0", () => {
    expect(() => parsePageParams({ pageSize: 101 })).toThrow();
    expect(() => parsePageParams({ page: 0 })).toThrow();
  });

  it("pagina corretamente com hasNext/hasPrev", () => {
    const items = Array.from({ length: 45 }, (_, i) => i);
    const first = paginate(items, { page: 1, pageSize: 20 });
    expect(first.items).toHaveLength(20);
    expect(first.totalPages).toBe(3);
    expect(first.hasNext).toBe(true);
    expect(first.hasPrev).toBe(false);
    const last = paginate(items, { page: 3, pageSize: 20 });
    expect(last.items).toHaveLength(5);
    expect(last.hasNext).toBe(false);
    expect(toOffsetLimit({ page: 2, pageSize: 20 })).toEqual({ offset: 20, limit: 20 });
  });
});
