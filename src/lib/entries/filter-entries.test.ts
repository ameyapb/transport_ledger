import { describe, expect, it } from "vitest";
import { filterEntries, ENTRIES_STATUS_FILTER_ALL } from "./filter-entries";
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
    loading_refinery: "Trombay Refinery",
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

const criteriaAll = {
  search: "",
  paymentStatus: ENTRIES_STATUS_FILTER_ALL,
  tollStatus: ENTRIES_STATUS_FILTER_ALL,
} as const;

describe("filterEntries", () => {
  it("returns all shipments when search is empty and both status filters are 'all'", () => {
    const shipments = [buildShipment({ id: "1" }), buildShipment({ id: "2" })];

    expect(filterEntries(shipments, criteriaAll)).toHaveLength(2);
  });

  it("matches search case-insensitively against vehicle no", () => {
    const shipments = [buildShipment({ vehicle_no: "MH01AB1234" })];

    expect(filterEntries(shipments, { ...criteriaAll, search: "mh01ab" })).toHaveLength(1);
    expect(filterEntries(shipments, { ...criteriaAll, search: "zz99" })).toHaveLength(0);
  });

  it("matches search against loading party name and loading refinery", () => {
    const shipments = [
      buildShipment({ id: "1", loading_party_name: "BPCL SP2 SGC", loading_refinery: "" }),
      buildShipment({ id: "2", loading_party_name: "", loading_refinery: "Trombay Refinery" }),
    ];

    expect(filterEntries(shipments, { ...criteriaAll, search: "bpcl sp2" })).toEqual([
      expect.objectContaining({ id: "1" }),
    ]);
    expect(filterEntries(shipments, { ...criteriaAll, search: "trombay refinery" })).toEqual([
      expect.objectContaining({ id: "2" }),
    ]);
  });

  it("filters 'Partial Paid' payment status into the Partial bucket, not Paid (fixes POC precedence bug)", () => {
    const shipments = [
      buildShipment({ id: "partial", payment_status: "Partial Paid" }),
      buildShipment({ id: "paid", payment_status: "Payment Received" }),
    ];

    const result = filterEntries(shipments, { ...criteriaAll, paymentStatus: "partial" });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("filters toll status using the same bucketing applied to toll_status", () => {
    const shipments = [
      buildShipment({ id: "partial", toll_status: "Partial Paid" }),
      buildShipment({ id: "pending", toll_status: "Payment Pending" }),
    ];

    const result = filterEntries(shipments, { ...criteriaAll, tollStatus: "partial" });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("combines search and both status filters with AND semantics", () => {
    const shipments = [
      buildShipment({ id: "match", vehicle_no: "MH01ZZ9999", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-vehicle", vehicle_no: "MH02AA0000", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-payment-status", vehicle_no: "MH01ZZ9999", payment_status: "Payment Received", toll_status: "Payment Pending" }),
    ];

    const result = filterEntries(shipments, {
      search: "mh01zz",
      paymentStatus: "partial",
      tollStatus: "pending",
    });

    expect(result).toEqual([expect.objectContaining({ id: "match" })]);
  });

  it("applies an optional inclusive date range on date_of_loading", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
    ];
    const result = filterEntries(shipments, { ...criteriaAll, dateFrom: "2026-08-01" });
    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("applies an optional exact vehicleNo filter", () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02CD5678" }),
    ];
    const result = filterEntries(shipments, { ...criteriaAll, vehicleNo: "MH02CD5678" });
    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });
});
