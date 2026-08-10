"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENTRIES_FILTER_STATUS_OPTIONS, ENTRIES_SEARCH_PLACEHOLDER } from "@/lib/constants/entries-filter";
import type { EntriesStatusFilterValue } from "@/lib/entries/filter-entries";

type EntriesFilterBarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  paymentStatus: EntriesStatusFilterValue;
  onPaymentStatusChange: (value: EntriesStatusFilterValue) => void;
  tollStatus: EntriesStatusFilterValue;
  onTollStatusChange: (value: EntriesStatusFilterValue) => void;
};

export function EntriesFilterBar({
  search,
  onSearchChange,
  paymentStatus,
  onPaymentStatusChange,
  tollStatus,
  onTollStatusChange,
}: EntriesFilterBarProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-64 flex-1 flex-col gap-1.5">
        <Label htmlFor="entries-search">Search</Label>
        <Input
          id="entries-search"
          aria-label="Search"
          placeholder={ENTRIES_SEARCH_PLACEHOLDER}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="entries-payment-status-filter">Payment Status</Label>
        <Select
          value={paymentStatus}
          onValueChange={(value) => onPaymentStatusChange(value as EntriesStatusFilterValue)}
        >
          <SelectTrigger id="entries-payment-status-filter" aria-label="Payment Status">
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
        <Select
          value={tollStatus}
          onValueChange={(value) => onTollStatusChange(value as EntriesStatusFilterValue)}
        >
          <SelectTrigger id="entries-toll-status-filter" aria-label="Toll Status">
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
    </div>
  );
}
