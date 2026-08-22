"use server";

import ExcelJS from "exceljs";
import { amountInWords } from "@/lib/amount-in-words";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const EXPORT_WORKSHEET_NAME = "Runsheet Bill";
const EXPORT_COLUMN_WIDTH = 28;
const EXPORT_LINE_ITEM_HEADER = ["Sr.No", "Description", "Amount"];

function computeTotalAmount(record: RunsheetBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.amount, 0);
}

function metadataRows(record: RunsheetBillRecord): [string, string][] {
  return [
    ["IOCL Bill No.", record.iocl_bill_number ?? ""],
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
    ["Period", formatRunsheetBillPeriod(record.period_from, record.period_to)],
    ["HSN/SAC", record.hsn_sac ?? ""],
  ];
}

export type ExportRunsheetBillXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportRunsheetBillXlsx(record: RunsheetBillRecord): Promise<ExportRunsheetBillXlsxResult> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);
  worksheet.columns = [{ width: EXPORT_COLUMN_WIDTH }, { width: EXPORT_COLUMN_WIDTH }, { width: EXPORT_COLUMN_WIDTH }];

  metadataRows(record).forEach(([label, value]) => worksheet.addRow([label, value]));
  worksheet.addRow([]);

  worksheet.addRow(EXPORT_LINE_ITEM_HEADER).font = { bold: true };
  record.line_items.forEach((item) => worksheet.addRow([item.srNo, item.description, item.amount]));

  const totalAmount = computeTotalAmount(record);
  worksheet.addRow(["", "Total", totalAmount]);
  worksheet.addRow(["", "Amount in Words", amountInWords(totalAmount)]);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
