"use server";

import ExcelJS from "exceljs";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportDocumentsXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportDocumentsXlsx(): Promise<ExportDocumentsXlsxResult> {
  const { partitions } = await getDocPartitionsWithData();
  const workbook = new ExcelJS.Workbook();

  for (const partition of partitions) {
    const worksheet = workbook.addWorksheet(partition.name);
    worksheet.columns = partition.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: EXPORT_COLUMN_WIDTH,
    }));
    worksheet.getRow(1).font = { bold: true };
    worksheet.addRows(partition.rows.map((row) => row.values));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
