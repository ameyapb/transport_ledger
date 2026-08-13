import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

describe("getActiveShipmentsForDashboard", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockIs.mockClear();
    mockOrder.mockReset();
  });

  it("queries shipments filtered to active (non-deleted) rows", async () => {
    mockOrder.mockResolvedValue({ data: [{ id: "1" }], error: null });

    const { getActiveShipmentsForDashboard } = await import("./get-active-shipments-for-dashboard");
    const result = await getActiveShipmentsForDashboard();

    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(result).toEqual([{ id: "1" }]);
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { getActiveShipmentsForDashboard } = await import("./get-active-shipments-for-dashboard");
    const result = await getActiveShipmentsForDashboard();

    expect(result).toEqual([]);
  });
});

const EMPTY_LOOKUPS = {
  eligibleLocations: [],
  eligibleTenders: [],
  products: [],
  loadingPartyNames: [],
  enteredBySuggestions: [],
  vehicleNoSuggestions: [],
  lrNoSuggestions: [],
  driverNameSuggestions: [],
  loadedFromSuggestions: [],
  loadedToSuggestions: [],
  loadingRefinerySuggestions: [],
  knownVehicles: [],
  knownDrivers: [],
};

describe("DashboardPageClient", () => {
  it("renders the empty state with a working + New Entry CTA when there are zero shipments", async () => {
    const { DashboardPageClient } = await import("./dashboard-page-client");
    const user = userEvent.setup();

    render(
      <DashboardPageClient
        recentShipments={[]}
        lookups={EMPTY_LOOKUPS}
        lastEnteredBy={null}
        currentUserRole="admin"
      />,
    );

    expect(screen.getByText("No shipments yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ New Entry" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renders the Recent Entries table when there is at least one shipment", async () => {
    const { DashboardPageClient } = await import("./dashboard-page-client");

    render(
      <DashboardPageClient
        recentShipments={[
          {
            id: "id-1",
            company_name: "SDC",
            date_of_loading: "2026-08-10",
            vehicle_no: "MH01AB1234",
            shipment_no: "SHP-1",
            lr_no: "",
            driver_name: "",
            license_no: "",
            loaded_from: "IOCL Trombay",
            loaded_to: "Pune",
            product: "Diesel",
            loading_refinery: "",
            loading_party_name: "",
            vehicle_qnt: 0,
            vehicle_qnt_unit: "KL",
            rtkm: 0,
            rate: 0,
            bill_amount: 1000,
            short_qty: 0,
            shortage_rate: 0,
            short_amount: 0,
            challan_status: "",
            toll_status: "Payment Pending",
            toll_amount: 0,
            toll_payment_status: "",
            cash_toll: 0,
            toll_short: 0,
            payment_status: "Payment Pending",
            payment_recd: 0,
            payment_details: "",
            runsheet_payment_details: "",
            entered_by: "",
            license_pending: false,
          },
        ]}
        lookups={EMPTY_LOOKUPS}
        lastEnteredBy={null}
        currentUserRole="admin"
      />,
    );

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.queryByText("No shipments yet.")).not.toBeInTheDocument();
  });
});
