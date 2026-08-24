"use server";

import ExcelJS from "exceljs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportTrashXlsxResult = { success: true; base64: string } | { success: false; error: string };

type TrashSheetSpec = { table: string; worksheetName: string; columns: string[] };

const TRASH_SHEET_SPECS: TrashSheetSpec[] = [
  { table: "shipments", worksheetName: "Entries", columns: ["id", "shipment_no", "date_of_loading", "deleted_at"] },
  {
    table: "statement_of_bills",
    worksheetName: "Statement of Bills",
    columns: ["id", "bill_no", "tanker_no", "deleted_at"],
  },
  {
    table: "runsheet_bills",
    worksheetName: "Runsheet Bills",
    columns: ["id", "iocl_bill_number", "bill_no", "deleted_at"],
  },
  { table: "toll_bills", worksheetName: "Toll Bills", columns: ["id", "bill_no", "deleted_at"] },
];

export async function exportTrashXlsx(): Promise<ExportTrashXlsxResult> {
  const supabase = await createSupabaseServerClient();
  const workbook = new ExcelJS.Workbook();

  for (const spec of TRASH_SHEET_SPECS) {
    const { data, error } = await supabase
      .from(spec.table)
      .select(spec.columns.join(", "))
      .not("deleted_at", "is", null);

    const worksheet = workbook.addWorksheet(spec.worksheetName);
    worksheet.columns = spec.columns.map((column) => ({ header: column, key: column, width: EXPORT_COLUMN_WIDTH }));
    worksheet.getRow(1).font = { bold: true };
    if (!error && data) worksheet.addRows(data as unknown as Record<string, unknown>[]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
