"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  UPDATE_RUNSHEET_BILL_ACTION_LOG_LABEL,
  UPDATE_RUNSHEET_BILL_ERROR_WRITE_FAILED,
} from "@/lib/constants/runsheet-bill";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { buildRunsheetBillColumns, validateRunsheetBillInput } from "@/lib/runsheet-bill-shared";
import type { RunsheetBillInput } from "./save-runsheet-bill";

const RUNSHEET_BILLS_TABLE = "runsheet_bills";
const RUNSHEET_BILL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateRunsheetBillResult = { success: true } | { success: false; error: string };

export async function updateRunsheetBill(
  id: string,
  input: RunsheetBillInput,
): Promise<UpdateRunsheetBillResult> {
  const validationError = validateRunsheetBillInput(input);
  if (validationError) {
    return { success: false, error: validationError };
  }

  const profile = await getCurrentProfile();
  if (!hasRole(profile, RUNSHEET_BILL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const columns = buildRunsheetBillColumns(input);

  const { error: billError } = await supabase.from(RUNSHEET_BILLS_TABLE).update(columns).eq("id", id);

  if (billError) {
    console.error(
      JSON.stringify({
        action: UPDATE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: billError.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .update({
      bill_no: columns.bill_no ?? columns.iocl_bill_number,
      bill_date: columns.bill_date,
      to_location: columns.site_label,
      party_name: columns.supplier_name,
      bill_value: columns.total_amount,
      payment_details: columns.amount_in_words,
    })
    .eq("linked_runsheet_bill_id", id);

  if (sobError) {
    console.error(
      JSON.stringify({
        action: UPDATE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: sobError.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: UPDATE_RUNSHEET_BILL_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/generate-bill");

  return { success: true };
}
