"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_DOC_ROW_ACTION_LOG_LABEL,
  DELETE_DOC_ROW_ERROR_WRITE_FAILED,
  DOC_ROWS_TABLE,
} from "@/lib/constants/documents";

export type DeleteDocRowResult = { success: true } | { success: false; error: string };

export async function deleteDocRow({ rowId }: { rowId: string }): Promise<DeleteDocRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(DOC_ROWS_TABLE).update({ deleted_at: deletedAt }).eq("id", rowId);

  if (error) {
    return { success: false, error: DELETE_DOC_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_DOC_ROW_ACTION_LOG_LABEL,
      rowId,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
