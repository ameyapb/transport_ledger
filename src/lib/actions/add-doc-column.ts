"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { isDocColumnKeyTaken } from "@/lib/supabase/queries/documents";
import { slugifyColumnKey } from "@/lib/documents/slugify-column-key";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_COLUMN_ACTION_LOG_LABEL,
  ADD_DOC_COLUMN_ERROR_BLANK_LABEL,
  ADD_DOC_COLUMN_ERROR_EMPTY_KEY,
  ADD_DOC_COLUMN_ERROR_INVALID_TYPE,
  ADD_DOC_COLUMN_ERROR_WRITE_FAILED,
  buildAddDocColumnDuplicateError,
  DOC_COLUMN_TYPES,
  DOC_COLUMNS_TABLE,
  type DocColumnTypeValue,
} from "@/lib/constants/documents";

const DOC_COLUMN_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddDocColumnResult =
  | { success: true; columnId: string }
  | { success: false; error: string };

function isDocColumnType(value: string): value is DocColumnTypeValue {
  return (DOC_COLUMN_TYPES as readonly string[]).includes(value);
}

export async function addDocColumn({
  partitionId,
  label,
  type,
}: {
  partitionId: string;
  label: string;
  type: string;
}): Promise<AddDocColumnResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_COLUMN_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmedLabel = label.trim();
  if (trimmedLabel.length === 0) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_BLANK_LABEL };
  }

  if (!isDocColumnType(type)) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_INVALID_TYPE };
  }

  const key = slugifyColumnKey(trimmedLabel);
  if (key.length === 0) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_EMPTY_KEY };
  }

  if (await isDocColumnKeyTaken(partitionId, key)) {
    return { success: false, error: buildAddDocColumnDuplicateError(trimmedLabel) };
  }

  const supabase = await createSupabaseServerClient();

  const { data: siblingColumns } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .select("sort_order")
    .eq("partition_id", partitionId)
    .is("deleted_at", null);

  const nextSortOrder =
    ((siblingColumns ?? []).reduce(
      (max: number, column: { sort_order: number }) => Math.max(max, column.sort_order),
      -1,
    )) + 1;

  const { data, error } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .insert({
      partition_id: partitionId,
      key,
      label: trimmedLabel,
      type,
      sort_order: nextSortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_COLUMN_ACTION_LOG_LABEL,
        partitionId,
        key,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_COLUMN_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_COLUMN_ACTION_LOG_LABEL,
      partitionId,
      columnId: data.id,
      key,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, columnId: data.id };
}
