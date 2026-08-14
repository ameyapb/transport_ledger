import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShipmentFormInput } from "./save-shipment";

const mockInsert = vi.fn();
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

function buildInput(overrides: Partial<ShipmentFormInput> = {}): ShipmentFormInput {
  return {
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "",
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
    short_qty: 0,
    shortage_rate: 0,
    challan_status: "",
    toll_status: "",
    toll_amount: 0,
    toll_payment_status: "",
    cash_toll: 0,
    cash_toll_received: 0,
    toll_amount_received_from_company: 0,
    payment_status: "",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "",
    license_pending: false,
    ...overrides,
  };
}

describe("importShipments", () => {
  beforeEach(() => {
    mockInsert.mockReset();
    mockFrom.mockClear();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("bulk-inserts and returns the inserted count", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { importShipments } = await import("./import-shipments");

    const result = await importShipments([buildInput()]);

    expect(result).toEqual({ success: true, insertedCount: 1 });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
  });

  it("returns success with insertedCount 0 for an empty list without calling insert", async () => {
    const { importShipments } = await import("./import-shipments");

    const result = await importShipments([]);

    expect(result).toEqual({ success: true, insertedCount: 0 });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("returns an error result when the insert fails", async () => {
    mockInsert.mockResolvedValue({ error: { message: "db error" } });
    const { importShipments } = await import("./import-shipments");

    const result = await importShipments([buildInput()]);

    expect(result.success).toBe(false);
  });

  it("drops rows with no Vehicle No., Shipment No., or LR No. before inserting, without calling insert if none remain", async () => {
    const { importShipments } = await import("./import-shipments");

    const result = await importShipments([
      buildInput({ vehicle_no: "", shipment_no: "", lr_no: "" }),
    ]);

    expect(result).toEqual({ success: true, insertedCount: 0 });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("inserts only the rows that pass minimum identification when the list is mixed", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const { importShipments } = await import("./import-shipments");

    const result = await importShipments([
      buildInput({ vehicle_no: "", shipment_no: "", lr_no: "" }),
      buildInput({ vehicle_no: "MH01AB1234" }),
    ]);

    expect(result).toEqual({ success: true, insertedCount: 1 });
    expect(mockInsert).toHaveBeenCalledWith([expect.objectContaining({ vehicle_no: "MH01AB1234" })]);
  });
});
