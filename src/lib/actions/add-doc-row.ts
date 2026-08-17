"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_ROW_ACTION_LOG_LABEL,
  ADD_DOC_ROW_ERROR_WRITE_FAILED,
  DOC_ROWS_TABLE,
} from "@/lib/constants/documents";

const DOC_ROW_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddDocRowResult = { success: true; rowId: string } | { success: false; error: string };

export async function addDocRow({
  partitionId,
  values,
}: {
  partitionId: string;
  values: Record<string, string>;
}): Promise<AddDocRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_ROW_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(DOC_ROWS_TABLE)
    .insert({ partition_id: partitionId, values })
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_ROW_ACTION_LOG_LABEL,
        partitionId,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_ROW_ACTION_LOG_LABEL,
      partitionId,
      rowId: data.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, rowId: data.id };
}
