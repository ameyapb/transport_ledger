import { describe, expect, it } from "vitest";
import { computeDashboardStats } from "./compute-dashboard-stats";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function makeShipment(overrides: Partial<ShipmentRow>): ShipmentRow {
  return {
    id: "id",
    company_name: "",
    date_of_loading: "2026-01-01",
    vehicle_no: "",
    shipment_no: "",
    lr_no: "",
    driver_name: "",
    license_no: "",
    loaded_from: "",
    loaded_to: "",
    product: "",
    loading_party_name: "",
    vehicle_qnt: 0,
    vehicle_qnt_unit: "",
    rtkm: 0,
    rate: 0,
    bill_amount: 0,
    short_qty: 0,
    shortage_rate: 0,
    short_amount: 0,
    challan_status: "",
    toll_status: "",
    toll_amount: 0,
    toll_payment_status: "",
    cash_toll: 0,
    cash_toll_received: 0,
    toll_amount_received_from_company: 0,
    toll_short: 0,
    payment_status: "",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "",
    license_pending: false,
    ...overrides,
  };
}

describe("computeDashboardStats", () => {
  it("returns all zeros for an empty shipment list", () => {
    const result = computeDashboardStats([]);

    expect(result).toEqual({
      totalShipments: 0,
      totalBilled: 0,
      received: 0,
      balanceDue: 0,
      totalShortage: 0,
      tollPending: 0,
    });
  });

  it("counts total shipments and sums billed/received/shortage", () => {
    const shipments = [
      makeShipment({ bill_amount: 1000, payment_recd: 600, short_amount: 50 }),
      makeShipment({ bill_amount: 2000, payment_recd: 2000, short_amount: 0 }),
    ];

    const result = computeDashboardStats(shipments);

    expect(result.totalShipments).toBe(2);
    expect(result.totalBilled).toBe(3000);
    expect(result.received).toBe(2600);
    expect(result.totalShortage).toBe(50);
  });

  it("computes balance due as billed minus shortage minus received", () => {
    const shipments = [
      makeShipment({ bill_amount: 1000, short_amount: 100, payment_recd: 400 }),
    ];

    const result = computeDashboardStats(shipments);

    expect(result.balanceDue).toBe(500);
  });

  it("sums toll amount only where toll_payment_status buckets as pending (blank or contains 'pending')", () => {
    const shipments = [
      makeShipment({ toll_amount: 300, toll_payment_status: "Payment Pending" }),
      makeShipment({ toll_amount: 500, toll_payment_status: "" }),
      makeShipment({ toll_amount: 200, toll_payment_status: "Paid" }),
    ];

    const result = computeDashboardStats(shipments);

    expect(result.tollPending).toBe(800);
  });

  it("treats 'Partial Paid' toll status as NOT pending (fixes POC's paid-before-partial bug via bucketBillingStatus)", () => {
    const shipments = [
      makeShipment({ toll_amount: 400, toll_payment_status: "Partial Paid" }),
    ];

    const result = computeDashboardStats(shipments);

    expect(result.tollPending).toBe(0);
  });

  it("treats null payment_recd and toll_amount as 0 in sums", () => {
    const shipments = [
      makeShipment({ payment_recd: null, toll_amount: null, toll_payment_status: "Pending" }),
    ];

    const result = computeDashboardStats(shipments);

    expect(result.received).toBe(0);
    expect(result.tollPending).toBe(0);
  });
});
