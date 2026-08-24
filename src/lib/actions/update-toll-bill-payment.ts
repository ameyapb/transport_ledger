"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  UPDATE_TOLL_BILL_PAYMENT_ACTION_LOG_LABEL,
  UPDATE_TOLL_BILL_PAYMENT_ERROR_WRITE_FAILED,
} from "@/lib/constants/toll-bill-list";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

const TOLL_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateTollBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateTollBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateTollBillPaymentArgs = {
  id: string;
  status: UpdateTollBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

function buildPaymentUpdatePayload(
  status: UpdateTollBillPaymentStatus,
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

export async function updateTollBillPayment({
  id,
  status,
  amountReceived,
  paymentDetails,
}: UpdateTollBillPaymentArgs): Promise<UpdateTollBillPaymentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, TOLL_BILL_PAYMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const updatePayload = buildPaymentUpdatePayload(status, amountReceived, paymentDetails);
  const supabase = await createSupabaseServerClient();

  const { error: billError } = await supabase.from(TOLL_BILLS_TABLE).update(updatePayload).eq("id", id);
  if (billError) {
    return { success: false, error: UPDATE_TOLL_BILL_PAYMENT_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .update(updatePayload)
    .eq("linked_toll_bill_id", id);
  if (sobError) {
    console.error(
      JSON.stringify({
        action: UPDATE_TOLL_BILL_PAYMENT_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: sobError.message,
        note: "linked statement_of_bills rows update failed",
        timestamp: new Date().toISOString(),
      }),
    );
  }

  console.log(
    JSON.stringify({
      action: UPDATE_TOLL_BILL_PAYMENT_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}
