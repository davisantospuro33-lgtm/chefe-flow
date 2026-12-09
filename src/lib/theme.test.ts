import { describe, expect, it } from "vitest";
import {
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  nextThemePreference,
  parseThemePreference,
  resolveTheme,
  themePreferenceLabel,
} from "./theme";

describe("parseThemePreference", () => {
  it("aceita light, dark e system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
  });

  it("cai para system com valor ausente ou desconhecido (compat: valores legados light/dark continuam válidos)", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference(undefined)).toBe("system");
    expect(parseThemePreference("")).toBe("system");
    expect(parseThemePreference("banana")).toBe("system");
    expect(parseThemePreference("DARK")).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("system segue o sistema operacional", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("preferência explícita vence o sistema", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("nextThemePreference", () => {
  it("cicla system → light → dark → system", () => {
    expect(nextThemePreference("system")).toBe("light");
    expect(nextThemePreference("light")).toBe("dark");
    expect(nextThemePreference("dark")).toBe("system");
  });
});

describe("themePreferenceLabel", () => {
  it("rotula as três preferências em português", () => {
    expect(themePreferenceLabel("light")).toBe("Tema claro");
    expect(themePreferenceLabel("dark")).toBe("Tema escuro");
    expect(themePreferenceLabel("system")).toBe("Tema do sistema");
  });
});

describe("THEME_INIT_SCRIPT (anti-flash)", () => {
  function runScript(stored: string | null, systemDark: boolean, storageThrows = false) {
    const classes = new Set<string>();
    const fakeDocument = {
      documentElement: {
        classList: {
          add: (c: string) => classes.add(c),
          remove: (...cs: string[]) => cs.forEach((c) => classes.delete(c)),
          contains: (c: string) => classes.has(c),
        },
        style: {} as Record<string, string>,
      },
    };
    const fakeWindow = {
      localStorage: {
        getItem: (_key: string) => {
          if (storageThrows) throw new Error("denied");
          return stored;
        },
      },
      matchMedia: (_query: string) => ({ matches: systemDark }),
    };
    // O script é autocontido: não importa nada e só usa window/document.
    const fn = new Function("window", "document", THEME_INIT_SCRIPT);
    fn(fakeWindow, fakeDocument);
    return { classes, colorScheme: fakeDocument.documentElement.style.colorScheme };
  }

  it("é autocontido e usa a mesma chave de persistência do módulo", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
    expect(THEME_INIT_SCRIPT).not.toContain("import");
    expect(THEME_INIT_SCRIPT).not.toContain("require");
  });

  it("aplica o tema persistido quando existe", () => {
    expect(runScript("light", true).classes.has("light")).toBe(true);
    expect(runScript("dark", false).classes.has("dark")).toBe(true);
  });

  it("sem preferência persistida, segue o sistema", () => {
    expect(runScript(null, true).classes.has("dark")).toBe(true);
    expect(runScript(null, false).classes.has("light")).toBe(true);
  });

  it("valor persistido inválido cai para o sistema", () => {
    expect(runScript("banana", true).classes.has("dark")).toBe(true);
  });

  it("não quebra se o localStorage lançar exceção", () => {
    expect(() => runScript(null, false, true)).not.toThrow();
    expect(runScript(null, false, true).classes.has("light")).toBe(true);
  });

  it("define colorScheme junto com a classe", () => {
    expect(runScript("dark", false).colorScheme).toBe("dark");
    expect(runScript("light", true).colorScheme).toBe("light");
  });
});
