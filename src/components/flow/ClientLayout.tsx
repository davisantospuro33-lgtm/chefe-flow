import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CLIENT_SECTIONS } from "@/lib/flow-navigation";
import { cn } from "@/lib/utils";

/**
 * Layout da experiência do cliente: cabeçalho com navegação e
 * alternância de tema, área pública. No celular a navegação rola
 * horizontalmente abaixo do cabeçalho.
 */
export function ClientLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-black text-primary-foreground">
              C
            </span>
            <span className="text-sm font-bold">CHEFE FLOW</span>
          </Link>
          <nav aria-label="Experiência do cliente" className="flex items-center gap-1">
            {CLIENT_SECTIONS.map((section) => {
              const active = pathname === section.href;
              return (
                <Link
                  key={section.id}
                  to={section.href}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                    active
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {section.label}
                </Link>
              );
            })}
            <span className="ml-1">
              <ThemeToggle />
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>

      <footer className="border-t border-border py-4">
        <p className="text-center text-xs text-muted-foreground">
          CHEFE FLOW — plataforma universal de atendimento
        </p>
      </footer>
    </div>
  );
}
