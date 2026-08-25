import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({ getCurrentProfile: () => mockGetCurrentProfile() }));

const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("restoreTrashItem", () => {
  it("rejects non-admin roles", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "u1", role: "user" });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  });

  it("restores a shipment by clearing deleted_at", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockUpdate).toHaveBeenCalledWith({ deleted_at: null });
    expect(mockEq).toHaveBeenCalledWith("id", "s1");
  });

  it("strips a dangling linked_runsheet_bill_id when restoring a statement row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });

    mockFrom.mockImplementation((table: string) => {
      if (table === "statement_of_bills") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { linked_runsheet_bill_id: "missing-bill", linked_toll_bill_id: null },
                error: null,
              }),
            }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: async () => {
              expect(payload).toEqual({ deleted_at: null, linked_runsheet_bill_id: null });
              return { error: null };
            },
          }),
        };
      }
      if (table === "runsheet_bills") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "sob1", source: "statement" });

    expect(result).toEqual({ success: true });
  });
});

describe("restoreTrashItems", () => {
  it("restores each item in sequence and returns success when all succeed", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const { restoreTrashItems } = await import("./restore-trash-item");
    const result = await restoreTrashItems([
      { id: "s1", source: "shipment" },
      { id: "d1", source: "doc" },
    ]);

    expect(result).toEqual({ success: true });
  });
});
