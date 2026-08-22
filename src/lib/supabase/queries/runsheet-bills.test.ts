import { beforeEach, describe, expect, it, vi } from "vitest";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveRunsheetBills", () => {
  beforeEach(() => {
    mockOrder.mockReset();
    mockIs.mockClear();
    mockSelect.mockClear();
    mockFrom.mockClear();
  });

  it("reads active rows ordered by bill_date descending", async () => {
    mockOrder.mockResolvedValue({
      data: [
        {
          id: "bill-1",
          iocl_bill_number: "IOCL-1",
          bill_no: null,
          bill_date: "2026-08-01",
          supplier_name: "SHREE DATTA CARRIERS",
          site_label: "Koyali Terminal",
          period_from: "2026-08-01",
          period_to: "2026-08-31",
          total_amount: 1000,
          payment_status: null,
        },
      ],
      error: null,
    });
    const { getActiveRunsheetBills } = await import("./runsheet-bills");

    const result = await getActiveRunsheetBills();

    expect(mockFrom).toHaveBeenCalledWith("runsheet_bills");
    expect(mockSelect).toHaveBeenCalledWith(
      "id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, period_from, period_to, total_amount, payment_status",
    );
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("bill_date", { ascending: false });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("bill-1");
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { getActiveRunsheetBills } = await import("./runsheet-bills");

    const result = await getActiveRunsheetBills();

    expect(result).toEqual([]);
  });
});
