import { describe, expect, it, vi, beforeEach } from "vitest";

const mockLimit = vi.fn();
const mockOrder = vi.fn(() => ({ limit: mockLimit }));
const mockIlikeTo = vi.fn(() => ({ order: mockOrder }));
const mockIlikeFrom = vi.fn(() => ({ ilike: mockIlikeTo }));
const mockIsForRtkm = vi.fn(() => ({ ilike: mockIlikeFrom }));
const mockNeq = vi.fn();
const mockIlikeForDuplicate = vi.fn(() => ({ is: vi.fn(() => ({ maybeSingle: vi.fn() })) }));
const mockSelect = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getRtkmForRoute", () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockSelect.mockReset();
    mockIsForRtkm.mockClear();
    mockIlikeFrom.mockClear();
    mockIlikeTo.mockClear();
    mockOrder.mockClear();
    mockLimit.mockReset();
  });

  it("returns null when loadedFrom or loadedTo is blank", async () => {
    const { getRtkmForRoute } = await import("./shipment-lookups");

    expect(await getRtkmForRoute("", "Somewhere")).toBeNull();
    expect(await getRtkmForRoute("Somewhere", "")).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("returns the most recent matching row's rtkm", async () => {
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ is: mockIsForRtkm });
    mockLimit.mockResolvedValue({ data: [{ rtkm: 42 }], error: null });

    const { getRtkmForRoute } = await import("./shipment-lookups");
    const result = await getRtkmForRoute("Depot A", "Depot B");

    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(result).toBe(42);
  });

  it("returns null when no match is found", async () => {
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ is: mockIsForRtkm });
    mockLimit.mockResolvedValue({ data: [], error: null });

    const { getRtkmForRoute } = await import("./shipment-lookups");
    const result = await getRtkmForRoute("Depot A", "Depot B");

    expect(result).toBeNull();
  });
});

describe("isShipmentNoTaken", () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it("returns false immediately for a blank shipment number", async () => {
    const { isShipmentNoTaken } = await import("./shipment-lookups");

    expect(await isShipmentNoTaken("   ")).toBe(false);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("returns true when an active row with the same trimmed/lowercased number exists", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: "other-id" }, error: null });
    const is = vi.fn(() => ({ maybeSingle }));
    const ilike = vi.fn(() => ({ is }));
    mockFrom.mockReturnValue({ select: vi.fn(() => ({ ilike })) });

    const { isShipmentNoTaken } = await import("./shipment-lookups");
    const result = await isShipmentNoTaken(" SHP-001 ");

    expect(ilike).toHaveBeenCalledWith("shipment_no", "shp-001");
    expect(result).toBe(true);
  });

  it("excludes the given id (edit mode) via .neq", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const neqChain = vi.fn(() => ({ maybeSingle }));
    const is = vi.fn(() => ({ maybeSingle, neq: neqChain }));
    const ilike = vi.fn(() => ({ is }));
    mockFrom.mockReturnValue({ select: vi.fn(() => ({ ilike })) });

    const { isShipmentNoTaken } = await import("./shipment-lookups");
    const result = await isShipmentNoTaken("SHP-001", "current-id");

    expect(neqChain).toHaveBeenCalledWith("id", "current-id");
    expect(result).toBe(false);
  });
});

describe("isLrNoTaken", () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it("returns false immediately for a blank LR number", async () => {
    const { isLrNoTaken } = await import("./shipment-lookups");

    expect(await isLrNoTaken("   ")).toBe(false);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("returns true when an active row with the same trimmed/lowercased LR number exists", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: "other-id" }, error: null });
    const is = vi.fn(() => ({ maybeSingle }));
    const ilike = vi.fn(() => ({ is }));
    mockFrom.mockReturnValue({ select: vi.fn(() => ({ ilike })) });

    const { isLrNoTaken } = await import("./shipment-lookups");
    const result = await isLrNoTaken(" LR-001 ");

    expect(ilike).toHaveBeenCalledWith("lr_no", "lr-001");
    expect(result).toBe(true);
  });

  it("excludes the given id (edit mode) via .neq", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const neqChain = vi.fn(() => ({ maybeSingle }));
    const is = vi.fn(() => ({ maybeSingle, neq: neqChain }));
    const ilike = vi.fn(() => ({ is }));
    mockFrom.mockReturnValue({ select: vi.fn(() => ({ ilike })) });

    const { isLrNoTaken } = await import("./shipment-lookups");
    const result = await isLrNoTaken("LR-001", "current-id");

    expect(neqChain).toHaveBeenCalledWith("id", "current-id");
    expect(result).toBe(false);
  });
});
