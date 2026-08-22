import { describe, expect, it } from "vitest";
import { buildTollBillColumns, validateTollBillInput, type TollBillInput } from "./toll-bill-shared";

function buildValidInput(overrides: Partial<TollBillInput> = {}): TollBillInput {
  return {
    billNo: "TB-1",
    date: "2026-08-01",
    vendorCode: "11037928",
    supplierName: "SHREE DATTA CARRIERS",
    supplierAddress: "SOME ADDRESS",
    siteLabel: "Koyali Terminal",
    siteAddress: "KOYALI TERMINAL, GUJRAT",
    placeOfSupply: "Maharashtra",
    gstinNa: "Not Applicable",
    gstinNumber: "27AAACI1681G1ZP",
    reverseCharge: "YES",
    periodFrom: "2026-08-01",
    periodTo: "2026-08-31",
    hsnSac: "9965",
    lineItems: [
      {
        id: "line-1",
        challanNo: "CH-1002",
        tankerNo: "MH04AB1234",
        date: "2026-08-05",
        from: "IOCL TROMBAY",
        destination: "PUNE",
        lrNo: "LR-1",
        quantity: "12",
        tollAmount: "500",
      },
    ],
    ...overrides,
  };
}

describe("validateTollBillInput", () => {
  it("returns null for a valid input", () => {
    expect(validateTollBillInput(buildValidInput())).toBeNull();
  });

  it("rejects when Bill No. is blank", () => {
    expect(validateTollBillInput(buildValidInput({ billNo: "  " }))).toBe("Enter Bill No.");
  });

  it("rejects when supplier name is blank", () => {
    expect(validateTollBillInput(buildValidInput({ supplierName: "" }))).toBe("Supplier Name is required.");
  });

  it("rejects when there is no line item with an identifier and non-zero toll amount", () => {
    const result = validateTollBillInput(
      buildValidInput({
        lineItems: [
          {
            id: "line-1",
            challanNo: "",
            tankerNo: "",
            date: "",
            from: "",
            destination: "",
            lrNo: "",
            quantity: "",
            tollAmount: "0",
          },
        ],
      }),
    );
    expect(result).toBe(
      "Add at least one line item with a tanker number or challan number and a non-zero toll amount.",
    );
  });
});

describe("buildTollBillColumns", () => {
  it("maps camelCase input to snake_case columns, computing total and amount-in-words", () => {
    const columns = buildTollBillColumns(
      buildValidInput({
        lineItems: [
          { id: "a", challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: "10", tollAmount: "500" },
          { id: "b", challanNo: "CH-2", tankerNo: "T2", date: "2026-08-02", from: "F2", destination: "D2", lrNo: "L2", quantity: "20", tollAmount: "700" },
        ],
      }),
    );

    expect(columns).toMatchObject({
      bill_no: "TB-1",
      supplier_name: "SHREE DATTA CARRIERS",
      place_of_supply: "Maharashtra",
      total_amount: 1200,
    });
    expect(columns.line_items).toEqual([
      { id: "a", srNo: 1, challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: 10, tollAmount: 500 },
      { id: "b", srNo: 2, challanNo: "CH-2", tankerNo: "T2", date: "2026-08-02", from: "F2", destination: "D2", lrNo: "L2", quantity: 20, tollAmount: 700 },
    ]);
    expect((columns.amount_in_words as string).length).toBeGreaterThan(0);
  });

  it("stores blank optional fields as null", () => {
    const columns = buildTollBillColumns(buildValidInput({ vendorCode: "", hsnSac: "  " }));

    expect(columns.vendor_code).toBeNull();
    expect(columns.hsn_sac).toBeNull();
  });
});
