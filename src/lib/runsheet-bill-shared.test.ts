import { describe, expect, it } from "vitest";
import { buildRunsheetBillColumns, validateRunsheetBillInput } from "./runsheet-bill-shared";
import type { RunsheetBillInput } from "@/lib/actions/save-runsheet-bill";

function buildValidInput(overrides: Partial<RunsheetBillInput> = {}): RunsheetBillInput {
  return {
    ioclBillNumber: "IOCL-1",
    date: "2026-08-01",
    vendorCode: "11037928",
    billNo: "",
    supplierName: "SHREE DATTA CARRIERS",
    supplierAddress: "SOME ADDRESS",
    siteLabel: "Koyali Terminal",
    siteAddress: "KOYALI TERMINAL, GUJRAT",
    gstinNa: "Not Applicable",
    gstinNumber: "27AAACI1681G1ZP",
    reverseCharge: "YES",
    placeOfSupply: "Maharashtra",
    periodFrom: "2026-08-01",
    periodTo: "2026-08-31",
    hsnSac: "",
    lineItems: [{ description: "LINE ONE", amount: "1000" }],
    ...overrides,
  };
}

describe("validateRunsheetBillInput", () => {
  it("returns null for a valid input", () => {
    expect(validateRunsheetBillInput(buildValidInput())).toBeNull();
  });

  it("rejects when neither IOCL Bill Number nor Bill No. is present", () => {
    expect(validateRunsheetBillInput(buildValidInput({ ioclBillNumber: "", billNo: "" }))).toBe(
      "Enter IOCL Bill Number or Bill No.",
    );
  });

  it("rejects when supplier name is blank", () => {
    expect(validateRunsheetBillInput(buildValidInput({ supplierName: "  " }))).toBe("Supplier Name is required.");
  });

  it("rejects when there is no line item with a description and non-zero amount", () => {
    expect(validateRunsheetBillInput(buildValidInput({ lineItems: [{ description: "", amount: "0" }] }))).toBe(
      "Add at least one line item with a description and a non-zero amount.",
    );
  });
});

describe("buildRunsheetBillColumns", () => {
  it("maps camelCase input to snake_case columns, computing total and amount-in-words", () => {
    const columns = buildRunsheetBillColumns(
      buildValidInput({ lineItems: [{ description: "LINE ONE", amount: "500" }, { description: "LINE TWO", amount: "500" }] }),
    );

    expect(columns).toMatchObject({
      iocl_bill_number: "IOCL-1",
      bill_no: null,
      supplier_name: "SHREE DATTA CARRIERS",
      site_label: "Koyali Terminal",
      total_amount: 1000,
    });
    expect(columns.line_items).toEqual([
      { id: "1", srNo: 1, description: "LINE ONE", amount: 500 },
      { id: "2", srNo: 2, description: "LINE TWO", amount: 500 },
    ]);
    expect(columns.amount_in_words.length).toBeGreaterThan(0);
  });

  it("stores blank optional fields as null", () => {
    const columns = buildRunsheetBillColumns(buildValidInput({ vendorCode: "", hsnSac: "  " }));

    expect(columns.vendor_code).toBeNull();
    expect(columns.hsn_sac).toBeNull();
  });
});
