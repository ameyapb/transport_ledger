"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_PARTITION_ACTION_LOG_LABEL,
  ADD_DOC_PARTITION_ERROR_BLANK_NAME,
  ADD_DOC_PARTITION_ERROR_WRITE_FAILED,
  DOC_COLUMNS_TABLE,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE,
  DOC_PARTITIONS_TABLE,
} from "@/lib/constants/documents";

const DOC_PARTITION_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const DEFAULT_COLUMN_SORT_ORDER = 0;

export type AddDocPartitionResult =
  | { success: true; partitionId: string }
  | { success: false; error: string };

export async function addDocPartition({ name }: { name: string }): Promise<AddDocPartitionResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_PARTITION_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmedName = name.trim();
  if (trimmedName.length === 0) {
    return { success: false, error: ADD_DOC_PARTITION_ERROR_BLANK_NAME };
  }

  const supabase = await createSupabaseServerClient();

  const { data: siblingPartitions } = await supabase
    .from(DOC_PARTITIONS_TABLE)
    .select("sort_order")
    .is("deleted_at", null);

  const nextSortOrder =
    ((siblingPartitions ?? []).reduce(
      (max: number, partition: { sort_order: number }) => Math.max(max, partition.sort_order),
      -1,
    )) + 1;

  const { data: partitionData, error: partitionError } = await supabase
    .from(DOC_PARTITIONS_TABLE)
    .insert({ name: trimmedName, sort_order: nextSortOrder, age_column: null })
    .select("id")
    .single();

  if (partitionError || !partitionData) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
        name: trimmedName,
        actorId: profile.id,
        error: partitionError?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_PARTITION_ERROR_WRITE_FAILED };
  }

  const partitionId = partitionData.id;

  const { error: columnError } = await supabase.from(DOC_COLUMNS_TABLE).insert({
    partition_id: partitionId,
    key: DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY,
    label: DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL,
    type: DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE,
    sort_order: DEFAULT_COLUMN_SORT_ORDER,
  });

  if (columnError) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
        partitionId,
        actorId: profile.id,
        error: columnError.message,
        note: "partition created but default column insert failed",
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: true, partitionId };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
      partitionId,
      name: trimmedName,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, partitionId };
}
