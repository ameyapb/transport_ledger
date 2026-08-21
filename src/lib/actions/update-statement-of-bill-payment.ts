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

const STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateStatementOfBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateStatementOfBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateStatementOfBillPaymentArgs = {
  id: string;
  status: UpdateStatementOfBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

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

  const trimmedAmount = amountReceived.trim();
  const trimmedDetails = paymentDetails.trim();

  const updatePayload: { payment_status: string; amt_received?: number; payment_details?: string } = {
    payment_status: status.toUpperCase(),
  };
  if (trimmedAmount.length > 0) updatePayload.amt_received = Number(trimmedAmount);
  if (trimmedDetails.length > 0) updatePayload.payment_details = trimmedDetails.toUpperCase();

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update(updatePayload).eq("id", id);

  if (error) {
    return { success: false, error: UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED };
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
