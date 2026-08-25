import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE, DOC_PARTITIONS_TABLE } from "@/lib/constants/documents";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  type TrashSource,
} from "@/lib/constants/trash";

export type TrashItem = {
  id: string;
  source: TrashSource;
  deletedAt: string;
  title: string;
  subtitle: string | null;
  partitionId: string | null;
};

const UNTITLED_ENTRY_LABEL = "Untitled entry";
const UNTITLED_ROW_LABEL = "Untitled row";
const UNKNOWN_PARTITION_LABEL = "Unknown partition";

type TrashedShipmentRecord = {
  id: string;
  deleted_at: string;
  shipment_no: string | null;
  vehicle_no: string | null;
  date_of_loading: string | null;
};

type TrashedStatementRecord = {
  id: string;
  deleted_at: string;
  bill_no: string | null;
  tanker_no: string | null;
  party_name: string | null;
};

type TrashedDocRowRecord = {
  id: string;
  deleted_at: string;
  partition_id: string;
  values: Record<string, string> | null;
};

async function fetchTrashedShipments(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("id, deleted_at, shipment_no, vehicle_no, date_of_loading")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error || !data) return [];

  return (data as TrashedShipmentRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_SHIPMENT,
    deletedAt: record.deleted_at,
    title: record.shipment_no || record.vehicle_no || UNTITLED_ENTRY_LABEL,
    subtitle: record.date_of_loading,
    partitionId: null,
  }));
}

async function fetchTrashedStatementRows(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("id, deleted_at, bill_no, tanker_no, party_name")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error || !data) return [];

  return (data as TrashedStatementRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_STATEMENT,
    deletedAt: record.deleted_at,
    title: record.bill_no || record.tanker_no || UNTITLED_ROW_LABEL,
    subtitle: record.party_name,
    partitionId: null,
  }));
}

function firstNonEmptyValue(values: Record<string, string> | null): string | null {
  if (!values) return null;
  for (const key of Object.keys(values)) {
    const value = values[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return null;
}

async function fetchTrashedDocRows(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const [rowsResult, partitionsResult] = await Promise.all([
    supabase
      .from(DOC_ROWS_TABLE)
      .select("id, deleted_at, partition_id, values")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase.from(DOC_PARTITIONS_TABLE).select("id, name"),
  ]);

  if (rowsResult.error || !rowsResult.data) return [];

  const partitionNameById = new Map<string, string>(
    ((partitionsResult.data ?? []) as { id: string; name: string }[]).map((partition) => [
      partition.id,
      partition.name,
    ]),
  );

  return (rowsResult.data as TrashedDocRowRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_DOC,
    deletedAt: record.deleted_at,
    title: firstNonEmptyValue(record.values) ?? UNTITLED_ROW_LABEL,
    subtitle: partitionNameById.get(record.partition_id) ?? UNKNOWN_PARTITION_LABEL,
    partitionId: record.partition_id,
  }));
}

export async function getTrashedItems(): Promise<TrashItem[]> {
  const [shipments, statementRows, docRows] = await Promise.all([
    fetchTrashedShipments(),
    fetchTrashedStatementRows(),
    fetchTrashedDocRows(),
  ]);

  return [...shipments, ...statementRows, ...docRows].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
