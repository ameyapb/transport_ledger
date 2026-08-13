import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockInsert = vi.fn();
const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ insert: mockInsert, update: mockUpdate }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

const mockIsConfigValueTaken = vi.fn();
vi.mock("@/lib/supabase/queries/config-lists", () => ({
  isConfigValueTaken: (...args: unknown[]) => mockIsConfigValueTaken(...args),
}));

describe("addConfigValue", () => {
  beforeEach(() => {
    mockInsert.mockReset();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockIsConfigValueTaken.mockReset();
    mockIsConfigValueTaken.mockResolvedValue(false);
  });

  it("rejects a non-admin user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "Diesel");

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects when there is no authenticated user", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "Diesel");

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank value for an admin without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "   ");

    expect(result).toEqual({ success: false, error: "Value cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a value that already exists (case-insensitive) for an admin without touching insert", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockIsConfigValueTaken.mockResolvedValue(true);
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "mto");

    expect(mockIsConfigValueTaken).toHaveBeenCalledWith("products", "mto");
    expect(result).toEqual({ success: false, error: "This value already exists." });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("inserts a trimmed value into the given table for an admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockInsert.mockResolvedValue({ error: null });
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("toll_eligible_locations", "  Panvel  ");

    expect(mockFrom).toHaveBeenCalledWith("toll_eligible_locations");
    expect(mockInsert).toHaveBeenCalledWith({ value: "Panvel" });
    expect(result).toEqual({ success: true });
  });
});

describe("deleteConfigValue", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects a non-admin user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { deleteConfigValue } = await import("./config-list");

    const result = await deleteConfigValue("products", "id-1");

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the row in the given table for an admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { deleteConfigValue } = await import("./config-list");

    const result = await deleteConfigValue("toll_eligible_tenders", "id-1");

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("toll_eligible_tenders");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    );
    expect(mockEq).toHaveBeenCalledWith("id", "id-1");
  });
});
