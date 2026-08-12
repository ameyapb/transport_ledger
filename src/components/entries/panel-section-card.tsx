import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PanelSectionCardProps = {
  icon: LucideIcon;
  title: string;
  meta?: string;
  focusable?: boolean;
  className?: string;
  children: ReactNode;
};

export function PanelSectionCard({
  icon: Icon,
  title,
  meta,
  focusable = false,
  className,
  children,
}: PanelSectionCardProps) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-card",
        focusable && "transition-colors focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/15",
        className,
      )}
    >
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/20 text-primary">
          <Icon className="size-3.5" />
        </span>
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {meta !== undefined && (
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            {meta}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
