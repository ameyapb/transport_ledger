import { describe, expect, it } from "vitest";
import { computeShipmentsPerDay } from "./compute-shipments-per-day";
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

describe("computeShipmentsPerDay", () => {
  it("returns an empty array for an empty shipment list", () => {
    expect(computeShipmentsPerDay([])).toEqual([]);
  });

  it("groups multiple shipments on the same date into one bucket with correct count", () => {
    const shipments = [
      makeShipment({ date_of_loading: "2026-02-03" }),
      makeShipment({ date_of_loading: "2026-02-03" }),
      makeShipment({ date_of_loading: "2026-02-03" }),
    ];

    expect(computeShipmentsPerDay(shipments)).toEqual([{ date: "2026-02-03", count: 3 }]);
  });

  it("sorts output ascending by date", () => {
    const shipments = [
      makeShipment({ date_of_loading: "2026-02-10" }),
      makeShipment({ date_of_loading: "2026-02-01" }),
      makeShipment({ date_of_loading: "2026-02-05" }),
    ];

    expect(computeShipmentsPerDay(shipments).map((entry) => entry.date)).toEqual([
      "2026-02-01",
      "2026-02-05",
      "2026-02-10",
    ]);
  });

  it("gives shipments with different dates each their own bucket", () => {
    const shipments = [
      makeShipment({ date_of_loading: "2026-02-01" }),
      makeShipment({ date_of_loading: "2026-02-02" }),
    ];

    expect(computeShipmentsPerDay(shipments)).toEqual([
      { date: "2026-02-01", count: 1 },
      { date: "2026-02-02", count: 1 },
    ]);
  });
});
