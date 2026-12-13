// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canResolvePublicly,
  highlightMediaRow,
  isMediaStoragePath,
  isSignedMediaUrl,
  MEDIA_KIND,
  MEDIA_VISIBILITY,
  mediaUrlTtlSeconds,
  portfolioMediaRow,
  PRIVATE_MEDIA_URL_TTL_SECONDS,
  ProfilePatchSchema,
  profileMediaColumn,
  PUBLIC_MEDIA_URL_TTL_SECONDS,
  ResolveMediaUrlsSchema,
  storyMediaRow,
  stripSignedMediaUrls,
  type MediaKind,
  type MediaVisibility,
} from "./panel-operations";
import { MediaUrlCache, resolveMediaPaths } from "./media-urls";

/**
 * Mídia — classificação, expiração e resolução — ORDEM 16 (§2).
 *
 * O defeito corrigido: o servidor persistia URL assinada de 5 anos no
 * banco. Agora o banco guarda o caminho, a leitura assina com TTL curto
 * e a rota pública só resolve pasta classificada como pública.
 */

const UUID = "123e4567-e89b-42d3-a456-426614174000";
const PATH = `portfolio/${UUID}.jpg`;

describe("classificação de mídia", () => {
  it("toda categoria tem visibilidade explícita", () => {
    for (const kind of MEDIA_KIND) {
      expect(["public", "private"]).toContain(MEDIA_VISIBILITY[kind]);
    }
    expect(Object.keys(MEDIA_VISIBILITY).sort()).toEqual([...MEDIA_KIND].sort());
  });

  it("hoje todas as categorias são vitrine pública intencional", () => {
    // Se uma categoria privada nascer, este teste falha de propósito:
    // a classificação nova precisa ser decisão registrada, não acidente.
    for (const kind of MEDIA_KIND) {
      expect(MEDIA_VISIBILITY[kind]).toBe("public");
    }
  });

  it("TTL de leitura é curto: público 1 h, privado 5 min, nada de anos", () => {
    expect(PUBLIC_MEDIA_URL_TTL_SECONDS).toBe(3600);
    expect(PRIVATE_MEDIA_URL_TTL_SECONDS).toBe(300);
    for (const kind of MEDIA_KIND) {
      expect(mediaUrlTtlSeconds(kind)).toBeLessThanOrEqual(3600);
    }
  });
});

describe("caminho de objeto", () => {
  it("aceita só <pasta conhecida>/<uuid>.<ext permitida>", () => {
    expect(isMediaStoragePath(PATH)).toBe(true);
    expect(isMediaStoragePath(`avatar/${UUID}.png`)).toBe(true);
    expect(isMediaStoragePath(`bancada/${UUID}.webp`)).toBe(true);
    expect(isMediaStoragePath(`stories/${UUID}.mp4`)).toBe(true);
    expect(isMediaStoragePath(null)).toBe(false);
    expect(isMediaStoragePath(undefined)).toBe(false);
    expect(isMediaStoragePath("")).toBe(false);
  });

  it("recusa traversal, pasta inventada, nome livre e extensão fora da lista", () => {
    expect(isMediaStoragePath(`../${UUID}.jpg`)).toBe(false);
    expect(isMediaStoragePath(`portfolio/../avatar/${UUID}.jpg`)).toBe(false);
    expect(isMediaStoragePath(`privado/${UUID}.jpg`)).toBe(false);
    expect(isMediaStoragePath("portfolio/foto.jpg")).toBe(false);
    expect(isMediaStoragePath(`portfolio/${UUID}.gif`)).toBe(false);
    expect(isMediaStoragePath(`portfolio/${UUID}.jpg/extra`)).toBe(false);
    expect(isMediaStoragePath(`https://exemplo.com/portfolio/${UUID}.jpg`)).toBe(false);
  });
});

describe("resolução pública", () => {
  it("pasta pública bem-formada resolve", () => {
    expect(canResolvePublicly(PATH)).toBe(true);
    expect(canResolvePublicly(`highlights/${UUID}.jpg`)).toBe(true);
  });

  it("pasta privada é recusada por construção (mapa injetado)", () => {
    const withPrivate: Record<MediaKind, MediaVisibility> = {
      ...MEDIA_VISIBILITY,
      portfolio: "private",
    };
    expect(canResolvePublicly(PATH, withPrivate)).toBe(false);
    // As demais pastas públicas continuam resolvendo.
    expect(canResolvePublicly(`avatar/${UUID}.jpg`, withPrivate)).toBe(true);
  });

  it("caminho malformado nunca resolve, mesmo em pasta pública", () => {
    expect(canResolvePublicly("portfolio/foto.jpg")).toBe(false);
    expect(canResolvePublicly(`portfolio/${UUID}.exe`)).toBe(false);
    expect(canResolvePublicly("")).toBe(false);
  });

  it("schema de resolução limita o lote e rejeita chave extra", () => {
    expect(ResolveMediaUrlsSchema.parse({ paths: [PATH] }).paths).toEqual([PATH]);
    expect(() => ResolveMediaUrlsSchema.parse({ paths: [] })).toThrow();
    expect(() =>
      ResolveMediaUrlsSchema.parse({ paths: Array.from({ length: 101 }, () => PATH) }),
    ).toThrow();
    expect(() => ResolveMediaUrlsSchema.parse({ paths: [PATH], professionalId: UUID })).toThrow();
  });
});

