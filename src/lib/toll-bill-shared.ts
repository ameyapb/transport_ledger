import {
  TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER,
  TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM,
  TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER,
} from "@/lib/constants/toll-bill";
import { amountInWords } from "@/lib/amount-in-words";

export type TollBillLineItemInput = {
  id: string;
  challanNo: string;
  tankerNo: string;
  date: string;
  from: string;
  destination: string;
  lrNo: string;
  quantity: string;
  tollAmount: string;
};

export type TollBillInput = {
  billNo: string;
  date: string;
  vendorCode: string;
  supplierName: string;
  supplierAddress: string;
  siteLabel: string;
  siteAddress: string;
  placeOfSupply: string;
  gstinNa: string;
  gstinNumber: string;
  reverseCharge: "YES" | "NO";
  periodFrom: string;
  periodTo: string;
  hsnSac: string;
  lineItems: TollBillLineItemInput[];
};

export function validateTollBillInput(input: TollBillInput): string | null {
  if (input.billNo.trim().length === 0) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER;
  }
  if (input.supplierName.trim().length === 0) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER;
  }
  const hasValidLineItem = input.lineItems.some(
    (item) =>
      (item.challanNo.trim().length > 0 || item.tankerNo.trim().length > 0) && Number(item.tollAmount) !== 0,
  );
  if (!hasValidLineItem) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM;
  }
  return null;
}

export function buildTollBillColumns(input: TollBillInput) {
  const totalAmount = input.lineItems.reduce((sum, item) => sum + Number(item.tollAmount || 0), 0);
  const lineItemsJson = input.lineItems.map((item, index) => ({
    id: item.id,
    srNo: index + 1,
    challanNo: item.challanNo.trim(),
    tankerNo: item.tankerNo.trim(),
    date: item.date || null,
    from: item.from.trim(),
    destination: item.destination.trim(),
    lrNo: item.lrNo.trim(),
    quantity: Number(item.quantity || 0),
    tollAmount: Number(item.tollAmount || 0),
  }));

  return {
    bill_no: input.billNo.trim(),
    bill_date: input.date || null,
    vendor_code: input.vendorCode.trim() || null,
    supplier_name: input.supplierName.trim(),
    supplier_address: input.supplierAddress.trim() || null,
    site_label: input.siteLabel.trim() || null,
    site_address: input.siteAddress.trim() || null,
    place_of_supply: input.placeOfSupply.trim() || null,
    gstin_na: input.gstinNa.trim() || null,
    gstin_number: input.gstinNumber.trim() || null,
    reverse_charge: input.reverseCharge,
    period_from: input.periodFrom || null,
    period_to: input.periodTo || null,
    hsn_sac: input.hsnSac.trim() || null,
    line_items: lineItemsJson,
    total_amount: totalAmount,
    amount_in_words: amountInWords(totalAmount),
  };
}
