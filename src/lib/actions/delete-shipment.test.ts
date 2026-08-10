import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("deleteShipment", () => {
  const originalDeletePin = process.env.DELETE_PIN;

  beforeEach(() => {
    process.env.DELETE_PIN = "1234";
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
  });

  afterEach(() => {
    process.env.DELETE_PIN = originalDeletePin;
  });

  it("rejects a wrong PIN without touching the database", async () => {
    const { deleteShipment } = await import("./delete-shipment");

    const result = await deleteShipment("shipment-id-1", "0000");

    expect(result).toEqual({ success: false, error: "Invalid PIN." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes on a correct PIN", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteShipment } = await import("./delete-shipment");

    const result = await deleteShipment("shipment-id-1", "1234");

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    );
    expect(mockEq).toHaveBeenCalledWith("id", "shipment-id-1");
  });
});
