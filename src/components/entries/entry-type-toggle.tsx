"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type EntryTypeValue = "daily-loading" | "statement-of-bills";

type EntryTypeToggleProps = {
  value: EntryTypeValue;
  onValueChange: (value: EntryTypeValue) => void;
};

const STATEMENT_OF_BILLS_TOOLTIP = "Coming in Phase 4";

export function EntryTypeToggle({ value, onValueChange }: EntryTypeToggleProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as EntryTypeValue)}>
      <TabsList className="h-auto gap-0 border border-border-strong bg-card p-[3px]">
        <TabsTrigger
          value="daily-loading"
          className="h-9 min-w-43 rounded-none px-4 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
        >
          Daily Loading
        </TabsTrigger>
        <TabsTrigger
          value="statement-of-bills"
          disabled
          title={STATEMENT_OF_BILLS_TOOLTIP}
          className="h-9 min-w-43 rounded-none px-4 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
        >
          Statement of Bills
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
