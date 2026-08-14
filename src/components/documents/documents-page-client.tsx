"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import type { DocPartition } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentsPageClientProps = {
  partitions: DocPartition[];
  warnDays: number;
  editable: boolean;
};

export function DocumentsPageClient({ partitions, warnDays, editable }: DocumentsPageClientProps) {
  const [activePartitionId, setActivePartitionId] = useState(partitions[0]?.id ?? "");

  return (
    <Tabs
      value={activePartitionId}
      onValueChange={setActivePartitionId}
      orientation="vertical"
      className="flex-row items-start gap-4"
    >
      <TabsList className="h-fit w-52 shrink-0 flex-col items-stretch gap-px rounded-none border border-border bg-card p-0">
        <span className="px-4.5 pt-2.5 pb-2.5 font-mono text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          Partitions
        </span>
        {partitions.map((partition) => (
          <TabsTrigger
            key={partition.id}
            value={partition.id}
            className={cn(
              "h-auto justify-between rounded-none border-0 border-l-2 border-l-transparent px-4.5 py-2.5 text-[13px] font-medium text-muted-foreground shadow-none",
              "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
              "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
            )}
          >
            <span className="truncate">{partition.name}</span>
            <span
              aria-hidden="true"
              className={cn(
                "rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground",
                activePartitionId === partition.id && "bg-primary/15 text-primary",
              )}
            >
              {partition.rows.length}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      {partitions.map((partition) => (
        <TabsContent key={partition.id} value={partition.id} className="min-w-0">
          <PanelSectionCard icon={FileText} title={partition.name} meta={`${partition.rows.length} rows`}>
            <DocumentsTable partition={partition} warnDays={warnDays} editable={editable} />
          </PanelSectionCard>
        </TabsContent>
      ))}
    </Tabs>
  );
}
