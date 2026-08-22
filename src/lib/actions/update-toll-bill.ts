"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  TOLL_BILL_LINE_ITEM_PRODUCT,
  UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
  UPDATE_TOLL_BILL_ERROR_WRITE_FAILED,
  buildTollBillLineItemPaymentDetails,
} from "@/lib/constants/toll-bill";
import { buildTollBillColumns, validateTollBillInput, type TollBillInput } from "@/lib/toll-bill-shared";
import { diffTollBillLineItems } from "@/lib/toll-bill/diff-toll-bill-line-items";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

const TOLL_BILL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateTollBillResult = { success: true } | { success: false; error: string };

type TollBillLineItemColumn = {
  id: string;
  challanNo: string;
  tankerNo: string;
  date: string | null;
  from: string;
  destination: string;
  lrNo: string;
  quantity: number;
  tollAmount: number;
};

function buildSobSnapshotFields(billNo: string | null, supplierName: string, item: TollBillLineItemColumn) {
  return {
    bill_no: billNo,
    loading_date: item.date,
    lr_runsheet_no: item.lrNo || null,
    tanker_no: item.tankerNo || null,
    from_location: item.from || null,
    to_location: item.destination || null,
    party_name: supplierName,
    loaded_qty: item.quantity,
    bill_value: item.tollAmount,
    payment_details: buildTollBillLineItemPaymentDetails(item.challanNo),
  };
}

export async function updateTollBill(id: string, input: TollBillInput): Promise<UpdateTollBillResult> {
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
  const lineItems = columns.line_items as TollBillLineItemColumn[];

  const { error: billError } = await supabase.from(TOLL_BILLS_TABLE).update(columns).eq("id", id);

  if (billError) {
    console.error(
      JSON.stringify({
        action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: billError.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_TOLL_BILL_ERROR_WRITE_FAILED };
  }

  const { data: existingSobRows, error: fetchError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("id, source_line_item_id")
    .eq("linked_bill_id", id)
    .is("deleted_at", null);

  if (fetchError) {
    console.error(
      JSON.stringify({
        action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: fetchError.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_TOLL_BILL_ERROR_WRITE_FAILED };
  }

  const previousLineItemIds = (existingSobRows ?? [])
    .map((row) => row.source_line_item_id)
    .filter((sourceLineItemId): sourceLineItemId is string => sourceLineItemId !== null);
  const sobRowIdByLineItemId = new Map(
    (existingSobRows ?? [])
      .filter((row) => row.source_line_item_id !== null)
      .map((row) => [row.source_line_item_id as string, row.id as string]),
  );

  const diff = diffTollBillLineItems(previousLineItemIds, lineItems);
  const lineItemById = new Map(lineItems.map((item) => [item.id, item]));

  if (diff.removeIds.length > 0) {
    const sobIdsToRemove = diff.removeIds
      .map((lineItemId) => sobRowIdByLineItemId.get(lineItemId))
      .filter((sobId): sobId is string => sobId !== undefined);

    const { error: removeError } = await supabase
      .from(STATEMENT_OF_BILLS_TABLE)
      .update({ deleted_at: new Date().toISOString() })
      .in("id", sobIdsToRemove);

    if (removeError) {
      console.error(
        JSON.stringify({
          action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
          billId: id,
          actorId: profile.id,
          error: removeError.message,
          timestamp: new Date().toISOString(),
        }),
      );
      return { success: false, error: UPDATE_TOLL_BILL_ERROR_WRITE_FAILED };
    }
  }

  for (const lineItemId of diff.updateIds) {
    const item = lineItemById.get(lineItemId);
    const sobId = sobRowIdByLineItemId.get(lineItemId);
    if (!item || !sobId) continue;

    const { error: updateError } = await supabase
      .from(STATEMENT_OF_BILLS_TABLE)
      .update(buildSobSnapshotFields(columns.bill_no, columns.supplier_name, item))
      .eq("id", sobId);

    if (updateError) {
      console.error(
        JSON.stringify({
          action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
          billId: id,
          actorId: profile.id,
          error: updateError.message,
          timestamp: new Date().toISOString(),
        }),
      );
      return { success: false, error: UPDATE_TOLL_BILL_ERROR_WRITE_FAILED };
    }
  }

  if (diff.insertIds.length > 0) {
    const newSobRows = diff.insertIds
      .map((lineItemId) => lineItemById.get(lineItemId))
      .filter((item): item is TollBillLineItemColumn => item !== undefined)
      .map((item) => ({
        ...buildSobSnapshotFields(columns.bill_no, columns.supplier_name, item),
        product: TOLL_BILL_LINE_ITEM_PRODUCT,
        linked_bill_id: id,
        linked_bill_type: "toll",
        source_line_item_id: item.id,
      }));

    const { error: insertError } = await supabase.from(STATEMENT_OF_BILLS_TABLE).insert(newSobRows);

    if (insertError) {
      console.error(
        JSON.stringify({
          action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
          billId: id,
          actorId: profile.id,
          error: insertError.message,
          timestamp: new Date().toISOString(),
        }),
      );
      return { success: false, error: UPDATE_TOLL_BILL_ERROR_WRITE_FAILED };
    }
  }

  console.log(
    JSON.stringify({
      action: UPDATE_TOLL_BILL_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/generate-bill");

  return { success: true };
}
