"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  SAVE_TOLL_BILL_ACTION_LOG_LABEL,
  SAVE_TOLL_BILL_ERROR_WRITE_FAILED,
  TOLL_BILL_LINE_ITEM_PRODUCT,
  buildTollBillLineItemPaymentDetails,
} from "@/lib/constants/toll-bill";
import { buildTollBillColumns, validateTollBillInput, type TollBillInput } from "@/lib/toll-bill-shared";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

const TOLL_BILL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type { TollBillInput } from "@/lib/toll-bill-shared";

export type SaveTollBillResult = { success: true; id: string } | { success: false; error: string };

export async function saveTollBill(input: TollBillInput): Promise<SaveTollBillResult> {
  const validationError = validateTollBillInput(input);
  if (validationError) {
    return { success: false, error: validationError };
  }

  const profile = await getCurrentProfile();
  if (!hasRole(profile, TOLL_BILL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const columns = buildTollBillColumns(input);

  const { data: billData, error: billError } = await supabase
    .from(TOLL_BILLS_TABLE)
    .insert(columns)
    .select("id")
    .single();

  if (billError || !billData) {
    console.error(
      JSON.stringify({
        action: SAVE_TOLL_BILL_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: billError?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: SAVE_TOLL_BILL_ERROR_WRITE_FAILED };
  }

  const lineItems = columns.line_items as Array<{
    id: string;
    challanNo: string;
    tankerNo: string;
    date: string | null;
    from: string;
    destination: string;
    lrNo: string;
    quantity: number;
    tollAmount: number;
  }>;

  const sobRows = lineItems.map((item) => ({
    bill_no: columns.bill_no,
    bill_date: columns.bill_date,
    loading_date: item.date,
    lr_runsheet_no: item.lrNo || null,
    tanker_no: item.tankerNo || null,
    from_location: item.from || null,
    to_location: item.destination || null,
    product: TOLL_BILL_LINE_ITEM_PRODUCT,
    party_name: columns.supplier_name,
    loaded_qty: item.quantity,
    bill_value: item.tollAmount,
    payment_details: buildTollBillLineItemPaymentDetails(item.challanNo),
    linked_bill_id: billData.id,
    linked_bill_type: "toll",
    source_line_item_id: item.id,
  }));

  if (sobRows.length > 0) {
    const { error: sobError } = await supabase.from(STATEMENT_OF_BILLS_TABLE).insert(sobRows);

    if (sobError) {
      console.error(
        JSON.stringify({
          action: SAVE_TOLL_BILL_ACTION_LOG_LABEL,
          actorId: profile.id,
          error: sobError.message,
          timestamp: new Date().toISOString(),
        }),
      );
      return { success: false, error: SAVE_TOLL_BILL_ERROR_WRITE_FAILED };
    }
  }

  console.log(
    JSON.stringify({
      action: SAVE_TOLL_BILL_ACTION_LOG_LABEL,
      billId: billData.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/generate-bill");

  return { success: true, id: billData.id };
}
