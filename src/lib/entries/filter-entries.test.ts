import { describe, expect, it } from "vitest";
import { filterEntries } from "./filter-entries";
import type { ColumnFilter } from "./filter-entries";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow>): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "LR-1",
    driver_name: "RAM KUMAR",
    license_no: "",
    loaded_from: "IOCL Trombay",
    loaded_to: "Pune",
    product: "Diesel",
    loading_party_name: "BPCL SP2 SGC",
    vehicle_qnt: 24,
    vehicle_qnt_unit: "KL",
    rtkm: 150,
    rate: 10,
    short_qty: 0,
    shortage_rate: 0,
    challan_status: "Pending",
    toll_status: "Payment Pending",
    toll_amount: 0,
    toll_payment_status: "Payment Pending",
    cash_toll: 0,
    cash_toll_received: 0,
    toll_amount_received_from_company: 0,
    toll_short: 0,
    payment_status: "Payment Pending",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "Amit",
    license_pending: false,
    bill_amount: 1000,
    short_amount: 0,
    ...overrides,
  };
}

const noFilters = { search: "", columnFilters: [] as ColumnFilter[] };

describe("filterEntries", () => {
  it("returns all shipments when search is empty and there are no column filters", () => {
    const shipments = [buildShipment({ id: "1" }), buildShipment({ id: "2" })];

    expect(filterEntries(shipments, noFilters)).toHaveLength(2);
  });

  it("matches search case-insensitively against vehicle no", () => {
    const shipments = [buildShipment({ vehicle_no: "MH01AB1234" })];

    expect(filterEntries(shipments, { ...noFilters, search: "mh01ab" })).toHaveLength(1);
    expect(filterEntries(shipments, { ...noFilters, search: "zz99" })).toHaveLength(0);
  });

  it("matches search against loading party name", () => {
    const shipments = [
      buildShipment({ id: "1", loading_party_name: "BPCL SP2 SGC" }),
      buildShipment({ id: "2", loading_party_name: "IOCL SP1 Tender" }),
    ];

    expect(filterEntries(shipments, { ...noFilters, search: "bpcl sp2" })).toEqual([
      expect.objectContaining({ id: "1" }),
    ]);
  });

  it("filters 'Partial Paid' payment status into the Partial bucket via an enum column filter (fixes POC precedence bug)", () => {
    const shipments = [
      buildShipment({ id: "partial", payment_status: "Partial Paid" }),
      buildShipment({ id: "paid", payment_status: "Payment Received" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "payment_status", type: "enum", value: "partial" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("filters toll status using the same bucketing applied to toll_status", () => {
    const shipments = [
      buildShipment({ id: "partial", toll_status: "Partial Paid" }),
      buildShipment({ id: "pending", toll_status: "Payment Pending" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "toll_status", type: "enum", value: "partial" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("combines search and multiple enum column filters with AND semantics", () => {
    const shipments = [
      buildShipment({ id: "match", vehicle_no: "MH01ZZ9999", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-vehicle", vehicle_no: "MH02AA0000", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-payment-status", vehicle_no: "MH01ZZ9999", payment_status: "Payment Received", toll_status: "Payment Pending" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "payment_status", type: "enum", value: "partial" },
      { columnKey: "toll_status", type: "enum", value: "pending" },
    ];

    const result = filterEntries(shipments, { search: "mh01zz", columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "match" })]);
  });

  it("applies a text-contains filter against a free-text column", () => {
    const shipments = [
      buildShipment({ id: "1", driver_name: "RAM KUMAR" }),
      buildShipment({ id: "2", driver_name: "SHYAM SINGH" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "driver_name", type: "text", value: "ram" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "1" })]);
  });

  it("applies an inclusive date-range filter on date_of_loading", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("applies a date-range filter with both from and to bounds", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "3", date_of_loading: "2026-08-20" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01", to: "2026-08-10" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("combines a text filter and a date-range filter with AND semantics", () => {
    const shipments = [
      buildShipment({ id: "match", product: "Diesel", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "wrong-product", product: "Petrol", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "wrong-date", product: "Diesel", date_of_loading: "2026-07-01" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "product", type: "text", value: "diesel" },
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "match" })]);
  });

  it("applies the export dialog's date-range filter to the on-screen table (dateFrom/dateTo)", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
    ];

    const result = filterEntries(shipments, { ...noFilters, dateFrom: "2026-08-01" });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("applies the export dialog's exact vehicleNo filter to the on-screen table", () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02CD5678" }),
    ];

    const result = filterEntries(shipments, { ...noFilters, vehicleNo: "MH02CD5678" });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });
});
