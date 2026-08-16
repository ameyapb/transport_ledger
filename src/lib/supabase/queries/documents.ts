import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  APP_SETTINGS_TABLE,
  DEFAULT_WARN_DAYS,
  DOC_COLUMNS_TABLE,
  DOC_PARTITIONS_TABLE,
  DOC_ROWS_TABLE,
  WARN_DAYS_SETTING_KEY,
} from "@/lib/constants/documents";

export type DocColumnType = "text" | "number" | "date";

export interface DocColumn {
  id: string;
  key: string;
  label: string;
  type: DocColumnType;
  sortOrder: number;
}

export interface DocRow {
  id: string;
  values: Record<string, string>;
  ignoreAge: boolean;
}

export interface DocPartition {
  id: string;
  name: string;
  sortOrder: number;
  ageColumn: string | null;
  columns: DocColumn[];
  rows: DocRow[];
}

type PartitionRecord = { id: string; name: string; sort_order: number; age_column: string | null };
type ColumnRecord = {
  id: string;
  partition_id: string;
  key: string;
  label: string;
  type: DocColumnType;
  sort_order: number;
};
type RowRecord = { id: string; partition_id: string; values: Record<string, string>; ignore_age: boolean };

export async function getDocPartitionsWithData(): Promise<{ partitions: DocPartition[]; warnDays: number }> {
  const supabase = await createSupabaseServerClient();

  const [partitionsResult, columnsResult, rowsResult, warnDaysResult] = await Promise.all([
    supabase.from(DOC_PARTITIONS_TABLE).select("*").is("deleted_at", null).order("sort_order"),
    supabase.from(DOC_COLUMNS_TABLE).select("*").is("deleted_at", null).order("sort_order"),
    supabase.from(DOC_ROWS_TABLE).select("*").is("deleted_at", null).order("created_at"),
    supabase.from(APP_SETTINGS_TABLE).select("value").eq("key", WARN_DAYS_SETTING_KEY).maybeSingle(),
  ]);

  const partitionRecords = (partitionsResult.data ?? []) as PartitionRecord[];
  const columnRecords = (columnsResult.data ?? []) as ColumnRecord[];
  const rowRecords = (rowsResult.data ?? []) as RowRecord[];
  const warnDaysValue = warnDaysResult.data?.value;
  const warnDays = warnDaysValue !== undefined && warnDaysValue !== null ? Number(warnDaysValue) : DEFAULT_WARN_DAYS;

  const partitions: DocPartition[] = partitionRecords.map((partition) => ({
    id: partition.id,
    name: partition.name,
    sortOrder: partition.sort_order,
    ageColumn: partition.age_column,
    columns: columnRecords
      .filter((column) => column.partition_id === partition.id)
      .map((column) => ({
        id: column.id,
        key: column.key,
        label: column.label,
        type: column.type,
        sortOrder: column.sort_order,
      })),
    rows: rowRecords
      .filter((row) => row.partition_id === partition.id)
      .map((row) => ({ id: row.id, values: row.values ?? {}, ignoreAge: row.ignore_age })),
  }));

  return { partitions, warnDays };
}

export async function isDocColumnKeyTaken(partitionId: string, key: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .select("id")
    .eq("partition_id", partitionId)
    .eq("key", key)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return false;
  }

  return data !== null;
}
