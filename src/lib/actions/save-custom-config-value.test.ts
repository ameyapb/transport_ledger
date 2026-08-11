import { beforeEach, describe, expect, it, vi } from "vitest";

const mockInsert = vi.fn();
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("saveCustomConfigValue", () => {
  beforeEach(() => {
    mockInsert.mockReset();
    mockFrom.mockClear();
  });

  it("rejects a blank value without touching the database", async () => {
    const { saveCustomConfigValue } = await import("./save-custom-config-value");

    const result = await saveCustomConfigValue("loading_party_names", "   ");

    expect(result).toEqual({ success: false, error: "Value cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a trimmed value flagged as custom when isCustom is set", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { saveCustomConfigValue } = await import("./save-custom-config-value");

    const result = await saveCustomConfigValue("loading_party_names", "  New Party  ", { isCustom: true });

    expect(mockFrom).toHaveBeenCalledWith("loading_party_names");
    expect(mockInsert).toHaveBeenCalledWith({ value: "New Party", is_custom: true });
    expect(result).toEqual({ success: true });
  });

  it("inserts a trimmed value without is_custom when the option is omitted", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { saveCustomConfigValue } = await import("./save-custom-config-value");

    const result = await saveCustomConfigValue("products", "  Diesel  ");

    expect(mockFrom).toHaveBeenCalledWith("products");
    expect(mockInsert).toHaveBeenCalledWith({ value: "Diesel" });
    expect(result).toEqual({ success: true });
  });
});
