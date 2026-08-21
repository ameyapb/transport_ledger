import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesPageClient } from "./entries-page-client";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const mockUpdateShipment = vi.fn().mockResolvedValue({ success: true, id: "1" });
vi.mock("@/lib/actions/save-shipment", async () => {
  const actual = await vi.importActual("@/lib/actions/save-shipment");
  return { ...actual, updateShipment: (...args: unknown[]) => mockUpdateShipment(...args) };
});

const mockDeleteShipment = vi.fn().mockResolvedValue({ success: true });
vi.mock("@/lib/actions/delete-shipment", () => ({
  deleteShipment: (...args: unknown[]) => mockDeleteShipment(...args),
}));

const VISIBLE_TABLE_SELECTOR = '[data-slot="table"]';

function getVisibleTable(container: HTMLElement): HTMLElement {
  const table = container.querySelector<HTMLElement>(VISIBLE_TABLE_SELECTOR);
  if (!table) throw new Error("Visible EntriesTable not found in container");
  return table;
}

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
    cash_toll_received: 0,
    toll_amount_received_from_company: 0,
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

describe("EntriesPageClient entry type toggle", () => {
  it("switches to Statement of Bills and renders the Statement of Bills table", async () => {
    const shipments = [buildShipment({ id: "1" })];
    const user = userEvent.setup();
    render(
      <EntriesPageClient
        initialShipments={shipments}
        lookups={lookups}
        lastEnteredBy={null}
        currentUserRole={USER_ROLE_ADMIN}
        statementOfBillRows={[]}
      />,
    );

    await user.click(screen.getByRole("tab", { name: /statement of bills/i }));

    expect(screen.getByRole("tab", { name: /statement of bills/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/no statement of bills rows/i)).toBeInTheDocument();
  });
});

describe("EntriesPageClient row density", () => {
  it("applies the toolbar's selected row density to the visible table", async () => {
    const shipments = [buildShipment({ id: "1" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );

    await user.click(screen.getByRole("button", { name: /^compact density$/i }));

    const table = getVisibleTable(container);
    expect(within(table).getByText("MH01AB1234")).toHaveClass("py-2");
  });
});

describe("EntriesPageClient filtering", () => {
  it("hides shipments that don't match the search text", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999" }),
    ];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.getByText("MH02ZZ9999")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "MH01");

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.queryByText("MH02ZZ9999")).not.toBeInTheDocument();
  });

  it("filters by payment status bucket, treating 'Partial Paid' as Partial not Paid", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234", payment_status: "Partial Paid" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999", payment_status: "Payment Received" }),
    ];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("combobox", { name: "Payment Status" }));
    await user.click(screen.getByRole("option", { name: "Partial" }));

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.queryByText("MH02ZZ9999")).not.toBeInTheDocument();
  });
});

