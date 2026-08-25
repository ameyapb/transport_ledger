import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({ getCurrentProfile: () => mockGetCurrentProfile() }));

const mockEq = vi.fn();
const mockDelete = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ delete: mockDelete }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("purgeTrashItem", () => {
  it("rejects non-admin roles", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "u1", role: "user" });

    const { purgeTrashItem } = await import("./purge-trash-item");
    const result = await purgeTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  });

  it("hard-deletes the row for admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });

    const { purgeTrashItem } = await import("./purge-trash-item");
    const result = await purgeTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockDelete).toHaveBeenCalled();
    expect(mockEq).toHaveBeenCalledWith("id", "s1");
  });
});

describe("purgeTrashItems", () => {
  it("stops at the first failure and reports it", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "boom" } });

    const { purgeTrashItems } = await import("./purge-trash-item");
    const result = await purgeTrashItems([
      { id: "s1", source: "shipment" },
      { id: "s2", source: "shipment" },
    ]);

    expect(result).toEqual({ success: false, error: "Could not permanently delete this item. Please try again." });
    expect(mockEq).toHaveBeenCalledTimes(2);
  });
});
