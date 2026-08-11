import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportShipmentsXlsx } from "./export-shipments-xlsx";

describe("exportShipmentsXlsx", () => {
  it("produces a base64 xlsx buffer readable back by exceljs with the expected header + values", async () => {
    const rows = [{ sr_no: 1, vehicle_no: "MH01AB1234" }] as never;
    const result = await exportShipmentsXlsx(rows, ["sr_no", "vehicle_no"] as never);

    expect(result.success).toBe(true);
    if (!result.success) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = Buffer.from(result.base64, "base64") as any;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];

    expect(worksheet.getRow(1).getCell(1).value).toBe("SR No");
    expect(worksheet.getRow(1).getCell(2).value).toBe("Vehicle No");
    expect(worksheet.getRow(2).getCell(1).value).toBe(1);
    expect(worksheet.getRow(2).getCell(2).value).toBe("MH01AB1234");
  });

  it("returns success with an empty-but-valid workbook for zero rows", async () => {
    const result = await exportShipmentsXlsx([], ["sr_no"] as never);
    expect(result.success).toBe(true);
  });
});
