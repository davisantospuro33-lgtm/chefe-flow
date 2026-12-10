import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FlaskConical, ShieldCheck, TriangleAlert } from "lucide-react";
import { CeoGate } from "@/components/flow/CeoGate";
import { useCeoIdentity } from "@/lib/ceo-identity";
import { ContextSwitcher } from "@/components/flow/ContextSwitcher";
import { useLabMode } from "@/lib/lab-context";
import { ClientSimulation } from "@/components/flow/ClientSimulation";
import { FlowButton } from "@/components/flow/FlowButton";
import { FlowCard } from "@/components/flow/FlowCard";
import {
  labModulesFor,
  labModuleStatusLabel,
  type LabExperience,
  type LabModuleStatus,
} from "@/lib/lab-modules";
import { readAdminAudit, type AdminAuditEntry } from "@/lib/admin-audit";

export const Route = createFileRoute("/ceo")({
  component: CeoLabRoute,
  head: () => ({
    meta: [{ title: "Laboratório CEO CHEFE" }, { name: "robots", content: "noindex" }],
  }),
});

/**
 * Laboratório CEO CHEFE — ORDEM 11 (§3).
 *
 * Centro de comando privado do criador: identidade validada no servidor,
 * estado real da plataforma (sem números fictícios), navegação pelas três
 * experiências, alternância de contexto, simulação da jornada do cliente e
 * histórico local de ações administrativas.
 *
 * Tudo o que não existe de verdade aparece como NOT_CONFIGURED,
 * NOT_CONNECTED ou equivalente — nunca como funcionalidade operacional.
 */
function CeoLabRoute() {
  return (
    <CeoGate>
      <CeoLab />
    </CeoGate>
  );
}

const PLATFORM_STATE: {
  label: string;
  status: LabModuleStatus | "attention";
  detail: string;
}[] = [
  {
    label: "Autenticação",
    status: "ready",
    detail: "Sessão validada no servidor (Supabase Auth + getClaims).",
  },
  {
    label: "Identidade e vínculos",
    status: "not_configured",
    detail: "Migração de identidade preparada, NÃO aplicada (ORDEM 10).",
  },
  {
    label: "Backup e recuperação",
    status: "not_configured",
    detail: "RECOVERY_NOT_CONFIRMED — ver docs/BACKUP_AUDIT.md.",
  },
  {
    label: "PIN legado",
    status: "attention",
    detail: "Ativo como transição; desbloqueio local removido (ORDEM 10).",
  },
  {
    label: "Banco remoto",
    status: "attention",
    detail: "12 tabelas chefe_* com RLS aberto (V-03). Sem isolamento real.",
  },
  {
    label: "Produção",
    status: "ready",
    detail: "Main/produção intactas — trabalho em branch isolada.",
  },
];

const EXPERIENCE_LABELS: Record<LabExperience, string> = {
  ceo: "CEO — Governança",
  professional: "Profissional — Operação",
  client: "Cliente — Jornada",
};

function stateLabel(status: LabModuleStatus | "attention"): string {
  return status === "attention" ? "atenção" : labModuleStatusLabel(status);
}

/** Selo de estado do Laboratório (rótulo próprio, sem reutilizar o selo de seção). */
function LabBadge({ status }: { status: LabModuleStatus | "attention" }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
      {stateLabel(status)}
    </span>
  );
}

function CeoLab() {
  const { userId } = useCeoIdentity();
  const { mode, simulation } = useLabMode();
  const [audit, setAudit] = useState<AdminAuditEntry[]>(() => readAdminAudit());

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-black uppercase tracking-widest">Laboratório CEO CHEFE</h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4" />
          Identidade validada no servidor · user id {userId.slice(0, 8)}…
        </p>
      </header>

      {simulation && (
        <p className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-bold uppercase">
          <FlaskConical className="h-4 w-4" />
          Modo simulação — nenhuma reserva real, nenhuma notificação externa
        </p>
      )}

      <section aria-label="Contexto do Laboratório" className="mb-6">
        <ContextSwitcher />
      </section>

      <section aria-label="Estado da plataforma" className="mb-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider">Estado da plataforma</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_STATE.map((item) => (
            <FlowCard key={item.label}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{item.label}</h3>
                <LabBadge status={item.status} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
            </FlowCard>
          ))}
        </div>
      </section>

      <section aria-label="Primeiro profissional" className="mb-6">
        <FlowCard>
          <h2 className="text-sm font-bold uppercase tracking-wider">Primeiro profissional</h2>
          <p className="mt-1 flex items-start gap-2 text-xs text-muted-foreground">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Nenhum profissional vinculado ainda (NOT_CONFIGURED). A vinculação depende da migração
            de identidade (não aplicada) e da escolha explícita da conta do criador — ver
            docs/FIRST_PROFESSIONAL.md. Nenhum dado antigo foi atribuído automaticamente.
          </p>
        </FlowCard>
      </section>

      {(Object.keys(EXPERIENCE_LABELS) as LabExperience[]).map((experience) => (
        <section key={experience} aria-label={EXPERIENCE_LABELS[experience]} className="mb-6">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider">
            {EXPERIENCE_LABELS[experience]}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {labModulesFor(experience).map((mod) => (
              <FlowCard key={mod.id}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">{mod.label}</h3>
                  <LabBadge status={mod.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{mod.note}</p>
                {mod.href && (
                  <FlowButton asChild variant="secondary" size="sm" className="mt-3">
                    <a href={mod.href}>Abrir</a>
                  </FlowButton>
                )}
              </FlowCard>
            ))}
          </div>
        </section>
      ))}

      {mode === "client" && (
        <section aria-label="Simulação da jornada do cliente" className="mb-6">
          <ClientSimulation />
        </section>
      )}

      <section aria-label="Histórico de ações administrativas" className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider">
            Histórico de ações administrativas (local)
          </h2>
          <FlowButton variant="secondary" size="sm" onClick={() => setAudit(readAdminAudit())}>
            Atualizar
          </FlowButton>
        </div>
        {audit.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nenhuma ação registrada neste navegador ainda.
          </p>
        ) : (
          <ol className="space-y-1">
            {audit
              .slice(-10)
              .reverse()
              .map((entry) => (
                <li key={entry.id} className="text-xs text-muted-foreground">
                  <time>{new Date(entry.ts).toLocaleString("pt-BR")}</time> — {entry.action}
                  {entry.detail ? ` — ${entry.detail}` : ""}
                </li>
              ))}
          </ol>
        )}
      </section>
    </main>
  );
}
