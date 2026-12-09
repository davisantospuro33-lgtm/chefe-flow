import { Check, Clock, CalendarClock } from "lucide-react";
import { SECTION_STATUS_LABEL, type SectionStatus } from "@/lib/flow-navigation";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<SectionStatus, { icon: typeof Check; className: string }> = {
  ready: { icon: Check, className: "border-border bg-secondary text-secondary-foreground" },
  preparing: { icon: Clock, className: "border-border bg-background text-muted-foreground" },
  planned: {
    icon: CalendarClock,
    className: "border-dashed border-border bg-background text-muted-foreground",
  },
};

/** Selo honesto de estado de uma seção ou módulo. */
export function StatusBadge({ status, className }: { status: SectionStatus; className?: string }) {
  const { icon: Icon, className: style } = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {SECTION_STATUS_LABEL[status]}
    </span>
  );
}
