import { beforeEach, describe, expect, it, vi } from "vitest";

const mockInsert = vi.fn();
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("saveCustomLoadingParty", () => {
  beforeEach(() => {
    mockInsert.mockReset();
    mockFrom.mockClear();
  });

  it("rejects a blank value without touching the database", async () => {
    const { saveCustomLoadingParty } = await import("./save-loading-party");

    const result = await saveCustomLoadingParty("   ");

    expect(result).toEqual({ success: false, error: "Party name cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a trimmed value flagged as custom", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { saveCustomLoadingParty } = await import("./save-loading-party");

    const result = await saveCustomLoadingParty("  New Party  ");

    expect(mockFrom).toHaveBeenCalledWith("loading_party_names");
    expect(mockInsert).toHaveBeenCalledWith({ value: "New Party", is_custom: true });
    expect(result).toEqual({ success: true });
  });
});
