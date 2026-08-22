import { beforeEach, describe, expect, it, vi } from "vitest";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveBillOptionPools", () => {
  beforeEach(() => {
    mockOrder.mockReset();
    mockIs.mockClear();
    mockSelect.mockClear();
    mockFrom.mockClear();
  });

  it("groups active rows by pool_type, defaulting empty pool types to []", async () => {
    mockOrder.mockResolvedValue({
      data: [
        { id: "1", pool_type: "vendor_code", label: "11037928", metadata: {} },
        { id: "2", pool_type: "site", label: "Koyali Terminal", metadata: { address: "KOYALI TERMINAL, GUJRAT", hsnSac: "" } },
        { id: "3", pool_type: "site", label: "LBP-Trombay", metadata: { address: "LBP TROMBAY", hsnSac: "3236" } },
      ],
      error: null,
    });
    const { getActiveBillOptionPools } = await import("./bill-option-pools");

    const result = await getActiveBillOptionPools();

    expect(mockFrom).toHaveBeenCalledWith("bill_option_pools");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("label", { ascending: true });
    expect(result.vendor_code).toEqual([{ id: "1", pool_type: "vendor_code", label: "11037928", metadata: {} }]);
    expect(result.site).toHaveLength(2);
    expect(result.gstin_na).toEqual([]);
    expect(result.gstin).toEqual([]);
    expect(result.supplier).toEqual([]);
    expect(result.place_of_supply).toEqual([]);
  });

  it("returns all-empty groups when the query errors", async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { getActiveBillOptionPools } = await import("./bill-option-pools");

    const result = await getActiveBillOptionPools();

    expect(result).toEqual({
      vendor_code: [],
      supplier: [],
      site: [],
      gstin_na: [],
      gstin: [],
      place_of_supply: [],
    });
  });
});
