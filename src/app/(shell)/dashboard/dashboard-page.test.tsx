import { describe, expect, it, vi, beforeEach } from "vitest";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveShipmentsForDashboard", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("queries shipments filtered to active (non-deleted) rows", async () => {
    mockOrder.mockResolvedValue({ data: [{ id: "1" }], error: null });

    const { getActiveShipmentsForDashboard } = await import("./get-active-shipments-for-dashboard");
    const result = await getActiveShipmentsForDashboard();

    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(result).toEqual([{ id: "1" }]);
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { getActiveShipmentsForDashboard } = await import("./get-active-shipments-for-dashboard");
    const result = await getActiveShipmentsForDashboard();

    expect(result).toEqual([]);
  });
});
