"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
  UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

const STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateStatementOfBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateStatementOfBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateStatementOfBillPaymentArgs = {
  id: string;
  status: UpdateStatementOfBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

function buildPaymentUpdatePayload(
  status: UpdateStatementOfBillPaymentStatus,
  amountReceived: string,
  paymentDetails: string,
): { payment_status: string; amt_received?: number; payment_details?: string } {
  const trimmedAmount = amountReceived.trim();
  const trimmedDetails = paymentDetails.trim();

  const payload: { payment_status: string; amt_received?: number; payment_details?: string } = {
    payment_status: status.toUpperCase(),
  };
  if (trimmedAmount.length > 0) payload.amt_received = Number(trimmedAmount);
  if (trimmedDetails.length > 0) payload.payment_details = trimmedDetails.toUpperCase();
  return payload;
}

export async function updateStatementOfBillPayment({
  id,
  status,
  amountReceived,
  paymentDetails,
}: UpdateStatementOfBillPaymentArgs): Promise<UpdateStatementOfBillPaymentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const updatePayload = buildPaymentUpdatePayload(status, amountReceived, paymentDetails);
  const supabase = await createSupabaseServerClient();

  const { data: linkData, error: linkFetchError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("linked_runsheet_bill_id, linked_toll_bill_id")
    .eq("id", id)
    .single();

  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update(updatePayload).eq("id", id);

  if (error) {
    return { success: false, error: UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED };
  }

  const linkedRunsheetBillId = linkFetchError ? null : (linkData?.linked_runsheet_bill_id ?? null);
  const linkedTollBillId = linkFetchError ? null : (linkData?.linked_toll_bill_id ?? null);

  const cascadeTarget = linkedRunsheetBillId
    ? { table: RUNSHEET_BILLS_TABLE, id: linkedRunsheetBillId }
    : linkedTollBillId
      ? { table: TOLL_BILLS_TABLE, id: linkedTollBillId }
      : null;

  if (cascadeTarget) {
    const { error: cascadeError } = await supabase
      .from(cascadeTarget.table)
      .update(updatePayload)
      .eq("id", cascadeTarget.id);

    if (cascadeError) {
      console.error(
        JSON.stringify({
          action: UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
          rowId: id,
          actorId: profile.id,
          error: cascadeError.message,
          note: "linked source bill update failed",
          timestamp: new Date().toISOString(),
        }),
      );
    }
  }

  console.log(
    JSON.stringify({
      action: UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
      rowId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}
