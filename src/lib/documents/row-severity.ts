import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";

export function resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null {
  const dateColumns = partition.columns.filter((column) => column.type === "date");
  let worst: "expired" | "warning" | null = null;

  for (const column of dateColumns) {
    const value = row.values[column.key] ?? "";
    const status =
      column.key === partition.ageColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays);

    if (status === "expired") return "expired";
    if (status === "warning") worst = "warning";
  }

  return worst;
}
