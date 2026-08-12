"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type EntryTypeValue = "daily-loading" | "statement-of-bills";

type EntryTypeToggleProps = {
  value: EntryTypeValue;
  onValueChange: (value: EntryTypeValue) => void;
};

const TOGGLE_TRIGGER_CLASSNAME =
  "h-10 flex-1 rounded-full px-6 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground dark:data-[state=active]:border-primary";

export function EntryTypeToggle({ value, onValueChange }: EntryTypeToggleProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as EntryTypeValue)}>
      <TabsList className="h-13 rounded-full bg-card p-1.5">
        <TabsTrigger value="daily-loading" className={TOGGLE_TRIGGER_CLASSNAME}>
          Daily Loading
        </TabsTrigger>
        <TabsTrigger value="statement-of-bills" className={TOGGLE_TRIGGER_CLASSNAME}>
          Statement of Bills
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
