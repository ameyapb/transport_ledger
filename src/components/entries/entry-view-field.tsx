import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ViewFieldVariant = "default" | "muted" | "destructive";

type ViewFieldProps = {
  label: string;
  value: ReactNode;
  variant?: ViewFieldVariant;
  mono?: boolean;
  className?: string;
};

const VIEW_FIELD_VARIANT_CLASSES: Record<ViewFieldVariant, string> = {
  default: "",
  muted: "text-muted-foreground italic",
  destructive: "text-destructive",
};

export function ViewField({ label, value, variant = "default", mono = false, className }: ViewFieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <span className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
      <span
        className={cn(
          "text-[13px] font-medium break-words",
          mono && "font-mono",
          VIEW_FIELD_VARIANT_CLASSES[variant],
        )}
      >
        {value}
      </span>
    </div>
  );
}
