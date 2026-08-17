"use client";

import { Button } from "@/components/ui/button";
import { DOC_STATUS_FILTER_LABELS, type DocStatusFilterValue } from "@/lib/constants/documents-ui";
import { cn } from "@/lib/utils";

type DocumentsStatusFilterChipsProps = {
  counts: { expired: number; warning: number; ok: number };
  activeFilter: DocStatusFilterValue;
  onFilterChange: (filter: DocStatusFilterValue) => void;
};

export function DocumentsStatusFilterChips({ counts, activeFilter, onFilterChange }: DocumentsStatusFilterChipsProps) {
  const totalCount = counts.expired + counts.warning + counts.ok;
  const chipCounts: Record<DocStatusFilterValue, number> = {
    all: totalCount,
    expired: counts.expired,
    warning: counts.warning,
    ok: counts.ok,
  };

  return (
    <div className="flex items-center gap-1.5">
      {(Object.keys(DOC_STATUS_FILTER_LABELS) as DocStatusFilterValue[]).map((filter) => (
        <Button
          key={filter}
          type="button"
          variant={activeFilter === filter ? "default" : "outline"}
          size="sm"
          aria-pressed={activeFilter === filter}
          onClick={() => onFilterChange(filter)}
          className={cn("h-7 px-2.5 text-[12px]", filter === "expired" && "data-[state=active]:bg-destructive")}
        >
          {DOC_STATUS_FILTER_LABELS[filter]} {chipCounts[filter]}
        </Button>
      ))}
    </div>
  );
}
