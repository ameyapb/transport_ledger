"use client";

import { Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { StatementOfBillsColumnsPopover } from "./statement-of-bills-columns-popover";
import { BILLING_STATUS, BILLING_STATUS_LABEL, type BillingStatus } from "@/lib/constants/status";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";

export const STATEMENT_OF_BILLS_STATUS_FILTER_ALL = "all" as const;
export type StatementOfBillsStatusFilterValue = typeof STATEMENT_OF_BILLS_STATUS_FILTER_ALL | BillingStatus;

const SEARCH_PLACEHOLDER = "Search bill no, party, product, tanker no, route...";
const TANKER_FILTER_ALL_LABEL = "All tankers";
const STATUS_FILTER_OPTIONS: { value: StatementOfBillsStatusFilterValue; label: string }[] = [
  { value: STATEMENT_OF_BILLS_STATUS_FILTER_ALL, label: "All" },
  { value: BILLING_STATUS.PAID, label: BILLING_STATUS_LABEL[BILLING_STATUS.PAID] },
  { value: BILLING_STATUS.PARTIAL, label: BILLING_STATUS_LABEL[BILLING_STATUS.PARTIAL] },
  { value: BILLING_STATUS.PENDING, label: BILLING_STATUS_LABEL[BILLING_STATUS.PENDING] },
];

type StatementOfBillsToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  tankerNoFilter: string;
  onTankerNoFilterChange: (value: string) => void;
  knownTankerNos: string[];
  paymentStatusFilter: StatementOfBillsStatusFilterValue;
  onPaymentStatusFilterChange: (value: StatementOfBillsStatusFilterValue) => void;
  dateFrom: string;
  dateTo: string;
  onDateRangeChange: (range: { dateFrom: string; dateTo: string }) => void;
  visibleColumnKeys: StatementOfBillColumnKey[];
  onVisibleColumnKeysChange: (keys: StatementOfBillColumnKey[]) => void;
};

export function StatementOfBillsToolbar({
  search,
  onSearchChange,
  tankerNoFilter,
  onTankerNoFilterChange,
  knownTankerNos,
  paymentStatusFilter,
  onPaymentStatusFilterChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: StatementOfBillsToolbarProps) {
  return (
    <PanelSectionCard icon={Filter} title="Filters">
      <div className="flex flex-wrap items-center gap-2.5">
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={SEARCH_PLACEHOLDER}
          className="min-w-64 flex-1"
        />

        <Select value={tankerNoFilter || STATEMENT_OF_BILLS_STATUS_FILTER_ALL} onValueChange={(value) => onTankerNoFilterChange(value === STATEMENT_OF_BILLS_STATUS_FILTER_ALL ? "" : value)}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder={TANKER_FILTER_ALL_LABEL} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={STATEMENT_OF_BILLS_STATUS_FILTER_ALL}>{TANKER_FILTER_ALL_LABEL}</SelectItem>
            {knownTankerNos.map((tankerNo) => (
              <SelectItem key={tankerNo} value={tankerNo}>{tankerNo}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={paymentStatusFilter} onValueChange={(value) => onPaymentStatusFilterChange(value as StatementOfBillsStatusFilterValue)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="date"
          value={dateFrom}
          onChange={(event) => onDateRangeChange({ dateFrom: event.target.value, dateTo })}
          className="w-40"
          aria-label="Date from"
        />
        <Input
          type="date"
          value={dateTo}
          onChange={(event) => onDateRangeChange({ dateFrom, dateTo: event.target.value })}
          className="w-40"
          aria-label="Date to"
        />

        <StatementOfBillsColumnsPopover
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={onVisibleColumnKeysChange}
        />
      </div>
    </PanelSectionCard>
  );
}
