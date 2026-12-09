import type { ReactNode } from "react";
import { StatusBadge } from "./StatusBadge";
import type { SectionStatus } from "@/lib/flow-navigation";

export interface SectionShellProps {
  title: string;
  description: string;
  status: SectionStatus;
  /** O que falta para a seção ficar pronta (só aparece quando não é "ready"). */
  statusNote?: string;
  /** Próximos passos concretos (só aparece quando não é "ready"). */
  nextSteps?: string[];
  children?: ReactNode;
}

/**
 * Casca padrão de uma página de seção: título, descrição, selo de
 * estado honesto e, quando a seção não está pronta, um bloco explícito
 * dizendo o que falta — sem fingir funcionalidade.
 */
export function SectionShell({
  title,
  description,
  status,
  statusNote,
  nextSteps,
  children,
}: SectionShellProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <StatusBadge status={status} />
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
      </header>

      {status !== "ready" && (
        <section
          aria-label="Estado de desenvolvimento"
          className="rounded-xl border border-dashed border-border bg-background p-4"
        >
          <h2 className="text-sm font-semibold text-foreground">Estado de desenvolvimento</h2>
          {statusNote && <p className="mt-1 text-sm text-muted-foreground">{statusNote}</p>}
          {nextSteps && nextSteps.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {children}
    </div>
  );
}
