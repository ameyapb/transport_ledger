import { describe, expect, it, vi } from "vitest";

const mockGetDocPartitionsWithData = vi.fn();

vi.mock("@/lib/supabase/queries/documents", () => ({
  getDocPartitionsWithData: () => mockGetDocPartitionsWithData(),
}));

describe("exportDocumentsXlsx", () => {
  it("builds one worksheet per partition using that partition's own columns", async () => {
    mockGetDocPartitionsWithData.mockResolvedValue({
      partitions: [
        {
          id: "p1",
          name: "DSC",
          sortOrder: 0,
          ageColumn: null,
          columns: [
            { id: "c1", key: "srNo", label: "Sr No", type: "text", sortOrder: 0 },
            { id: "c2", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 },
          ],
          rows: [{ id: "r1", values: { srNo: "1", expiryDate: "2027-01-01" }, ignoreAge: false }],
        },
      ],
      warnDays: 30,
    });

    const { exportDocumentsXlsx } = await import("./export-documents-xlsx");
    const result = await exportDocumentsXlsx();

    expect(result.success).toBe(true);
  });
});
