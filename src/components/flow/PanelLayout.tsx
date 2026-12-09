import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogoutButton } from "./LogoutButton";
import { PANEL_SECTIONS } from "@/lib/flow-navigation";
import { cn } from "@/lib/utils";

/**
 * Layout do painel profissional: sidebar no desktop, navegação
 * horizontal com rolagem no celular, topbar com alternância de tema.
 * Área privada (atrás do PinLock, na rota /painel).
 */
export function PanelLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const nav = (
    <nav aria-label="Seções do painel" className="space-y-1">
      {PANEL_SECTIONS.map((section) => {
        const active =
          section.href === "/painel" ? pathname === "/painel" : pathname.startsWith(section.href);
        const Icon = section.icon;
        return (
          <Link
            key={section.id}
            to={section.href}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{section.label}</span>
            {section.status !== "ready" && (
              <span className="text-[10px] font-normal text-muted-foreground">
                {section.status === "preparing" ? "em prep." : "planejado"}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sidebar — desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-background md:flex">
        <div className="flex items-center gap-2 border-b border-border px-4 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-black text-primary-foreground">
            C
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold">CHEFE FLOW</p>
            <p className="text-xs text-muted-foreground">Painel profissional</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{nav}</div>
        <div className="space-y-2 border-t border-border p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Área privada</span>
            <ThemeToggle />
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Topbar — celular */}
      <header className="sticky top-0 z-40 border-b border-border bg-background md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-black text-primary-foreground">
              C
            </span>
            <span className="text-sm font-bold">CHEFE FLOW</span>
          </div>
          <div className="flex items-center gap-1">
            <LogoutButton />
            <ThemeToggle />
          </div>
        </div>
        <div className="overflow-x-auto px-2 pb-2">
          <div className="flex w-max gap-1">
            {PANEL_SECTIONS.map((section) => {
              const active =
                section.href === "/painel"
                  ? pathname === "/painel"
                  : pathname.startsWith(section.href);
              const Icon = section.icon;
              return (
                <Link
                  key={section.id}
                  to={section.href}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium",
                    active
                      ? "border-border bg-secondary text-secondary-foreground"
                      : "border-border bg-background text-muted-foreground",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {section.label}
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      <main className="px-4 py-6 md:ml-64 md:px-8">{children}</main>
    </div>
  );
}
