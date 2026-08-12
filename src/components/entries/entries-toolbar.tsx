"use client";

import { Filter, Search, Rows3, Rows4 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENTRIES_FILTER_STATUS_OPTIONS, ENTRIES_SEARCH_PLACEHOLDER } from "@/lib/constants/entries-filter";
import type { EntriesStatusFilterValue } from "@/lib/entries/filter-entries";

type EntriesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  paymentStatus: EntriesStatusFilterValue;
  onPaymentStatusChange: (value: EntriesStatusFilterValue) => void;
  tollStatus: EntriesStatusFilterValue;
  onTollStatusChange: (value: EntriesStatusFilterValue) => void;
  resultCount: number;
  totalCount: number;
};

export function EntriesToolbar({
  search,
  onSearchChange,
  paymentStatus,
  onPaymentStatusChange,
  tollStatus,
  onTollStatusChange,
  resultCount,
  totalCount,
}: EntriesToolbarProps) {
  return (
    <div className="border border-border bg-card">
      <div className="flex items-center gap-2.5 border-b border-border px-4.5 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/20 text-primary">
          <Filter className="size-3.5" />
        </span>
        <h3 className="text-[13px] font-semibold">Filter entries</h3>
        <span className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {resultCount} of {totalCount} shown
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3.5 p-4">
        <div className="flex min-w-80 flex-1 flex-col gap-1.5">
          <Label htmlFor="entries-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="entries-search"
              aria-label="Search"
              placeholder={ENTRIES_SEARCH_PLACEHOLDER}
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-payment-status-filter">Payment Status</Label>
          <Select
            value={paymentStatus}
            onValueChange={(value) => onPaymentStatusChange(value as EntriesStatusFilterValue)}
          >
            <SelectTrigger id="entries-payment-status-filter" aria-label="Payment Status" className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-toll-status-filter">Toll Status</Label>
          <Select value={tollStatus} onValueChange={(value) => onTollStatusChange(value as EntriesStatusFilterValue)}>
            <SelectTrigger id="entries-toll-status-filter" aria-label="Toll Status" className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="hidden items-center border border-border-strong sm:flex">
          <button
            type="button"
            aria-label="Comfortable density"
            className="flex size-8.5 items-center justify-center bg-accent text-primary"
          >
            <Rows3 className="size-3.75" />
          </button>
          <button
            type="button"
            aria-label="Compact density"
            className="flex size-8.5 items-center justify-center border-l border-border-strong text-muted-foreground hover:bg-accent"
          >
            <Rows4 className="size-3.75" />
          </button>
        </div>
      </div>
    </div>
  );
}
