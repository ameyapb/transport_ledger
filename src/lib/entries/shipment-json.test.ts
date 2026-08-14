import { describe, expect, it } from "vitest";
import { shipmentsToJson, parseShipmentJson } from "./shipment-json";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow> = {}): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "",
    driver_name: "RAM",
    license_no: "",
    loaded_from: "",
    loaded_to: "",
    product: "",
    loading_party_name: "",
    vehicle_qnt: 0,
    vehicle_qnt_unit: "KL",
    rtkm: 0,
    rate: 0,
    bill_amount: 0,
    short_qty: 0,
    shortage_rate: 0,
    short_amount: 0,
    challan_status: "Pending",
    toll_status: "",
    toll_amount: 0,
    toll_payment_status: "",
    cash_toll: 0,
    cash_toll_received: 0,
    toll_amount_received_from_company: 0,
    toll_short: 0,
    payment_status: "Payment Pending",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "",
    license_pending: false,
    ...overrides,
  };
}

describe("shipmentsToJson / parseShipmentJson round-trip", () => {
  it("exports an array that reparses to equivalent field values", () => {
    const shipments = [buildShipment()];
    const json = shipmentsToJson(shipments);
    const { rows, errors } = parseShipmentJson(json);
    expect(errors).toHaveLength(0);
    expect(rows[0]).toMatchObject({ vehicle_no: "MH01AB1234", company_name: "SDC" });
  });

  it("strips id, bill_amount, and short_amount from this app's own Download .json output (Postgres generated columns, would fail INSERT)", () => {
    const shipments = [buildShipment({ id: "abc-123", bill_amount: 24000, short_amount: 500 })];
    const json = shipmentsToJson(shipments);

    const { rows, errors } = parseShipmentJson(json);

    expect(errors).toHaveLength(0);
    expect(rows[0]).not.toHaveProperty("id");
    expect(rows[0]).not.toHaveProperty("bill_amount");
    expect(rows[0]).not.toHaveProperty("short_amount");
    expect(rows[0]).toMatchObject({ vehicle_no: "MH01AB1234", company_name: "SDC" });
  });

  it("drops unrecognized keys from arbitrary/malformed JSON objects, keeping only ShipmentFormInput fields", () => {
    const json = JSON.stringify([
      { vehicle_no: "MH01AB1234", company_name: "SDC", not_a_real_field: "hack", __proto__: { polluted: true } },
    ]);

    const { rows, errors } = parseShipmentJson(json);

    expect(errors).toHaveLength(0);
    expect(Object.keys(rows[0]).sort()).toEqual(["company_name", "vehicle_no"]);
  });

  it("rejects a non-array JSON payload without throwing", () => {
    const { rows, errors } = parseShipmentJson('{"not": "an array"}');
    expect(rows).toHaveLength(0);
    expect(errors).toEqual(["Expected a JSON array of shipment objects."]);
  });

  it("rejects malformed JSON without throwing", () => {
    const { rows, errors } = parseShipmentJson("{not valid json");
    expect(rows).toHaveLength(0);
    expect(errors.length).toBeGreaterThan(0);
  });
});