describe("EntriesPageClient edit flow", () => {
  it("never forwards the generated bill_amount/short_amount columns to updateShipment when editing an entry unchanged", async () => {
    mockUpdateShipment.mockClear();
    const shipments = [buildShipment({ id: "1", vehicle_no: "MH01AB1234" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(table.getByRole("button", { name: "Edit" }));
    await user.click(await screen.findByRole("button", { name: "Save" }));

    expect(mockUpdateShipment).toHaveBeenCalledTimes(1);
    const [, input] = mockUpdateShipment.mock.calls[0];
    expect(input).not.toHaveProperty("bill_amount");
    expect(input).not.toHaveProperty("short_amount");
    expect(input).not.toHaveProperty("id");
  });
});

describe("EntriesPageClient view flow", () => {
  it("opens the entry in read-only mode when a row is clicked, with no Save button", async () => {
    const shipments = [buildShipment({ id: "1", vehicle_no: "MH01AB1234" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(table.getByText("MH01AB1234"));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Close" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});

describe("EntriesPageClient delete flow", () => {
  it("does not delete until the confirm dialog is accepted", async () => {
    mockDeleteShipment.mockClear();
    const shipments = [buildShipment({ id: "1", vehicle_no: "MH01AB1234" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(table.getByRole("button", { name: "Delete" }));

    expect(mockDeleteShipment).not.toHaveBeenCalled();
    expect(screen.getByText("Are you sure you want to delete this entry?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(mockDeleteShipment).toHaveBeenCalledWith("1");
  });

  it("keeps the entry when the confirm dialog is cancelled", async () => {
    mockDeleteShipment.mockClear();
    const shipments = [buildShipment({ id: "1", vehicle_no: "MH01AB1234" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(table.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteShipment).not.toHaveBeenCalled();
    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
  });
});

describe("EntriesPageClient export/import dialogs", () => {
  it("opens the Export Columns dialog from the header Export button", async () => {
    const shipments = [buildShipment({ id: "1" })];
    const user = userEvent.setup();
    render(<EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />);

    await user.click(screen.getByRole("button", { name: /export/i }));

    expect(screen.getByText("Export Columns")).toBeInTheDocument();
  });

  it("opens the Import Data dialog from the header Import button", async () => {
    const shipments = [buildShipment({ id: "1" })];
    const user = userEvent.setup();
    render(<EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />);

    await user.click(screen.getByRole("button", { name: /import data/i }));

    expect(screen.getByRole("heading", { name: "Import Data" })).toBeInTheDocument();
  });

  it("applies the export dialog's vehicle filter to the on-screen table too", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999" }),
    ];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.getByText("MH02ZZ9999")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /export/i }));
    await user.click(screen.getByRole("combobox", { name: "Vehicle" }));
    await user.click(screen.getByRole("option", { name: "MH01AB1234" }));

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.queryByText("MH02ZZ9999")).not.toBeInTheDocument();
  });

  it("shows an export filter indicator on the toolbar once an export filter is applied", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999" }),
    ];
    const user = userEvent.setup();
    render(<EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />);

    expect(screen.queryByText("Export filter active")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /export/i }));
    await user.click(screen.getByRole("combobox", { name: "Vehicle" }));
    await user.click(screen.getByRole("option", { name: "MH01AB1234" }));

    expect(screen.getByText("Export filter active")).toBeInTheDocument();
  });

  it("restores the full table when the export filter indicator's clear button is clicked", async () => {
    const shipments = [
      buildShipment({ id: "1", vehicle_no: "MH01AB1234" }),
      buildShipment({ id: "2", vehicle_no: "MH02ZZ9999" }),
    ];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );
    const table = within(getVisibleTable(container));

    await user.click(screen.getByRole("button", { name: /export/i }));
    await user.click(screen.getByRole("combobox", { name: "Vehicle" }));
    await user.click(screen.getByRole("option", { name: "MH01AB1234" }));
    expect(table.queryByText("MH02ZZ9999")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: /clear export filter/i }));

    expect(table.getByText("MH01AB1234")).toBeInTheDocument();
    expect(table.getByText("MH02ZZ9999")).toBeInTheDocument();
    expect(screen.queryByText("Export filter active")).not.toBeInTheDocument();
  });

  it("only prints the columns selected in the Export Columns dialog", async () => {
    const shipments = [buildShipment({ id: "1", vehicle_no: "MH01AB1234" })];
    const user = userEvent.setup();
    const { container } = render(
      <EntriesPageClient initialShipments={shipments} lookups={lookups} lastEnteredBy={null} currentUserRole={USER_ROLE_ADMIN} statementOfBillRows={[]} />,
    );

    await user.click(screen.getByRole("button", { name: /export/i }));
    await user.click(screen.getByRole("button", { name: "Clear All" }));
    await user.click(screen.getByLabelText("Vehicle No"));

    const printTable = container.querySelector<HTMLElement>("table.print\\:table");
    if (!printTable) throw new Error("Print table not found");
    const printTableScope = within(printTable);

    expect(printTableScope.getByText("Vehicle No")).toBeInTheDocument();
    expect(printTableScope.queryByText("SR No")).not.toBeInTheDocument();
    expect(printTableScope.getByText("MH01AB1234")).toBeInTheDocument();
  });
});
