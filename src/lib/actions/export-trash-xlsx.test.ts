import { describe, expect, it, vi } from "vitest";

const mockShipmentsNot = vi.fn();
const mockShipmentsSelect = vi.fn(() => ({ not: mockShipmentsNot }));
const mockSobNot = vi.fn();
const mockSobSelect = vi.fn(() => ({ not: mockSobNot }));
const mockRunsheetNot = vi.fn();
const mockRunsheetSelect = vi.fn(() => ({ not: mockRunsheetNot }));
const mockTollNot = vi.fn();
const mockTollSelect = vi.fn(() => ({ not: mockTollNot }));

const mockFrom = vi.fn((table: string) => {
  if (table === "shipments") return { select: mockShipmentsSelect };
  if (table === "statement_of_bills") return { select: mockSobSelect };
  if (table === "runsheet_bills") return { select: mockRunsheetSelect };
  return { select: mockTollSelect };
});

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("exportTrashXlsx", () => {
  it("builds a workbook with 4 worksheets from only soft-deleted rows", async () => {
    mockShipmentsNot.mockResolvedValue({
      data: [{ id: "s1", shipment_no: "SH1", date_of_loading: "2026-08-01", deleted_at: "2026-08-01" }],
      error: null,
    });
    mockSobNot.mockResolvedValue({ data: [], error: null });
    mockRunsheetNot.mockResolvedValue({ data: [], error: null });
    mockTollNot.mockResolvedValue({ data: [], error: null });

    const { exportTrashXlsx } = await import("./export-trash-xlsx");
    const result = await exportTrashXlsx();

    expect(result.success).toBe(true);
    expect(mockShipmentsSelect).toHaveBeenCalled();
    expect(mockShipmentsNot).toHaveBeenCalledWith("deleted_at", "is", null);
  });
});
