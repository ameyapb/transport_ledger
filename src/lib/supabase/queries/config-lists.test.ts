import { describe, expect, it, vi, beforeEach } from "vitest";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getTollEligibleLocations", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("selects active values from toll_eligible_locations ordered by value", async () => {
    mockOrder.mockResolvedValue({ data: [{ value: "IOCL MUMBAI" }, { value: "IOCL TROMBAY" }], error: null });
    const { getTollEligibleLocations } = await import("./config-lists");

    const result = await getTollEligibleLocations();

    expect(mockFrom).toHaveBeenCalledWith("toll_eligible_locations");
    expect(mockSelect).toHaveBeenCalledWith("value");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("value");
    expect(result).toEqual(["IOCL MUMBAI", "IOCL TROMBAY"]);
  });

  it("returns an empty array on query error", async () => {
    mockOrder.mockResolvedValue({ data: null, error: new Error("boom") });
    const { getTollEligibleLocations } = await import("./config-lists");

    const result = await getTollEligibleLocations();

    expect(result).toEqual([]);
  });
});

describe("getConfigListWithIds", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("selects id and value for the given table ordered by value", async () => {
    mockOrder.mockResolvedValue({
      data: [
        { id: "1", value: "Diesel" },
        { id: "2", value: "Petrol" },
      ],
      error: null,
    });
    const { getConfigListWithIds } = await import("./config-lists");

    const result = await getConfigListWithIds("products");

    expect(mockFrom).toHaveBeenCalledWith("products");
    expect(mockSelect).toHaveBeenCalledWith("id, value");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("value");
    expect(result).toEqual([
      { id: "1", value: "Diesel" },
      { id: "2", value: "Petrol" },
    ]);
  });

  it("returns an empty array on query error", async () => {
    mockOrder.mockResolvedValue({ data: null, error: new Error("boom") });
    const { getConfigListWithIds } = await import("./config-lists");

    const result = await getConfigListWithIds("products");

    expect(result).toEqual([]);
  });
});
