import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSingle = vi.fn();
const mockIs = vi.fn(() => ({ single: mockSingle }));
const mockEq = vi.fn(() => ({ is: mockIs }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getRunsheetBillById", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockIs.mockClear();
    mockEq.mockClear();
    mockSelect.mockClear();
    mockFrom.mockClear();
  });

  it("returns the bill row when found and not deleted", async () => {
    mockSingle.mockResolvedValue({ data: { id: "bill-1", supplier_name: "SHREE DATTA CARRIERS" }, error: null });
    const { getRunsheetBillById } = await import("./runsheet-bill-by-id");

    const result = await getRunsheetBillById("bill-1");

    expect(mockFrom).toHaveBeenCalledWith("runsheet_bills");
    expect(mockEq).toHaveBeenCalledWith("id", "bill-1");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(result).toEqual({ id: "bill-1", supplier_name: "SHREE DATTA CARRIERS" });
  });

  it("returns null when not found", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "not found" } });
    const { getRunsheetBillById } = await import("./runsheet-bill-by-id");

    const result = await getRunsheetBillById("missing");

    expect(result).toBeNull();
  });
});
