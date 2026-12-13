// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "../..");

const BLOCKED = [
  {
    name: "configAssistantChat",
    file: "src/lib/config-ai.functions.ts",
    privilegedCalls: ["supabaseAdmin.from(", "generateText({", "requireChefeSession()"],
  },
  {
    name: "translateDailyInstruction",
    file: "src/lib/instruction-ai.functions.ts",
    privilegedCalls: ["generateText({", "requireChefeSession()"],
  },
  {
    name: "broadcastPush",
    file: "src/lib/push.functions.ts",
    privilegedCalls: ["supabaseAdmin.from(", "webpush.sendNotification(", "requireChefeSession()"],
  },
] as const;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) {
      if (entry === "node_modules") continue;
      out.push(...walk(p));
    } else if (p.endsWith(".ts") || p.endsWith(".tsx")) {
      out.push(p);
    }
  }
  return out;
}

describe("funções legadas com PIN — bloqueadas (ORDEM 13 §4)", () => {
  it.each(BLOCKED)(
    "$name: handler lança FEATURE_DISABLED e não contém chamadas privilegiadas",
    ({ file, privilegedCalls }) => {
      const src = readFileSync(resolve(SRC, file), "utf-8");
      expect(src).toContain("FEATURE_DISABLED");
      expect(src).toContain("ORDEM 13 §4");
      for (const call of privilegedCalls) {
        expect(src).not.toContain(call);
      }
      // O bloqueio é a primeira ação do handler (antes de qualquer efeito).
      const handlerIdx = src.indexOf(".handler(");
      const throwIdx = src.indexOf("throw new Error(", handlerIdx);
      expect(throwIdx).toBeGreaterThan(handlerIdx);
      const between = src.slice(handlerIdx, throwIdx);
      expect(between).not.toContain("requireChefeSession");
      expect(between).not.toContain("supabaseAdmin");
    },
  );

  it("nenhum fluxo da aplicação chama as três funções (só testes as referenciam)", () => {
    // O registro de autorização (ORDEM 16 §6) NOMEIA as funções para
    // classificá-las — nomear não é chamar; ele fica fora da varredura
    // de chamadores, como os arquivos de definição e os testes.
    const fnFiles = new Set([
      ...BLOCKED.map((b) => resolve(SRC, b.file)),
      resolve(SRC, "src/lib/server-function-authorization.ts"),
    ]);
    const callers: string[] = [];
    for (const path of walk(join(SRC, "src"))) {
      if (fnFiles.has(path) || path.endsWith(".test.ts") || path.endsWith(".test.tsx")) {
        continue;
      }
      const src = readFileSync(path, "utf-8");
      for (const { name } of BLOCKED) {
        if (src.includes(name)) callers.push(`${path}: ${name}`);
      }
    }
    expect(callers).toEqual([]);
  });
});
