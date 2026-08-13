import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTileTone = "default" | "warning";

type StatTileProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  tone?: StatTileTone;
};

export function StatTile({ icon: Icon, label, value, tone = "default" }: StatTileProps) {
  const isWarning = tone === "warning";

  return (
    <div className="relative bg-card px-5 pt-5 pb-4.5">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-[2.5px]",
          isWarning ? "bg-destructive" : "bg-primary",
        )}
      />
      <span
        className={cn(
          "mb-3.5 flex size-[30px] items-center justify-center rounded-md",
          isWarning ? "bg-destructive/18 text-destructive" : "bg-primary/18 text-primary",
        )}
      >
        <Icon className="size-4" />
      </span>
      <p
        className={cn(
          "mb-2 font-mono text-[30px] leading-none font-extrabold tracking-tight",
          isWarning && "text-destructive",
        )}
      >
        {value}
      </p>
      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
    </div>
  );
}
