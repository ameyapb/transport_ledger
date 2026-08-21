import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportStatementOfBillsXlsx } from "./export-statement-of-bills-xlsx";

describe("exportStatementOfBillsXlsx", () => {
  it("produces a workbook whose header row matches the selected columns' labels", async () => {
    const result = await exportStatementOfBillsXlsx(
      [{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }],
      ["bill_no", "bill_value"],
    );
    expect(result.success).toBe(true);
    if (!result.success) return;

    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = Buffer.from(result.base64, "base64") as any;
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];
    expect(worksheet.getRow(1).getCell(1).value).toBe("Bill No");
    expect(worksheet.getRow(1).getCell(2).value).toBe("Bill Value");
    expect(worksheet.getRow(2).getCell(1).value).toBe("IOCL-100");
  });
});
