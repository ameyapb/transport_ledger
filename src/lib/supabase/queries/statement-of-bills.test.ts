import { describe, expect, it, vi } from "vitest";
import { getActiveStatementOfBillRows, STATEMENT_OF_BILLS_TABLE } from "./statement-of-bills";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveStatementOfBillRows", () => {
  it("queries the statement_of_bills table excluding soft-deleted rows, newest bill date first", async () => {
    mockOrder.mockResolvedValueOnce({ data: [{ id: "row-1" }], error: null });

    const result = await getActiveStatementOfBillRows();

    expect(mockFrom).toHaveBeenCalledWith(STATEMENT_OF_BILLS_TABLE);
    expect(mockSelect).toHaveBeenCalledWith("*");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("bill_date", { ascending: false });
    expect(result).toEqual([{ id: "row-1" }]);
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: "boom" } });

    const result = await getActiveStatementOfBillRows();

    expect(result).toEqual([]);
  });
});
