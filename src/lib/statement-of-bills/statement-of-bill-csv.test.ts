import { describe, expect, it } from "vitest";
import { statementOfBillsToCsv } from "./statement-of-bill-csv";

describe("statementOfBillsToCsv", () => {
  it("produces a BOM-prefixed, quoted CSV with labeled headers in column order", () => {
    const csv = statementOfBillsToCsv(
      [{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }],
      ["bill_no", "bill_value"],
    );
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const withoutBom = csv.slice(1);
    expect(withoutBom).toContain('"Bill No","Bill Value"');
    expect(withoutBom).toContain('"IOCL-100","₹5,000.00"');
  });

  it("renders a missing cell as an empty string, not undefined", () => {
    const csv = statementOfBillsToCsv([{ bill_no: "IOCL-100" }], ["bill_no", "bill_value"]);
    const dataLine = csv.split("\r\n")[1] ?? csv.split("\n")[1];
    expect(dataLine).toBe('"IOCL-100",""');
  });
});
