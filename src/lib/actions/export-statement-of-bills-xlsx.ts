"use server";

import ExcelJS from "exceljs";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "@/lib/statement-of-bills/build-export-rows";

const EXPORT_WORKSHEET_NAME = "Statement of Bills";
const EXPORT_COLUMN_WIDTH = 18;

export type ExportStatementOfBillsXlsxResult =
  | { success: true; base64: string }
  | { success: false; error: string };

export async function exportStatementOfBillsXlsx(
  rows: StatementOfBillExportRow[],
  columnKeys: StatementOfBillColumnKey[],
): Promise<ExportStatementOfBillsXlsxResult> {
  const columns = STATEMENT_OF_BILLS_COLUMNS.filter((column) => columnKeys.includes(column.key));

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);

  worksheet.columns = columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: EXPORT_COLUMN_WIDTH,
  }));
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRows(rows);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
