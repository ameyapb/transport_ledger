import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition } from "@/lib/supabase/queries/documents";

export type PartitionStatusCounts = {
  expiredCount: number;
  warningCount: number;
  okCount: number;
};

export function computePartitionStatusCounts(partition: DocPartition, warnDays: number): PartitionStatusCounts {
  let expiredCount = 0;
  let warningCount = 0;
  let okCount = 0;

  const dateColumns = partition.columns.filter((column) => column.type === "date");

  for (const row of partition.rows) {
    for (const column of dateColumns) {
      const value = row.values[column.key] ?? "";
      const status =
        column.key === partition.ageColumn
          ? bucketVehicleAgeStatus(value, row.ignoreAge)
          : bucketExpiryStatus(value, warnDays);

      if (status === "expired") expiredCount += 1;
      else if (status === "warning") warningCount += 1;
      else if (status === "ok") okCount += 1;
    }
  }

  return { expiredCount, warningCount, okCount };
}
