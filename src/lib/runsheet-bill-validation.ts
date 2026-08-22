import {
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM,
  RUNSHEET_BILL_VALIDATION_ERROR_MISSING_SUPPLIER,
} from "@/lib/constants/runsheet-bill";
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
