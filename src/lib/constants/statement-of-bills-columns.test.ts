import { describe, expect, it } from "vitest";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  STATEMENT_OF_BILLS_COLUMN_KEYS,
  DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS,
} from "./statement-of-bills-columns";

describe("STATEMENT_OF_BILLS_COLUMNS", () => {
  it("has exactly 25 columns in spec §11.2 order", () => {
    expect(STATEMENT_OF_BILLS_COLUMNS.map((c) => c.label)).toEqual([
      "PMT Status", "Bill No", "Bill Date", "Loading Date", "LR No / Runsheet No",
      "Tanker No", "From", "To", "Product", "Party's Name", "Loaded Qty",
      "Unloaded Qty", "Shortage Qty", "Rate Rs", "Bill Value", "Detention Charges",
      "Advance", "Advance Details", "TDS Amt", "Shortage Amt", "Commission Amt",
      "Amount Diff", "Amt Received", "Payment Status", "Payment Details",
    ]);
  });

  it("has a unique key per column matching STATEMENT_OF_BILLS_COLUMN_KEYS", () => {
    expect(STATEMENT_OF_BILLS_COLUMN_KEYS).toHaveLength(25);
    expect(new Set(STATEMENT_OF_BILLS_COLUMN_KEYS).size).toBe(25);
  });

  it("marks bill_date and loading_date columns as date kind", () => {
    const billDate = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "bill_date");
    const loadingDate = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "loading_date");
    expect(billDate?.kind).toBe("date");
    expect(loadingDate?.kind).toBe("date");
  });

  it("marks money columns as money kind and quantity columns as number kind", () => {
    const billValue = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "bill_value");
    const loadedQty = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "loaded_qty");
    expect(billValue?.kind).toBe("money");
    expect(loadedQty?.kind).toBe("number");
  });

  it("defaults visible columns to a non-empty subset of all column keys", () => {
    expect(DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS.length).toBeGreaterThan(0);
    for (const key of DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS) {
      expect(STATEMENT_OF_BILLS_COLUMN_KEYS).toContain(key);
    }
  });
});
