import { describe, expect, it } from "vitest";
import { statementOfBillsToJson } from "./statement-of-bill-json";

describe("statementOfBillsToJson", () => {
  it("serializes the narrowed export rows as indented JSON", () => {
    const json = statementOfBillsToJson([{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }]);
    expect(JSON.parse(json)).toEqual([{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }]);
    expect(json).toContain("\n  ");
  });

  it("serializes an empty row set as an empty array", () => {
    expect(statementOfBillsToJson([])).toBe("[]");
  });
});
