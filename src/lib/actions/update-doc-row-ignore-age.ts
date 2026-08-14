"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import { DOC_ROWS_TABLE, UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL } from "@/lib/constants/documents";

const DOC_CELL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const UPDATE_DOC_ROW_IGNORE_AGE_ERROR_WRITE_FAILED = "Could not save the value. Please try again.";

export type UpdateDocRowIgnoreAgeResult = { success: true } | { success: false; error: string };

export async function updateDocRowIgnoreAge({
  rowId,
  ignoreAge,
}: {
  rowId: string;
  ignoreAge: boolean;
}): Promise<UpdateDocRowIgnoreAgeResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_CELL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(DOC_ROWS_TABLE).update({ ignore_age: ignoreAge }).eq("id", rowId);

  if (error) {
    console.error(
      JSON.stringify({
        action: UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL,
        rowId,
        actorId: profile.id,
        error: error.message,
        errorCode: error.code,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_DOC_ROW_IGNORE_AGE_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
