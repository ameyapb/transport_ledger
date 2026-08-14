import { describe, expect, it } from "vitest";
import { sliceRecentEntries, RECENT_ENTRIES_LIMIT } from "./slice-recent-entries";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function makeShipment(id: string, dateOfLoading: string): ShipmentRow {
  return {
    id,
    company_name: "",
    date_of_loading: dateOfLoading,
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
  };
}

describe("sliceRecentEntries", () => {
  it("returns an empty array for an empty input", () => {
    expect(sliceRecentEntries([])).toEqual([]);
  });

  it("returns all rows when fewer than the limit", () => {
    const shipments = [makeShipment("1", "2026-08-10"), makeShipment("2", "2026-08-09")];

    expect(sliceRecentEntries(shipments)).toHaveLength(2);
  });

  it("caps at RECENT_ENTRIES_LIMIT (8) rows, preserving input order", () => {
    const shipments = Array.from({ length: 12 }, (_, index) =>
      makeShipment(String(index), `2026-08-${String(12 - index).padStart(2, "0")}`),
    );

    const result = sliceRecentEntries(shipments);

    expect(result).toHaveLength(RECENT_ENTRIES_LIMIT);
    expect(result.map((shipment) => shipment.id)).toEqual(
      shipments.slice(0, RECENT_ENTRIES_LIMIT).map((shipment) => shipment.id),
    );
  });

  it("does not mutate the input array", () => {
    const shipments = Array.from({ length: 10 }, (_, index) => makeShipment(String(index), "2026-08-01"));
    const original = [...shipments];

    sliceRecentEntries(shipments);

    expect(shipments).toEqual(original);
  });
});
