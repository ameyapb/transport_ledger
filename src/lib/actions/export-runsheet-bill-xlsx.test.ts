import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportRunsheetBillXlsx } from "./export-runsheet-bill-xlsx";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: "B-1",
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "123 SUPPLIER ROAD",
  site_label: "Koyali Terminal",
  site_address: "KOYALI, GUJARAT",
  gstin_na: "NOT APPLICABLE",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "9965",
  line_items: [{ id: "1", srNo: 1, description: "TRANSPORT CHARGE", amount: 5000 }],
};

describe("exportRunsheetBillXlsx", () => {
  it("writes metadata rows, a line-items table, and a total row to the worksheet", async () => {
    const result = await exportRunsheetBillXlsx(RECORD);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = Buffer.from(result.base64, "base64") as any;
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];

    const rowsText: string[] = [];
    worksheet.eachRow((row) => {
      rowsText.push(row.values ? row.values.toString() : "");
    });
    const fullText = rowsText.join("\n");

    expect(fullText).toContain("IOCL-100");
    expect(fullText).toContain("SHREE DATTA CARRIERS");
    expect(fullText).toContain("Sr.No");
    expect(fullText).toContain("TRANSPORT CHARGE");
    expect(fullText).toContain("5000");
    expect(fullText).toContain("Total");
  });
});
