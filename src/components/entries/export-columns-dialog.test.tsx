import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExportColumnsDialog } from "./export-columns-dialog";
import { EXPORT_COLUMN_KEYS } from "@/lib/constants/export-columns";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow> = {}): ShipmentRow {
  return {
    id: "1",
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
    loading_refinery: "",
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

describe("ExportColumnsDialog", () => {
  it("renders all 31 column checkboxes, checked by default", () => {
    render(
      <ExportColumnsDialog
        open
        onOpenChange={vi.fn()}
        shipments={[buildShipment()]}
        knownVehicles={["MH01AB1234"]}
        onFiltersApplied={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("SR No")).toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(EXPORT_COLUMN_KEYS.length);
  });

  it("Clear All unchecks every column, Select All rechecks them", async () => {
    const user = userEvent.setup();
    render(
      <ExportColumnsDialog
        open
        onOpenChange={vi.fn()}
        shipments={[buildShipment()]}
        knownVehicles={[]}
        onFiltersApplied={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Clear All" }));
    expect(screen.getByLabelText("SR No")).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Select All" }));
    expect(screen.getByLabelText("SR No")).toBeChecked();
  });

  it("calls onFiltersApplied when the vehicle filter changes", async () => {
    const user = userEvent.setup();
    const onFiltersApplied = vi.fn();
    render(
      <ExportColumnsDialog
        open
        onOpenChange={vi.fn()}
        shipments={[buildShipment()]}
        knownVehicles={["MH01AB1234"]}
        onFiltersApplied={onFiltersApplied}
      />,
    );

    await user.click(screen.getByLabelText("Vehicle"));
    await user.click(await screen.findByText("MH01AB1234"));

    expect(onFiltersApplied).toHaveBeenCalledWith(expect.objectContaining({ vehicleNo: "MH01AB1234" }));
  });

  it("narrows the visible columns to those matching the search text", async () => {
    const user = userEvent.setup();
    render(
      <ExportColumnsDialog
        open
        onOpenChange={vi.fn()}
        shipments={[buildShipment()]}
        knownVehicles={[]}
        onFiltersApplied={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Filter columns..."), "toll");

    expect(screen.getByLabelText("Toll Status")).toBeInTheDocument();
    expect(screen.queryByLabelText("SR No")).not.toBeInTheDocument();
  });

  it("shows a no-matches message when the column search matches nothing", async () => {
    const user = userEvent.setup();
    render(
      <ExportColumnsDialog
        open
        onOpenChange={vi.fn()}
        shipments={[buildShipment()]}
        knownVehicles={[]}
        onFiltersApplied={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Filter columns..."), "nonexistent-column-xyz");

    expect(screen.getByText("No columns match your search.")).toBeInTheDocument();
  });
});
