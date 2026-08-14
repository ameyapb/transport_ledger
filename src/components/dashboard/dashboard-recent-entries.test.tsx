import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardRecentEntries } from "./dashboard-recent-entries";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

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

function makeShipment(overrides: Partial<ShipmentRow>): ShipmentRow {
  return {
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
    ...overrides,
  };
}

describe("DashboardRecentEntries", () => {
  it("renders shipment rows without a Delete action, even for Admin", () => {
    render(
      <DashboardRecentEntries
        shipments={[makeShipment({})]}
        lookups={EMPTY_LOOKUPS}
        lastEnteredBy={null}
        currentUserRole={USER_ROLE_ADMIN}
      />,
    );

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("opens the entry in read-only view mode on row click, regardless of role", async () => {
    const user = userEvent.setup();
    render(
      <DashboardRecentEntries
        shipments={[makeShipment({})]}
        lookups={EMPTY_LOOKUPS}
        lastEnteredBy={null}
        currentUserRole={USER_ROLE_OTHER}
      />,
    );

    await user.click(screen.getByText("MH01AB1234"));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Close" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("opens the entry in editable mode when the Edit action is clicked for an editing-capable role", async () => {
    const user = userEvent.setup();
    render(
      <DashboardRecentEntries
        shipments={[makeShipment({})]}
        lookups={EMPTY_LOOKUPS}
        lastEnteredBy={null}
        currentUserRole={USER_ROLE_ADMIN}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });
});