describe("o que vai ao banco é o caminho, nunca a URL assinada", () => {
  it("linhas de portfólio/story/destaque gravam caminho", () => {
    const portfolio = portfolioMediaRow(PATH, 3);
    expect(portfolio.url).toBe(PATH);
    expect(portfolio.storage_path).toBe(PATH);
    expect(portfolio.position).toBe(3);

    const story = storyMediaRow(`stories/${UUID}.mp4`, "legenda");
    expect(story.media_url).toBe(`stories/${UUID}.mp4`);
    expect(story.media_type).toBe("video");

    const media = highlightMediaRow(UUID, `highlights/${UUID}.jpg`, 1);
    expect(media.url).toBe(`highlights/${UUID}.jpg`);

    for (const row of [portfolio, story, media]) {
      expect(JSON.stringify(row)).not.toContain("http");
      expect(JSON.stringify(row)).not.toContain("sign");
    }
  });

  it("coluna de foto do perfil é avatar_url/workspace_photo_url", () => {
    expect(profileMediaColumn("avatar")).toBe("avatar_url");
    expect(profileMediaColumn("workspace")).toBe("workspace_photo_url");
  });

  it("URL assinada do nosso bucket é descartada do patch de perfil", () => {
    const signed = "https://x.supabase.co/storage/v1/object/sign/chefe-media/avatar/a.jpg?token=t";
    expect(isSignedMediaUrl(signed)).toBe(true);
    expect(isSignedMediaUrl("https://exemplo.com/foto.jpg")).toBe(false);
    expect(isSignedMediaUrl(PATH)).toBe(false);

    const patch = stripSignedMediaUrls({
      avatarUrl: signed,
      workspacePhotoUrl: `bancada/${UUID}.jpg`,
      username: "chefe",
    });
    expect(patch.avatarUrl).toBeUndefined();
    expect(patch.workspacePhotoUrl).toBe(`bancada/${UUID}.jpg`);
    expect(patch.username).toBe("chefe");
  });

  it("patch de perfil aceita caminho e URL externa, recusa lixo", () => {
    expect(ProfilePatchSchema.parse({ avatarUrl: `avatar/${UUID}.jpg` }).avatarUrl).toBe(
      `avatar/${UUID}.jpg`,
    );
    expect(ProfilePatchSchema.parse({ avatarUrl: "https://exemplo.com/f.jpg" }).avatarUrl).toBe(
      "https://exemplo.com/f.jpg",
    );
    expect(() => ProfilePatchSchema.parse({ avatarUrl: "não é url nem caminho" })).toThrow();
  });
});

describe("cache de URLs no cliente", () => {
  it("serve do cache e renova antes de expirar", () => {
    let now = 1_000_000;
    const cache = new MediaUrlCache(() => now);
    cache.set(PATH, "https://x/signed", 3600);
    expect(cache.get(PATH)).toBe("https://x/signed");
    // 56 min depois: dentro da margem de renovação (5 min) → miss.
    now += 56 * 60 * 1000;
    expect(cache.get(PATH)).toBeNull();
    expect(cache.missing([PATH])).toEqual([PATH]);
  });

  it("resolve só o que falta, em lotes de até 100", async () => {
    const cache = new MediaUrlCache(() => 0);
    cache.set(PATH, "https://x/cache", 3600);
    const calls: string[][] = [];
    const paths = [PATH, ...Array.from({ length: 150 }, (_, i) => `stories/${UUID}.jpg#${i}`)];
    const resolved = await resolveMediaPaths(
      paths,
      async ({ data }) => {
        calls.push(data.paths);
        return {
          urls: Object.fromEntries(data.paths.map((p) => [p, `https://x/${p}`])),
          ttlSeconds: 3600,
        };
      },
      cache,
    );
    expect(resolved.get(PATH)).toBe("https://x/cache");
    expect(calls.map((c) => c.length)).toEqual([100, 50]);
    expect(resolved.size).toBe(151);
  });
});

describe("server functions de mídia (estático)", () => {
  const src = readFileSync(resolve(__dirname, "panel-operations.functions.ts"), "utf8");

  it("não existe mais TTL de 5 anos nem constante antiga", () => {
    expect(src).not.toContain("365 * 5");
    expect(src).not.toContain("SIGNED_URL_TTL_SECONDS");
  });

  it("registerMediaEntry persiste caminho e assina com TTL por classificação", () => {
    expect(src).toContain("[column]: data.storagePath");
    expect(src).toContain("cover_image: data.storagePath");
    expect(src).toContain("mediaUrlTtlSeconds(data.kind)");
    expect(src).toContain("arquivo não encontrado no Storage");
  });

  it("resolveMediaUrls é pública só para pasta pública, com rate limit", () => {
    expect(src).toContain("export const resolveMediaUrls");
    expect(src).toContain("canResolvePublicly");
    expect(src).toContain("mediaResolveLimiter");
    expect(src).toContain("PUBLIC_MEDIA_URL_TTL_SECONDS");
  });

  it("updateProfile descarta URL assinada antes de gravar", () => {
    expect(src).toContain("stripSignedMediaUrls(data)");
  });
});
