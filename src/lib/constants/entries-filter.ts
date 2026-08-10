import { PAYMENT_STATUS, PAYMENT_STATUS_LABEL } from "@/lib/constants/status";
import { ENTRIES_STATUS_FILTER_ALL, type EntriesStatusFilterValue } from "@/lib/entries/filter-entries";

export const ENTRIES_FILTER_STATUS_OPTIONS: { value: EntriesStatusFilterValue; label: string }[] = [
  { value: ENTRIES_STATUS_FILTER_ALL, label: "All" },
  { value: PAYMENT_STATUS.PAID, label: PAYMENT_STATUS_LABEL[PAYMENT_STATUS.PAID] },
  { value: PAYMENT_STATUS.PARTIAL, label: PAYMENT_STATUS_LABEL[PAYMENT_STATUS.PARTIAL] },
  { value: PAYMENT_STATUS.PENDING, label: PAYMENT_STATUS_LABEL[PAYMENT_STATUS.PENDING] },
];

export const ENTRIES_SEARCH_PLACEHOLDER =
  "Search company, vehicle, shipment/LR no., driver, route, product, party...";
