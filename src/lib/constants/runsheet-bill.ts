export const RUNSHEET_BILL_REVERSE_CHARGE_OPTIONS = ["YES", "NO"] as const;
export type RunsheetBillReverseCharge = (typeof RUNSHEET_BILL_REVERSE_CHARGE_OPTIONS)[number];
export const RUNSHEET_BILL_DEFAULT_REVERSE_CHARGE: RunsheetBillReverseCharge = "YES";
export const RUNSHEET_BILL_DEFAULT_GSTIN_NA_LABEL = "Not Applicable";

export const RUNSHEET_BILL_FIELD_LABELS = {
  ioclBillNumber: "IOCL Bill Number",
  date: "Date",
  vendorCode: "Vendor Code",
  billNo: "Bill No.",
  supplierName: "Supplier Name",
  supplierAddress: "ADDRESS",
  siteAddress: "ADDRESS",
  gstinNa: "GSTIN Number (buyer)",
  gstinNumber: "GSTIN Number",
  reverseCharge: "Reverse Charge Applicable",
  placeOfSupply: "Place of Supply",
  periodFrom: "Bill For the Period - From",
  periodTo: "Bill For the Period - To",
  hsnSac: "HSN / SAC",
} as const;

export const RUNSHEET_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER = "Enter IOCL Bill Number or Bill No.";
export const RUNSHEET_BILL_VALIDATION_ERROR_MISSING_SUPPLIER = "Supplier Name is required.";
export const RUNSHEET_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM =
  "Add at least one line item with a description and a non-zero amount.";

export function buildRunsheetBillAutoDescription(siteLabel: string, formattedPeriod: string): string {
  return `${siteLabel} Transport  BILL for the period of  ${formattedPeriod}`;
}

export const SAVE_RUNSHEET_BILL_ACTION_LOG_LABEL = "save_runsheet_bill";
export const SAVE_RUNSHEET_BILL_ERROR_WRITE_FAILED = "Could not save the bill. Please try again.";
export const UPDATE_RUNSHEET_BILL_ACTION_LOG_LABEL = "update_runsheet_bill";
export const UPDATE_RUNSHEET_BILL_ERROR_WRITE_FAILED = "Could not update the bill. Please try again.";
export const UPDATE_RUNSHEET_BILL_ERROR_NOT_FOUND = "Runsheet bill not found or already deleted.";
