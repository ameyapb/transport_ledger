import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSingle = vi.fn();
const mockSelectAfterInsert = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelectAfterInsert }));
const mockEqForUpdate = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEqForUpdate }));
const mockFrom = vi.fn(() => ({ insert: mockInsert, update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockIsShipmentNoTaken = vi.fn();
const mockIsLrNoTaken = vi.fn();
vi.mock("@/lib/supabase/queries/shipment-lookups", () => ({
  isShipmentNoTaken: (...args: unknown[]) => mockIsShipmentNoTaken(...args),
  isLrNoTaken: (...args: unknown[]) => mockIsLrNoTaken(...args),
}));

const baseInput = {
  company_name: "SDC",
  date_of_loading: "2026-08-10",
  vehicle_no: "MH01AB1234",
  shipment_no: "SHP-001",
  lr_no: "",
  driver_name: "Test Driver",
  license_no: "DL-1",
  loaded_from: "Depot A",
  loaded_to: "Depot B",
  product: "Diesel",
  loading_party_name: "",
  vehicle_qnt: 10,
  vehicle_qnt_unit: "KL",
  rtkm: 5,
  rate: 100,
  short_qty: 0,
  shortage_rate: 0,
  challan_status: "Pending",
  toll_status: "",
  toll_amount: 0,
  toll_payment_status: "",
  cash_toll: 0,
  cash_toll_received: 0,
  toll_amount_received_from_company: 0,
  payment_status: "Payment Pending",
  payment_recd: 0,
  payment_details: "",
  runsheet_payment_details: "",
  entered_by: "Tester",
  license_pending: false,
};

describe("createShipment", () => {
  beforeEach(() => {
    mockIsShipmentNoTaken.mockReset();
    mockIsShipmentNoTaken.mockResolvedValue(false);
    mockIsLrNoTaken.mockReset();
    mockIsLrNoTaken.mockResolvedValue(false);
    mockSingle.mockReset();
    mockInsert.mockClear();
    mockFrom.mockClear();
  });

  it("blocks with an error when minimum identification fails", async () => {
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment({ ...baseInput, vehicle_no: " ", shipment_no: " ", lr_no: " " });

    expect(result).toEqual({
      success: false,
      error: "Enter at least one of Vehicle No., Shipment No., or LR No.",
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("blocks with an error when the shipment number is a duplicate", async () => {
    mockIsShipmentNoTaken.mockResolvedValue(true);
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({
      success: false,
      error: "Another active shipment already uses this Shipment No.",
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("blocks with an error when the LR number is a duplicate", async () => {
    mockIsLrNoTaken.mockResolvedValue(true);
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment({ ...baseInput, lr_no: "LR-001" });

    expect(result).toEqual({
      success: false,
      error: "Another active shipment already uses this LR No.",
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts and returns the new id when validation passes", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-id" }, error: null });
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(result).toEqual({ success: true, id: "new-id" });
  });

  it("passes null-valued nullable fields through to the insert payload unchanged", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-id" }, error: null });
    const { createShipment } = await import("./save-shipment");

    await createShipment({ ...baseInput, rate: null, toll_amount: null });

    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ rate: null, toll_amount: null }));
  });
});

describe("updateShipment", () => {
  beforeEach(() => {
    mockIsShipmentNoTaken.mockReset();
    mockIsShipmentNoTaken.mockResolvedValue(false);
    mockIsLrNoTaken.mockReset();
    mockIsLrNoTaken.mockResolvedValue(false);
    mockEqForUpdate.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
  });

  it("passes the excluded id to the shipment number duplicate check", async () => {
    mockEqForUpdate.mockResolvedValue({ error: null });
    const { updateShipment } = await import("./save-shipment");

    await updateShipment("existing-id", baseInput);

    expect(mockIsShipmentNoTaken).toHaveBeenCalledWith("SHP-001", "existing-id");
  });

  it("passes the excluded id to the LR number duplicate check", async () => {
    mockEqForUpdate.mockResolvedValue({ error: null });
    const { updateShipment } = await import("./save-shipment");

    await updateShipment("existing-id", { ...baseInput, lr_no: "LR-001" });

    expect(mockIsLrNoTaken).toHaveBeenCalledWith("LR-001", "existing-id");
  });

  it("returns success on a clean update", async () => {
    mockEqForUpdate.mockResolvedValue({ error: null });
    const { updateShipment } = await import("./save-shipment");

    const result = await updateShipment("existing-id", baseInput);

    expect(result).toEqual({ success: true, id: "existing-id" });
  });
});
