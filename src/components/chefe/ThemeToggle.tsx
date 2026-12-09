/**
 * Compatibilidade: o ThemeToggle legado vivia aqui com estado próprio
 * (localStorage "theme", sem preferência de sistema). A implementação
 * canônica agora é `src/components/theme/ThemeToggle.tsx`, alimentada
 * pelo ThemeProvider. Este arquivo só re-exporta para não quebrar os
 * imports existentes (ChefeHeader, painel).
 */
export { ThemeToggle } from "../theme/ThemeToggle";
