import { computePartitionStatusCounts } from "@/lib/documents/partition-status-counts";
import type { DocPartition } from "@/lib/supabase/queries/documents";

export type DocumentAlertCounts = {
  expiredCount: number;
  warningCount: number;
  okCount: number;
};

export function computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): DocumentAlertCounts {
  let expiredCount = 0;
  let warningCount = 0;
  let okCount = 0;

  for (const partition of partitions) {
    const partitionCounts = computePartitionStatusCounts(partition, warnDays);
    expiredCount += partitionCounts.expiredCount;
    warningCount += partitionCounts.warningCount;
    okCount += partitionCounts.okCount;
  }

  return { expiredCount, warningCount, okCount };
}
