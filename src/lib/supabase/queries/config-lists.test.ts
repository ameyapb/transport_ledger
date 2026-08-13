import { describe, expect, it, vi, beforeEach } from "vitest";

const mockOrder = vi.fn();
const mockMaybeSingle = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder, maybeSingle: mockMaybeSingle }));
const mockIlike = vi.fn(() => ({ is: mockIs }));
const mockSelect = vi.fn(() => ({ is: mockIs, ilike: mockIlike }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getProducts", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("selects active values from products ordered by value", async () => {
    mockOrder.mockResolvedValue({ data: [{ value: "Diesel" }, { value: "Petrol" }], error: null });
    const { getProducts } = await import("./config-lists");

    const result = await getProducts();

    expect(mockFrom).toHaveBeenCalledWith("products");
    expect(mockSelect).toHaveBeenCalledWith("value");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("value");
    expect(result).toEqual(["Diesel", "Petrol"]);
  });

  it("returns an empty array on query error", async () => {
    mockOrder.mockResolvedValue({ data: null, error: new Error("boom") });
    const { getProducts } = await import("./config-lists");

    const result = await getProducts();

    expect(result).toEqual([]);
  });
});

describe("getDrivers", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("selects active values from drivers ordered by value", async () => {
    mockOrder.mockResolvedValue({ data: [{ value: "RAM SHARMA" }, { value: "SURESH KUMAR" }], error: null });
    const { getDrivers } = await import("./config-lists");

    const result = await getDrivers();

    expect(mockFrom).toHaveBeenCalledWith("drivers");
    expect(mockSelect).toHaveBeenCalledWith("value");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("value");
    expect(result).toEqual(["RAM SHARMA", "SURESH KUMAR"]);
  });

  it("returns an empty array on query error", async () => {
    mockOrder.mockResolvedValue({ data: null, error: new Error("boom") });
    const { getDrivers } = await import("./config-lists");

    const result = await getDrivers();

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

describe("isConfigValueTaken", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIlike.mockClear();
    mockIs.mockClear();
    mockMaybeSingle.mockReset();
  });

  it("returns true when an active row with the same case-insensitive value exists", async () => {
    mockMaybeSingle.mockResolvedValue({ data: { id: "existing-id" }, error: null });
    const { isConfigValueTaken } = await import("./config-lists");

    const result = await isConfigValueTaken("products", "mto");

    expect(mockFrom).toHaveBeenCalledWith("products");
    expect(mockIlike).toHaveBeenCalledWith("value", "mto");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(result).toBe(true);
  });

  it("returns false when no active row matches", async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    const { isConfigValueTaken } = await import("./config-lists");

    const result = await isConfigValueTaken("products", "Kerosene");

    expect(result).toBe(false);
  });

  it("returns false on query error", async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: new Error("boom") });
    const { isConfigValueTaken } = await import("./config-lists");

    const result = await isConfigValueTaken("products", "Kerosene");

    expect(result).toBe(false);
  });
});
