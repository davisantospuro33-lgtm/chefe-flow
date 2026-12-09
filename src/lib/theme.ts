/**
 * Sistema de tema do CHEFE FLOW — identidade monocromática.
 *
 * Preferência do usuário: "light" | "dark" | "system".
 * - "system" usa a preferência do sistema operacional (prefers-color-scheme).
 * - A preferência é persistida em localStorage e aplicada na tag <html>
 *   como classe "light" ou "dark" (variante dark do Tailwind: `.dark *`).
 *
 * Compatibilidade: o ThemeToggle legado já persistia a chave "theme" com
 * valores "dark" | "light". Esses valores continuam válidos; "system" é
 * a novidade desta fundação. Valores desconhecidos caem para "system".
 */

export const THEME_STORAGE_KEY = "theme";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: ThemePreference[] = ["light", "dark", "system"];

/** Converte um valor bruto (ex.: localStorage) em preferência válida. */
export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

/** Resolve a preferência para um tema concreto, dado o sistema. */
export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

/** Próxima preferência no ciclo do botão de alternância: system → light → dark → system. */
export function nextThemePreference(preference: ThemePreference): ThemePreference {
  if (preference === "system") return "light";
  if (preference === "light") return "dark";
  return "system";
}

/** Rótulo humano da preferência, para aria-labels e menus. */
export function themePreferenceLabel(preference: ThemePreference): string {
  if (preference === "light") return "Tema claro";
  if (preference === "dark") return "Tema escuro";
  return "Tema do sistema";
}

/**
 * Script inline anti-flash: roda no <head> antes da primeira pintura,
 * aplica a classe correta em <html> e evita o flash do tema errado.
 * Espelha exatamente parseThemePreference + resolveTheme (não importar
 * este módulo aqui: o script é uma string autocontida).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=null;try{s=window.localStorage.getItem("${THEME_STORAGE_KEY}");}catch(e){}var p=(s==="light"||s==="dark"||s==="system")?s:"system";var t=p==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;var d=document.documentElement;d.classList.remove("light","dark");d.classList.add(t);d.style.colorScheme=t;}catch(e){}})();`;
