import { describe, expect, it, vi } from "vitest";

const mockGetRtkmForRoute = vi.fn();
vi.mock("@/lib/supabase/queries/shipment-lookups", () => ({
  getRtkmForRoute: (...args: unknown[]) => mockGetRtkmForRoute(...args),
}));

describe("fetchRtkmForRoute", () => {
  it("delegates to getRtkmForRoute", async () => {
    mockGetRtkmForRoute.mockResolvedValue(42);
    const { fetchRtkmForRoute } = await import("./fetch-rtkm-for-route");

    const result = await fetchRtkmForRoute("A", "B");

    expect(mockGetRtkmForRoute).toHaveBeenCalledWith("A", "B");
    expect(result).toBe(42);
  });
});
