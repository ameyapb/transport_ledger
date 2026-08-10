import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesPageClient } from "./entries-page-client";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

function buildShipment(overrides: Partial<ShipmentRow>): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-10",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "LR-1",
    driver_name: "RAM KUMAR",
    license_no: "",
    loaded_from: "IOCL Trombay",
    loaded_to: "Pune",
    product: "Diesel",
    loading_refinery: "Trombay Refinery",
    loading_party_name: "BPCL SP2 SGC",
    vehicle_qnt: 24,
    vehicle_qnt_unit: "KL",
    rtkm: 150,
    rate: 10,
    short_qty: 0,
    shortage_rate: 0,
    challan_status: "Pending",
    toll_status: "Payment Pending",
    toll_amount: 0,
    toll_payment_status: "Payment Pending",
    cash_toll: 0,
    toll_short: 0,
    payment_status: "Payment Pending",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "Amit",
    license_pending: false,
    bill_amount: 1000,
    short_amount: 0,
    ...overrides,
  };
}

const lookups = {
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

describe("EntriesPageClient filtering", () => {
  it("hides shipments that don't match the search text", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999" }),
    ];
    const user = userEvent.setup();
    render(<EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} />);

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.getByText("MH02ZZ9999")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "MH01");

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.queryByText("MH02ZZ9999")).not.toBeInTheDocument();
  });

  it("filters by payment status bucket, treating 'Partial Paid' as Partial not Paid", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234", payment_status: "Partial Paid" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999", payment_status: "Payment Received" }),
    ];
    const user = userEvent.setup();
    render(<EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} />);

    await user.click(screen.getByRole("combobox", { name: /payment status/i }));
    await user.click(screen.getByRole("option", { name: "Partial" }));

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.queryByText("MH02ZZ9999")).not.toBeInTheDocument();
  });
});
