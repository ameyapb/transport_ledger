import { Check, Loader2 } from "lucide-react";
import type { DocCellSaveStatus } from "@/hooks/use-doc-cell-autosave";
import { cn } from "@/lib/utils";

type CellSaveIndicatorProps = {
  status: DocCellSaveStatus;
};

const SAVE_INDICATOR_LABEL: Record<"saving" | "saved", string> = {
  saving: "Saving",
  saved: "Saved",
};

export function CellSaveIndicator({ status }: CellSaveIndicatorProps) {
  if (status !== "saving" && status !== "saved") {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px]",
        status === "saving" && "text-primary",
        status === "saved" && "text-ok",
      )}
    >
      {status === "saving" ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <Check className="size-3" />
      )}
      {SAVE_INDICATOR_LABEL[status]}
    </span>
  );
}
