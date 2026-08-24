"use server";

import ExcelJS from "exceljs";
import JSZip from "jszip";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { buildExportRows } from "@/lib/entries/build-export-rows";
import { exportShipmentsXlsx } from "@/lib/actions/export-shipments-xlsx";
import { STATEMENT_OF_BILLS_COLUMNS } from "@/lib/constants/statement-of-bills-columns";
import { buildStatementOfBillExportRows } from "@/lib/statement-of-bills/build-export-rows";
import { exportStatementOfBillsXlsx } from "@/lib/actions/export-statement-of-bills-xlsx";
import { getActiveShipmentsForDashboard } from "@/lib/supabase/queries/shipments";
import { getActiveStatementOfBillRows } from "@/lib/supabase/queries/statement-of-bills";
import { getActiveRunsheetBills } from "@/lib/supabase/queries/runsheet-bills";
import { getActiveTollBills } from "@/lib/supabase/queries/toll-bills";
import { getActiveAllBillsRows } from "@/lib/supabase/queries/all-bills";
import { exportTrashXlsx } from "@/lib/actions/export-trash-xlsx";
import { exportDocumentsXlsx } from "@/lib/actions/export-documents-xlsx";
import { formatCurrency } from "@/lib/format-currency";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportAllDataResult = { success: true; base64: string } | { success: false; error: string };
export type ExportAllDataDateRange = { from: string; to: string };

async function buildFlatListXlsx(
  worksheetName: string,
  columns: string[],
  rows: Record<string, unknown>[],
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(worksheetName);
  worksheet.columns = columns.map((column) => ({ header: column, key: column, width: EXPORT_COLUMN_WIDTH }));
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRows(rows);
  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);
  return nodeBuffer.toString("base64");
}

export async function exportAllData(dateRange?: ExportAllDataDateRange): Promise<ExportAllDataResult> {
  const [shipments, sobRows, runsheetBills, tollBills, allBillsRows, trashResult, documentsResult] = await Promise.all([
    getActiveShipmentsForDashboard(),
    getActiveStatementOfBillRows(),
    getActiveRunsheetBills(),
    getActiveTollBills(),
    getActiveAllBillsRows(),
    exportTrashXlsx(),
    exportDocumentsXlsx(),
  ]);

  if (!trashResult.success) return trashResult;
  if (!documentsResult.success) return documentsResult;

  const allExportColumnKeys = EXPORT_COLUMNS.map((column) => column.key);
  const entriesResult = await exportShipmentsXlsx(
    buildExportRows(shipments, allExportColumnKeys, { dateFrom: dateRange?.from, dateTo: dateRange?.to }),
    allExportColumnKeys,
  );
  if (!entriesResult.success) return entriesResult;

  const allSobColumnKeys = STATEMENT_OF_BILLS_COLUMNS.map((column) => column.key);
  const sobResult = await exportStatementOfBillsXlsx(
    buildStatementOfBillExportRows(sobRows, allSobColumnKeys, {
      search: "",
      columnFilters: [],
      dateFrom: dateRange?.from,
      dateTo: dateRange?.to,
    }),
    allSobColumnKeys,
  );
  if (!sobResult.success) return sobResult;

  const runsheetListBase64 = await buildFlatListXlsx(
    "Runsheet Bills",
    ["iocl_bill_number", "bill_no", "bill_date", "supplier_name", "site_label", "total_amount", "payment_status"],
    runsheetBills as unknown as Record<string, unknown>[],
  );
  const tollListBase64 = await buildFlatListXlsx(
    "Toll Bills",
    ["bill_no", "bill_date", "supplier_name", "site_label", "total_amount", "payment_status"],
    tollBills as unknown as Record<string, unknown>[],
  );
  const allBillsBase64 = await buildFlatListXlsx(
    "All Bills",
    ["billLabel", "billType", "billDate", "supplierName", "totalAmount", "paymentStatus"],
    allBillsRows.map((row) => ({ ...row, totalAmount: formatCurrency(row.totalAmount) })),
  );

  const zip = new JSZip();
  zip.folder("Entries")?.file("daily-entry.xlsx", entriesResult.base64, { base64: true });
  zip.folder("Entries")?.file("statement-of-bills.xlsx", sobResult.base64, { base64: true });
  zip.folder("Generated Bills")?.file("runsheet-bills.xlsx", runsheetListBase64, { base64: true });
  zip.folder("Generated Bills")?.file("toll-bills.xlsx", tollListBase64, { base64: true });
  zip.folder("Generated Bills")?.file("all-bills.xlsx", allBillsBase64, { base64: true });
  zip.folder("Trash")?.file("trash.xlsx", trashResult.base64, { base64: true });
  zip.folder("Documents")?.file("documents.xlsx", documentsResult.base64, { base64: true });

  const zipBase64 = await zip.generateAsync({ type: "base64" });

  return { success: true, base64: zipBase64 };
}
