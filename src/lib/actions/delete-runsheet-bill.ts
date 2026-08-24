"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
  DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED,
} from "@/lib/constants/runsheet-bill-list";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

export type DeleteRunsheetBillResult = { success: true } | { success: false; error: string };

export async function deleteRunsheetBill({ id }: { id: string }): Promise<DeleteRunsheetBillResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error: billError } = await supabase
    .from(RUNSHEET_BILLS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("id", id);

  if (billError) {
    return { success: false, error: DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("linked_runsheet_bill_id", id);

  if (sobError) {
    console.error(
      JSON.stringify({
        action: DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: sobError.message,
        note: "linked statement_of_bills row soft-delete failed",
        timestamp: deletedAt,
      }),
    );
  }

  console.log(
    JSON.stringify({
      action: DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
