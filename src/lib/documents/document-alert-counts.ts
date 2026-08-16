import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition } from "@/lib/supabase/queries/documents";

export type DocumentAlertCounts = {
  expiredCount: number;
  warningCount: number;
};

export function computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): DocumentAlertCounts {
  let expiredCount = 0;
  let warningCount = 0;

  for (const partition of partitions) {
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
      }
    }
  }

  return { expiredCount, warningCount };
}
