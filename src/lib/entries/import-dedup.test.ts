import { describe, expect, it } from "vitest";
import {
  buildShipmentSignature,
  IMPORTABLE_SHIPMENT_FORM_FIELDS,
  normalizeCsvRow,
  partitionNewAndDuplicate,
  toShipmentFormInput,
} from "./import-dedup";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow> = {}): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "LR-1",
    driver_name: "",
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

describe("buildShipmentSignature", () => {
  it("lowercases and joins the four identity fields", () => {
    expect(
      buildShipmentSignature({
        vehicle_no: "MH01AB1234",
        shipment_no: "SHP-1",
        date_of_loading: "2026-08-01",
        lr_no: "LR-1",
      }),
    ).toBe("mh01ab1234|shp-1|2026-08-01|lr-1");
  });
});

describe("normalizeCsvRow", () => {
  it("maps CSV column labels to ShipmentFormInput snake_case keys", () => {
    const { input, skipped } = normalizeCsvRow({ "Vehicle No": "MH01AB1234", "Company Name": "SDC" });
    expect(input.vehicle_no).toBe("MH01AB1234");
    expect(input.company_name).toBe("SDC");
    expect(skipped).toBe(false);
  });

  it("coerces numeric column labels to numbers", () => {
    const { input } = normalizeCsvRow({ "Vehicle Qty": "24.5", Rate: "10" });
    expect(input.vehicle_qnt).toBe(24.5);
    expect(input.rate).toBe(10);
  });

  it("flags a row skipped when Vehicle No./Shipment No./LR No. are all blank (spec 4.A.6)", () => {
    const { skipped } = normalizeCsvRow({ "Company Name": "SDC" });
    expect(skipped).toBe(true);
  });

  it("reports invalidNumericFields for a non-empty unparseable numeric value", () => {
    const { input, invalidNumericFields } = normalizeCsvRow({ "Vehicle No": "MH01AB1234", Rate: "abc" });
    expect(input.rate).toBeNull();
    expect(invalidNumericFields).toEqual([{ field: "rate", rawValue: "abc" }]);
  });

  it("does not report invalidNumericFields for a blank value that defaults to null", () => {
    const { invalidNumericFields } = normalizeCsvRow({ "Vehicle No": "MH01AB1234", Rate: "" });
    expect(invalidNumericFields).toEqual([]);
  });

  it("parses a blank CSV cell for a numeric field as null, not 0", () => {
    const { input } = normalizeCsvRow({ "Vehicle No": "MH01AB1234", Rate: "" });
    expect(input.rate).toBeNull();
  });

  it("does not report invalidNumericFields for a valid numeric value", () => {
    const { invalidNumericFields } = normalizeCsvRow({ "Vehicle No": "MH01AB1234", Rate: "10" });
    expect(invalidNumericFields).toEqual([]);
  });
});

describe("IMPORTABLE_SHIPMENT_FORM_FIELDS", () => {
  it("excludes the Postgres-generated sr_no, bill_amount, short_amount, and toll_short fields", () => {
    expect(IMPORTABLE_SHIPMENT_FORM_FIELDS).not.toContain("sr_no");
    expect(IMPORTABLE_SHIPMENT_FORM_FIELDS).not.toContain("bill_amount");
    expect(IMPORTABLE_SHIPMENT_FORM_FIELDS).not.toContain("short_amount");
    expect(IMPORTABLE_SHIPMENT_FORM_FIELDS).not.toContain("toll_short");
  });

  it("includes cash_toll_received as a form-editable, importable field", () => {
    expect(IMPORTABLE_SHIPMENT_FORM_FIELDS).toContain("cash_toll_received");
  });
});

describe("toShipmentFormInput", () => {
  it("passes through an explicit null numeric field as null", () => {
    const row = buildShipment({ cash_toll_received: null });

    const input = toShipmentFormInput(row);

    expect(input.cash_toll_received).toBeNull();
  });

  it("coerces an undefined numeric field to null, not 0", () => {
    const row = { ...buildShipment(), rate: undefined } as unknown as ShipmentRow;

    const input = toShipmentFormInput(row);

    expect(input.rate).toBeNull();
  });

  it("leaves a populated numeric field untouched", () => {
    const row = buildShipment({ cash_toll_received: 60 });

    const input = toShipmentFormInput(row);

    expect(input.cash_toll_received).toBe(60);
  });
});

describe("partitionNewAndDuplicate", () => {
  it("skips candidates whose signature already exists among active shipments", () => {
    const existing = [buildShipment()];
    const candidates = [
      { vehicle_no: "MH01AB1234", shipment_no: "SHP-1", date_of_loading: "2026-08-01", lr_no: "LR-1" },
      { vehicle_no: "MH02CD5678", shipment_no: "SHP-2", date_of_loading: "2026-08-02", lr_no: "LR-2" },
    ];
    const { toInsert, duplicateCount } = partitionNewAndDuplicate(candidates, existing);
    expect(toInsert).toHaveLength(1);
    expect(toInsert[0].vehicle_no).toBe("MH02CD5678");
    expect(duplicateCount).toBe(1);
  });
});
