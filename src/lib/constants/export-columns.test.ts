import { describe, expect, it } from "vitest";
import { EXPORT_COLUMNS, EXPORT_COLUMN_KEYS, DEFAULT_SELECTED_EXPORT_COLUMN_KEYS } from "./export-columns";

describe("EXPORT_COLUMNS", () => {
  it("has exactly 31 columns, reflecting the removal of Loading Refinery (client note #4) and addition of Cash Toll Received (client note #6)", () => {
    expect(EXPORT_COLUMNS).toHaveLength(31);
    expect(EXPORT_COLUMNS.map((c) => c.label)).toEqual([
      "SR No",
      "Company Name",
      "Date of Loading",
      "Vehicle No",
      "Shipment No",
      "LR No",
      "Driver",
      "License No",
      "Loaded From",
      "Loaded To",
      "Product",
      "Loading Tender/Party Name",
      "Vehicle Qty",
      "RTKM",
      "Rate",
      "Bill Amount",
      "Short Qty",
      "Shortage Product Rate/ per litre or unit",
      "Short Amount",
      "Challan Status",
      "Toll Status",
      "Fastag Toll Amount",
      "Toll Payment Status",
      "Cash Toll Applicable",
      "Cash Toll Received",
      "Toll Short",
      "Payment Status",
      "Trip Amount Received",
      "Payment Details (Bank & Date)",
      "Runsheet/ Bill No/ AP210",
      "Entry By",
    ]);
  });

  it("has unique keys and marks SR No as the only non-ShipmentRow field", () => {
    const keys = EXPORT_COLUMNS.map((c) => c.key);
    expect(new Set(keys).size).toBe(31);
    expect(EXPORT_COLUMNS.find((c) => c.label === "SR No")?.field).toBe("sr_no");
  });

  it("defaults to selecting every column", () => {
    expect(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS).toEqual(EXPORT_COLUMN_KEYS);
  });
});
