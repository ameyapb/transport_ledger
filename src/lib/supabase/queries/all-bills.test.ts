import { describe, expect, it, vi } from "vitest";

const mockRunsheetOrder = vi.fn();
const mockRunsheetIs = vi.fn(() => ({ order: mockRunsheetOrder }));
const mockRunsheetSelect = vi.fn(() => ({ is: mockRunsheetIs }));
const mockTollOrder = vi.fn();
const mockTollIs = vi.fn(() => ({ order: mockTollOrder }));
const mockTollSelect = vi.fn(() => ({ is: mockTollIs }));

const mockFrom = vi.fn((table: string) =>
  table === "runsheet_bills" ? { select: mockRunsheetSelect } : { select: mockTollSelect },
);

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveAllBillsRows", () => {
  it("unions runsheet and toll bills sorted by bill_date descending", async () => {
    mockRunsheetOrder.mockResolvedValue({
      data: [
        {
          id: "r1",
          iocl_bill_number: "IOCL-1",
          bill_no: "B1",
          bill_date: "2026-08-01",
          supplier_name: "ACME",
          site_label: "Koyali Terminal",
          total_amount: 1000,
          payment_status: "PAYMENT PENDING",
          line_items: [{ id: "li1", description: "Transport", amount: 1000 }],
        },
      ],
      error: null,
    });
    mockTollOrder.mockResolvedValue({
      data: [
        {
          id: "t1",
          bill_no: "TB1",
          bill_date: "2026-08-10",
          supplier_name: "TOLL CO",
          site_label: "LBP-Trombay",
          total_amount: 500,
          payment_status: "PAYMENT RECEIVED",
          line_items: [
            {
              id: "li2",
              challanNo: "CH1",
              tankerNo: "MH01AB1234",
              from: "Mumbai",
              destination: "Pune",
              tollAmount: 500,
            },
          ],
        },
      ],
      error: null,
    });

    const { getActiveAllBillsRows } = await import("./all-bills");
    const rows = await getActiveAllBillsRows();

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(
      expect.objectContaining({ id: "t1", billType: "toll", billDate: "2026-08-10", totalAmount: 500 }),
    );
    expect(rows[0].lineItems).toEqual([{ id: "li2", description: "CH1 · MH01AB1234 · Mumbai to Pune", amount: 500 }]);
    expect(rows[1]).toEqual(
      expect.objectContaining({ id: "r1", billType: "runsheet", billDate: "2026-08-01", totalAmount: 1000 }),
    );
    expect(rows[1].lineItems).toEqual([{ id: "li1", description: "Transport", amount: 1000 }]);
  });

  it("returns an empty array when both queries error", async () => {
    mockRunsheetOrder.mockResolvedValue({ data: null, error: { message: "boom" } });
    mockTollOrder.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { getActiveAllBillsRows } = await import("./all-bills");
    const rows = await getActiveAllBillsRows();

    expect(rows).toEqual([]);
  });
});
