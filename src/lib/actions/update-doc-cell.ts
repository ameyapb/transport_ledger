"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import { SET_DOC_ROW_VALUE_RPC, UPDATE_DOC_CELL_ACTION_LOG_LABEL } from "@/lib/constants/documents";

const DOC_CELL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const UPDATE_DOC_CELL_ERROR_WRITE_FAILED = "Could not save the value. Please try again.";

export type UpdateDocCellResult = { success: true } | { success: false; error: string };

export async function updateDocCellValue({
  rowId,
  columnKey,
  value,
}: {
  rowId: string;
  columnKey: string;
  value: string;
}): Promise<UpdateDocCellResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_CELL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(SET_DOC_ROW_VALUE_RPC, {
    p_row_id: rowId,
    p_key: columnKey,
    p_value: value,
  });

  if (error) {
    console.error(
      JSON.stringify({
        action: UPDATE_DOC_CELL_ACTION_LOG_LABEL,
        rowId,
        columnKey,
        actorId: profile.id,
        error: error.message,
        errorCode: error.code,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_DOC_CELL_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
