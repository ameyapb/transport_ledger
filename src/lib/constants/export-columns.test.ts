import { describe, expect, it } from "vitest";
import {
  EXPORT_COLUMNS,
  EXPORT_COLUMN_KEYS,
  DEFAULT_SELECTED_EXPORT_COLUMN_KEYS,
  COLUMN_GROUP,
  COLUMN_GROUP_LABEL,
} from "./export-columns";

describe("EXPORT_COLUMNS", () => {
  it("has exactly 32 columns, reflecting the removal of Loading Refinery (client note #4) and addition of Cash Toll Received (client note #6) and Toll Amount Received from Company", () => {
    expect(EXPORT_COLUMNS).toHaveLength(32);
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
      "Toll Amount Received from Company",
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
    expect(new Set(keys).size).toBe(32);
    expect(EXPORT_COLUMNS.find((c) => c.label === "SR No")?.field).toBe("sr_no");
  });

  it("defaults to selecting every column", () => {
    expect(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS).toEqual(EXPORT_COLUMN_KEYS);
  });
});

describe("EXPORT_COLUMNS filterType", () => {
  it("marks the four status columns as enum filters", () => {
    const enumKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "enum").map((c) => c.key);
    expect(enumKeys.sort()).toEqual(
      ["challan_status", "payment_status", "toll_payment_status", "toll_status"].sort(),
    );
  });

  it("marks date_of_loading as a date-range filter", () => {
    const dateKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "date-range").map((c) => c.key);
    expect(dateKeys).toEqual(["date_of_loading"]);
  });

  it("marks every other column as a text filter", () => {
    const textKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "text").map((c) => c.key);
    expect(textKeys).toHaveLength(32 - 4 - 1);
  });
});

describe("EXPORT_COLUMNS group", () => {
  it("assigns every column to one of the defined groups", () => {
    const validGroups = new Set(Object.values(COLUMN_GROUP));
    for (const column of EXPORT_COLUMNS) {
      expect(validGroups.has(column.group)).toBe(true);
    }
  });

  it("has a label for every group", () => {
    for (const group of Object.values(COLUMN_GROUP)) {
      expect(COLUMN_GROUP_LABEL[group]).toBeTruthy();
    }
  });
});
