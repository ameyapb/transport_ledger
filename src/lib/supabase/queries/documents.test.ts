import { describe, expect, it, vi, beforeEach } from "vitest";

const mockPartitionsOrder = vi.fn();
const mockPartitionsIs = vi.fn(() => ({ order: mockPartitionsOrder }));
const mockPartitionsSelect = vi.fn(() => ({ is: mockPartitionsIs }));

const mockColumnsOrder = vi.fn();
const mockColumnsIs = vi.fn(() => ({ order: mockColumnsOrder }));
const mockColumnsSelect = vi.fn(() => ({ is: mockColumnsIs }));

const mockRowsOrder = vi.fn();
const mockRowsIs = vi.fn(() => ({ order: mockRowsOrder }));
const mockRowsSelect = vi.fn(() => ({ is: mockRowsIs }));

const mockSettingsMaybeSingle = vi.fn();
const mockSettingsEq = vi.fn(() => ({ maybeSingle: mockSettingsMaybeSingle }));
const mockSettingsSelect = vi.fn(() => ({ eq: mockSettingsEq }));

const mockFrom = vi.fn((table: string) => {
  if (table === "doc_partitions") return { select: mockPartitionsSelect };
  if (table === "doc_columns") return { select: mockColumnsSelect };
  if (table === "doc_rows") return { select: mockRowsSelect };
  if (table === "app_settings") return { select: mockSettingsSelect };
  throw new Error(`unexpected table ${table}`);
});

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getDocPartitionsWithData", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockPartitionsOrder.mockReset();
    mockColumnsOrder.mockReset();
    mockRowsOrder.mockReset();
    mockSettingsMaybeSingle.mockReset();

    mockPartitionsOrder.mockResolvedValue({
      data: [{ id: "p1", name: "Vehicle Documents", sort_order: 1, age_column: "regDate" }],
      error: null,
    });
    mockColumnsOrder.mockResolvedValue({
      data: [{ id: "c1", partition_id: "p1", key: "regDate", label: "Reg. Date", type: "date", sort_order: 1 }],
      error: null,
    });
    mockRowsOrder.mockResolvedValue({
      data: [{ id: "r1", partition_id: "p1", values: { regDate: "2020-01-01" }, ignore_age: false }],
      error: null,
    });
    mockSettingsMaybeSingle.mockResolvedValue({ data: { value: "45" }, error: null });
  });

  it("assembles partitions with nested columns and rows, and parses warnDays as a number", async () => {
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(45);
    expect(result.partitions).toEqual([
      {
        id: "p1",
        name: "Vehicle Documents",
        sortOrder: 1,
        ageColumn: "regDate",
        columns: [{ id: "c1", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 1 }],
        rows: [{ id: "r1", values: { regDate: "2020-01-01" }, ignoreAge: false }],
      },
    ]);
  });

  it("falls back to the default warnDays when app_settings has no row", async () => {
    mockSettingsMaybeSingle.mockResolvedValue({ data: null, error: null });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(30);
  });

  it("correctly parses a warnDays value of '0' as the number 0, not the fallback", async () => {
    mockSettingsMaybeSingle.mockResolvedValue({ data: { value: "0" }, error: null });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(0);
  });

  it("only includes rows belonging to their own partition", async () => {
    mockPartitionsOrder.mockResolvedValue({
      data: [
        { id: "p1", name: "Vehicle Documents", sort_order: 1, age_column: "regDate" },
        { id: "p2", name: "DSC", sort_order: 2, age_column: null },
      ],
      error: null,
    });
    mockColumnsOrder.mockResolvedValue({
      data: [
        { id: "c1", partition_id: "p1", key: "regDate", label: "Reg. Date", type: "date", sort_order: 1 },
        { id: "c2", partition_id: "p2", key: "expiryDate", label: "Expiry", type: "date", sort_order: 1 },
      ],
      error: null,
    });
    mockRowsOrder.mockResolvedValue({
      data: [
        { id: "r1", partition_id: "p1", values: {}, ignore_age: false },
        { id: "r2", partition_id: "p2", values: {}, ignore_age: false },
      ],
      error: null,
    });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.partitions.find((p) => p.id === "p1")?.rows.map((r) => r.id)).toEqual(["r1"]);
    expect(result.partitions.find((p) => p.id === "p2")?.columns.map((c) => c.id)).toEqual(["c2"]);
  });
});
