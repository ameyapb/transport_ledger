import { describe, expect, it } from "vitest";
import { buildExportRows, filterShipmentsForExport } from "./build-export-rows";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow> = {}): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "LR-1",
    driver_name: "RAM",
    license_no: "",
    loaded_from: "IOCL TROMBAY",
    loaded_to: "PUNE",
    product: "Diesel",
    loading_party_name: "",
    vehicle_qnt: 24,
    vehicle_qnt_unit: "KL",
    rtkm: 100,
    rate: 10,
    bill_amount: 24000,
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
    entered_by: "Amit",
    license_pending: false,
    ...overrides,
  };
}

describe("buildExportRows", () => {
  it("assigns a 1-based SR No reflecting row order, independent of selected columns", () => {
    const shipments = [buildShipment({ id: "1" }), buildShipment({ id: "2" })];
    const rows = buildExportRows(shipments, ["sr_no", "vehicle_no"], {});
    expect(rows).toEqual([
      { sr_no: 1, vehicle_no: "MH01AB1234" },
      { sr_no: 2, vehicle_no: "MH01AB1234" },
    ]);
  });

  it("only includes the selected columns as keys", () => {
    const rows = buildExportRows([buildShipment()], ["vehicle_no", "bill_amount"], {});
    expect(Object.keys(rows[0])).toEqual(["vehicle_no", "bill_amount"]);
  });

  it("exports Vehicle Qty together with its unit", () => {
    const rows = buildExportRows(
      [buildShipment({ vehicle_qnt: 12000, vehicle_qnt_unit: "KL" })],
      ["vehicle_qnt"],
      {},
    );
    expect(rows[0].vehicle_qnt).toBe("12000 KL");
  });
});

describe("filterShipmentsForExport", () => {
  it("filters by inclusive date range on date_of_loading", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-01" }),
      buildShipment({ id: "3", date_of_loading: "2026-08-15" }),
      buildShipment({ id: "4", date_of_loading: "2026-08-16" }),
    ];
    const filtered = filterShipmentsForExport(shipments, { dateFrom: "2026-08-01", dateTo: "2026-08-15" });
    expect(filtered.map((s) => s.id)).toEqual(["2", "3"]);
  });

  it("filters by exact vehicleNo match", () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02CD5678" }),
    ];
    expect(filterShipmentsForExport(shipments, { vehicleNo: "MH02CD5678" }).map((s) => s.id)).toEqual(["2"]);
  });

  it("returns all shipments when no filters are set", () => {
    const shipments = [buildShipment({ id: "1" }), buildShipment({ id: "2" })];
    expect(filterShipmentsForExport(shipments, {})).toHaveLength(2);
  });
});
