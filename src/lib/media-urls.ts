/**
 * Resolução de URLs de mídia no cliente — ORDEM 16 (§2).
 *
 * O banco guarda o CAMINHO do objeto, nunca uma URL assinada. A exibição
 * resolve o caminho no servidor (`resolveMediaUrls`, TTL de 1 h para
 * conteúdo público) e guarda o resultado em cache até perto de expirar —
 * o `hydrate` roda a cada mudança realtime e não pode assinar de novo a
 * cada evento.
 *
 * Falha de resolução não quebra a tela: o chamador mantém o valor
 * armazenado (URL legada continua funcionando; caminho sem resolução
 * vira imagem quebrada, nunca crash).
 */

interface CacheEntry {
  url: string;
  expiresAt: number;
}

/** Margem antes da expiração para renovar (não servir URL prestes a cair). */
const RENEW_MARGIN_MS = 5 * 60 * 1000;

export class MediaUrlCache {
  private entries = new Map<string, CacheEntry>();

  constructor(private now: () => number = Date.now) {}

  get(path: string): string | null {
    const entry = this.entries.get(path);
    if (!entry) return null;
    if (entry.expiresAt - RENEW_MARGIN_MS <= this.now()) {
      this.entries.delete(path);
      return null;
    }
    return entry.url;
  }

  set(path: string, url: string, ttlSeconds: number): void {
    this.entries.set(path, { url, expiresAt: this.now() + ttlSeconds * 1000 });
  }

  /** Caminhos ainda sem URL válida em cache. */
  missing(paths: string[]): string[] {
    return [...new Set(paths)].filter((p) => this.get(p) === null);
  }

  /** Mapa caminho → URL para os caminhos em cache válido. */
  snapshot(paths: string[]): Map<string, string> {
    const out = new Map<string, string>();
    for (const path of paths) {
      const url = this.get(path);
      if (url) out.set(path, url);
    }
    return out;
  }
}

const cache = new MediaUrlCache();

type ResolveFn = (input: {
  data: { paths: string[] };
}) => Promise<{ urls: Record<string, string>; ttlSeconds: number }>;

/**
 * Resolve caminhos públicos para URLs assinadas de curta duração.
 * `resolveFn` é injetável para teste; em produção é a server function.
 */
export async function resolveMediaPaths(
  paths: string[],
  resolveFn?: ResolveFn,
  urlCache: MediaUrlCache = cache,
): Promise<Map<string, string>> {
  const unique = [...new Set(paths)];
  const missing = urlCache.missing(unique);
  if (missing.length > 0) {
    const resolve: ResolveFn =
      resolveFn ??
      (async (input) => {
        const { resolveMediaUrls } = await import("@/lib/panel-operations.functions");
        return resolveMediaUrls(input);
      });
    // A server function aceita até 100 caminhos por chamada.
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      const { urls, ttlSeconds } = await resolve({ data: { paths: chunk } });
      for (const [path, url] of Object.entries(urls)) {
        urlCache.set(path, url, ttlSeconds);
      }
    }
  }
  return urlCache.snapshot(unique);
}
