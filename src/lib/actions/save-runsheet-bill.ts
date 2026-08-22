"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import { amountInWords } from "@/lib/amount-in-words";
import {
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_SUPPLIER,
  SAVE_RUNSHEET_BILL_ACTION_LOG_LABEL,
  SAVE_RUNSHEET_BILL_ERROR_WRITE_FAILED,
} from "@/lib/constants/runsheet-bill";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

const RUNSHEET_BILLS_TABLE = "runsheet_bills";
const RUNSHEET_BILL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type RunsheetBillLineItemInput = { description: string; amount: string };

export type RunsheetBillInput = {
  ioclBillNumber: string;
  date: string;
  vendorCode: string;
  billNo: string;
  supplierName: string;
  supplierAddress: string;
  siteLabel: string;
  siteAddress: string;
  gstinNa: string;
  gstinNumber: string;
  reverseCharge: "YES" | "NO";
  placeOfSupply: string;
  periodFrom: string;
  periodTo: string;
  hsnSac: string;
  lineItems: RunsheetBillLineItemInput[];
};

export type SaveRunsheetBillResult = { success: true; id: string } | { success: false; error: string };

export function validateRunsheetBillInput(input: RunsheetBillInput): string | null {
  if (input.ioclBillNumber.trim().length === 0 && input.billNo.trim().length === 0) {
    return RUNSHEET_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER;
  }
  if (input.supplierName.trim().length === 0) {
    return RUNSHEET_BILL_VALIDATION_ERROR_MISSING_SUPPLIER;
  }
  const hasValidLineItem = input.lineItems.some(
    (item) => item.description.trim().length > 0 && Number(item.amount) !== 0,
  );
  if (!hasValidLineItem) {
    return RUNSHEET_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM;
  }
  return null;
}

export function buildRunsheetBillColumns(input: RunsheetBillInput) {
  const totalAmount = input.lineItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const lineItemsJson = input.lineItems.map((item, index) => ({
    id: `${index + 1}`,
    srNo: index + 1,
    description: item.description.trim(),
    amount: Number(item.amount || 0),
  }));

  return {
    iocl_bill_number: input.ioclBillNumber.trim() || null,
    bill_date: input.date || null,
    vendor_code: input.vendorCode.trim() || null,
    bill_no: input.billNo.trim() || null,
    supplier_name: input.supplierName.trim(),
    supplier_address: input.supplierAddress.trim() || null,
    site_label: input.siteLabel.trim() || null,
    site_address: input.siteAddress.trim() || null,
    gstin_na: input.gstinNa.trim() || null,
    gstin_number: input.gstinNumber.trim() || null,
    reverse_charge: input.reverseCharge,
    place_of_supply: input.placeOfSupply.trim() || null,
    period_from: input.periodFrom || null,
    period_to: input.periodTo || null,
    hsn_sac: input.hsnSac.trim() || null,
    line_items: lineItemsJson,
    total_amount: totalAmount,
    amount_in_words: amountInWords(totalAmount),
  };
}

export async function saveRunsheetBill(input: RunsheetBillInput): Promise<SaveRunsheetBillResult> {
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

  const { data: billData, error: billError } = await supabase
    .from(RUNSHEET_BILLS_TABLE)
    .insert(columns)
    .select("id")
    .single();

  if (billError || !billData) {
    console.error(
      JSON.stringify({
        action: SAVE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: billError?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: SAVE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .insert({
      bill_no: columns.bill_no ?? columns.iocl_bill_number,
      bill_date: columns.bill_date,
      to_location: columns.site_label,
      party_name: columns.supplier_name,
      bill_value: columns.total_amount,
      payment_details: columns.amount_in_words,
      linked_bill_id: billData.id,
      linked_bill_type: "runsheet",
      tanker_no: null,
      from_location: null,
      product: null,
    })
    .select("id")
    .single();

  if (sobError) {
    console.error(
      JSON.stringify({
        action: SAVE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: sobError.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: SAVE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: SAVE_RUNSHEET_BILL_ACTION_LOG_LABEL,
      billId: billData.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/generate-bill");

  return { success: true, id: billData.id };
}
