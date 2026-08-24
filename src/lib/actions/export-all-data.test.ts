import { describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

vi.mock("@/lib/supabase/queries/shipments", () => ({ getActiveShipmentsForDashboard: vi.fn(async () => []) }));
vi.mock("@/lib/supabase/queries/statement-of-bills", () => ({
  getActiveStatementOfBillRows: vi.fn(async () => []),
  STATEMENT_OF_BILLS_TABLE: "statement_of_bills",
}));
vi.mock("@/lib/supabase/queries/runsheet-bills", () => ({
  getActiveRunsheetBills: vi.fn(async () => []),
  RUNSHEET_BILLS_TABLE: "runsheet_bills",
}));
vi.mock("@/lib/supabase/queries/toll-bills", () => ({
  getActiveTollBills: vi.fn(async () => []),
  TOLL_BILLS_TABLE: "toll_bills",
}));
vi.mock("@/lib/supabase/queries/all-bills", () => ({ getActiveAllBillsRows: vi.fn(async () => []) }));
vi.mock("@/lib/actions/export-trash-xlsx", () => ({
  exportTrashXlsx: vi.fn(async () => ({ success: true, base64: "dHJhc2g=" })),
}));
vi.mock("@/lib/actions/export-documents-xlsx", () => ({
  exportDocumentsXlsx: vi.fn(async () => ({ success: true, base64: "ZG9jcw==" })),
}));

describe("exportAllData", () => {
  it("builds a ZIP with the 4 expected top-level folders", async () => {
    const { exportAllData } = await import("./export-all-data");
    const result = await exportAllData();

    expect(result.success).toBe(true);
    if (!result.success) return;

    const zip = await JSZip.loadAsync(result.base64, { base64: true });
    const topLevelFolders = new Set(Object.keys(zip.files).map((path) => path.split("/")[0]));

    expect(topLevelFolders).toEqual(new Set(["Entries", "Generated Bills", "Trash", "Documents"]));
    expect(zip.file("Trash/trash.xlsx")).not.toBeNull();
    expect(zip.file("Documents/documents.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/runsheet-bills.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/toll-bills.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/all-bills.xlsx")).not.toBeNull();
    expect(zip.file("Entries/daily-entry.xlsx")).not.toBeNull();
    expect(zip.file("Entries/statement-of-bills.xlsx")).not.toBeNull();
  });
});
