"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
  DELETE_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

export type DeleteStatementOfBillRowResult = { success: true } | { success: false; error: string };

export async function deleteStatementOfBillRow({ id }: { id: string }): Promise<DeleteStatementOfBillRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update({ deleted_at: deletedAt }).eq("id", id);

  if (error) {
    return { success: false, error: DELETE_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
      rowId: id,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
