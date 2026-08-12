"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfigListEditor } from "./config-list-editor";
import type { ConfigListRow } from "@/lib/supabase/queries/config-lists";
import {
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  TOLL_ELIGIBLE_LOCATIONS_TABLE,
  TOLL_ELIGIBLE_TENDERS_TABLE,
  type ConfigListTable,
} from "@/lib/constants/shipment";
import { cn } from "@/lib/utils";

type SettingsPageClientProps = {
  tollEligibleLocations: ConfigListRow[];
  tollEligibleTenders: ConfigListRow[];
  products: ConfigListRow[];
  loadingPartyNames: ConfigListRow[];
};

type SettingsVocabulary = {
  tab: string;
  table: ConfigListTable;
  label: string;
  description: string;
  values: ConfigListRow[];
};

export function SettingsPageClient({
  tollEligibleLocations,
  tollEligibleTenders,
  products,
  loadingPartyNames,
}: SettingsPageClientProps) {
  const vocabularies: SettingsVocabulary[] = [
    {
      tab: TOLL_ELIGIBLE_LOCATIONS_TABLE,
      table: TOLL_ELIGIBLE_LOCATIONS_TABLE,
      label: "Toll-Eligible Locations",
      description: "Locations that trigger a toll calculation when used as Loaded From or Loaded To on an entry.",
      values: tollEligibleLocations,
    },
    {
      tab: TOLL_ELIGIBLE_TENDERS_TABLE,
      table: TOLL_ELIGIBLE_TENDERS_TABLE,
      label: "Toll-Eligible Tenders",
      description: "Tender companies that trigger a toll calculation when selected on an entry.",
      values: tollEligibleTenders,
    },
    {
      tab: PRODUCTS_TABLE,
      table: PRODUCTS_TABLE,
      label: "Products",
      description: "Cargo and petroleum products offered as suggestions on the entry form.",
      values: products,
    },
    {
      tab: LOADING_PARTY_NAMES_TABLE,
      table: LOADING_PARTY_NAMES_TABLE,
      label: "Loading Party Names",
      description: "Refineries and depots offered as suggestions for the loading party on an entry.",
      values: loadingPartyNames,
    },
  ];

  const [activeTab, setActiveTab] = useState(vocabularies[0].tab);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="flex-row gap-0">
      <TabsList className="h-fit w-44 shrink-0 flex-col items-stretch gap-px rounded-none border-r border-border bg-transparent p-0">
        <span className="px-3.5 pt-1 pb-2 font-mono text-[10.5px] font-bold tracking-wider text-muted-foreground uppercase">
          Vocabularies
        </span>
        {vocabularies.map((vocabulary) => (
          <TabsTrigger
            key={vocabulary.tab}
            value={vocabulary.tab}
            className={cn(
              "h-auto justify-between rounded-none border-0 border-l-2 border-l-transparent px-3.5 py-1.75 text-[12.5px] font-medium text-muted-foreground shadow-none",
              "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
              "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
            )}
          >
            <span className="truncate">{vocabulary.label}</span>
            <span
              aria-hidden="true"
              className={cn(
                "font-mono text-[10.5px] font-medium text-muted-foreground",
                activeTab === vocabulary.tab && "text-primary",
              )}
            >
              {vocabulary.values.length}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      {vocabularies.map((vocabulary) => (
        <TabsContent key={vocabulary.tab} value={vocabulary.tab} className="min-w-0 px-6 py-5.5">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-[15px] font-bold">{vocabulary.label}</h3>
            <span className="text-xs text-muted-foreground">{vocabulary.values.length} values</span>
          </div>
          <p className="mb-4.5 text-[12.5px] leading-relaxed text-muted-foreground">{vocabulary.description}</p>

          <ConfigListEditor label={vocabulary.label} table={vocabulary.table} initialValues={vocabulary.values} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
