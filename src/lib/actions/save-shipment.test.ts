import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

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

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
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
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockIsShipmentNoTaken).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("allows an admin user through to the insert", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValue({ data: { id: "new-id" }, error: null });
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({ success: true, id: "new-id" });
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

  it("returns a specific message when the database rejects the write via row-level security", async () => {
    mockSingle.mockResolvedValue({
      data: null,
      error: { message: "new row violates row-level security policy", code: "42501" },
    });
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({
      success: false,
      error: "You are not authorized to perform this action.",
    });
  });

  it("still returns the generic message for a non-RLS database error", async () => {
    mockSingle.mockResolvedValue({
      data: null,
      error: { message: "connection reset", code: "08006" },
    });
    const { createShipment } = await import("./save-shipment");

    const result = await createShipment(baseInput);

    expect(result).toEqual({ success: false, error: "Could not save the entry. Please try again." });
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
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateShipment } = await import("./save-shipment");

    const result = await updateShipment("existing-id", baseInput);

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateShipment } = await import("./save-shipment");

    const result = await updateShipment("existing-id", baseInput);

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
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

  it("returns a specific message when the database rejects the write via row-level security", async () => {
    mockEqForUpdate.mockResolvedValue({
      error: { message: "new row violates row-level security policy", code: "42501" },
    });
    const { updateShipment } = await import("./save-shipment");

    const result = await updateShipment("existing-id", baseInput);

    expect(result).toEqual({
      success: false,
      error: "You are not authorized to perform this action.",
    });
  });
});
