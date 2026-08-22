"use server";

import ExcelJS from "exceljs";
import { amountInWords } from "@/lib/amount-in-words";
import { formatDisplayDate } from "@/lib/format-date";
import { formatBillPeriod } from "@/lib/bill-period";
import type { TollBillRecord } from "@/lib/supabase/queries/toll-bill-by-id";

const EXPORT_WORKSHEET_NAME = "Toll Bill";
const EXPORT_COLUMN_WIDTH = 22;
const EXPORT_LINE_ITEM_HEADER = [
  "Sr.No",
  "Challan No",
  "Tanker No",
  "Date",
  "From",
  "Destination",
  "LR No",
  "Quantity",
  "Toll Amount",
];

function computeTotalAmount(record: TollBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.tollAmount, 0);
}

function metadataRows(record: TollBillRecord): [string, string][] {
  return [
    ["Bill No.", record.bill_no ?? ""],
    ["Date", formatDisplayDate(record.bill_date)],
    ["Vendor Code", record.vendor_code ?? ""],
    ["Supplier Name", record.supplier_name ?? ""],
    ["Supplier Address", record.supplier_address ?? ""],
    ["Site", record.site_label ?? ""],
    ["Site Address", record.site_address ?? ""],
    ["GSTIN Number (buyer)", record.gstin_na ?? ""],
    ["GSTIN Number", record.gstin_number ?? ""],
    ["Reverse Charge Applicable", record.reverse_charge],
    ["Place of Supply", record.place_of_supply ?? ""],
    ["Period", formatBillPeriod(record.period_from, record.period_to)],
    ["HSN/SAC", record.hsn_sac ?? ""],
  ];
}

export type ExportTollBillXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportTollBillXlsx(record: TollBillRecord): Promise<ExportTollBillXlsxResult> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);
  worksheet.columns = EXPORT_LINE_ITEM_HEADER.map(() => ({ width: EXPORT_COLUMN_WIDTH }));

  metadataRows(record).forEach(([label, value]) => worksheet.addRow([label, value]));
  worksheet.addRow([]);

  worksheet.addRow(EXPORT_LINE_ITEM_HEADER).font = { bold: true };
  record.line_items.forEach((item) =>
    worksheet.addRow([
      item.srNo,
      item.challanNo,
      item.tankerNo,
      formatDisplayDate(item.date),
      item.from,
      item.destination,
      item.lrNo,
      item.quantity,
      item.tollAmount,
    ]),
  );

  const totalAmount = computeTotalAmount(record);
  worksheet.addRow(["", "", "", "", "", "", "", "Total", totalAmount]);
  worksheet.addRow(["", "", "", "", "", "", "", "Amount in Words", amountInWords(totalAmount)]);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
