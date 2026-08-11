import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockInsert = vi.fn();
const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ insert: mockInsert, update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("addConfigValue", () => {
  const originalDeletePin = process.env.DELETE_PIN;

  beforeEach(() => {
    process.env.DELETE_PIN = "1234";
    mockInsert.mockReset();
    mockFrom.mockClear();
  });

  afterEach(() => {
    process.env.DELETE_PIN = originalDeletePin;
  });

  it("rejects a wrong PIN without touching the database", async () => {
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "Diesel", "0000");

    expect(result).toEqual({ success: false, error: "Invalid PIN." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank value without touching the database", async () => {
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("products", "   ", "1234");

    expect(result).toEqual({ success: false, error: "Value cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a trimmed value into the given table on a correct PIN", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { addConfigValue } = await import("./config-list");

    const result = await addConfigValue("toll_eligible_locations", "  Panvel  ", "1234");

    expect(mockFrom).toHaveBeenCalledWith("toll_eligible_locations");
    expect(mockInsert).toHaveBeenCalledWith({ value: "Panvel" });
    expect(result).toEqual({ success: true });
  });
});

describe("deleteConfigValue", () => {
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
    const { deleteConfigValue } = await import("./config-list");

    const result = await deleteConfigValue("products", "id-1", "0000");

    expect(result).toEqual({ success: false, error: "Invalid PIN." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the row in the given table on a correct PIN", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteConfigValue } = await import("./config-list");

    const result = await deleteConfigValue("toll_eligible_tenders", "id-1", "1234");

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("toll_eligible_tenders");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    );
    expect(mockEq).toHaveBeenCalledWith("id", "id-1");
  });
});
