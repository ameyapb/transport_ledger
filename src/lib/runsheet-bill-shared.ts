import {
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_SUPPLIER,
} from "@/lib/constants/runsheet-bill";
import { amountInWords } from "@/lib/amount-in-words";
import type { RunsheetBillInput } from "@/lib/actions/save-runsheet-bill";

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
