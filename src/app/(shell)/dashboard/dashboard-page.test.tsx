import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const EMPTY_LOOKUPS = {
  products: [],
  loadingPartyNames: [],
  enteredBySuggestions: [],
  vehicleNoSuggestions: [],
  lrNoSuggestions: [],
  driverNameSuggestions: [],
  loadedFromSuggestions: [],
  loadedToSuggestions: [],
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
            cash_toll_received: 0,
    toll_amount_received_from_company: 0,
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
