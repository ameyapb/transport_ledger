"use server";

import ExcelJS from "exceljs";
import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import type { ExportRow } from "@/lib/entries/build-export-rows";

const EXPORT_WORKSHEET_NAME = "Daily Loading";
const EXPORT_COLUMN_WIDTH = 18;

export type ExportShipmentsXlsxResult =
  | { success: true; base64: string }
  | { success: false; error: string };

export async function exportShipmentsXlsx(
  rows: ExportRow[],
  columnKeys: ExportColumnKey[],
): Promise<ExportShipmentsXlsxResult> {
  const columns = EXPORT_COLUMNS.filter((column) => columnKeys.includes(column.key));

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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as any);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
