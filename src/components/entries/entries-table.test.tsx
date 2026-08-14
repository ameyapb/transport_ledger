import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesTable } from "./entries-table";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
import { EXPORT_COLUMN_KEYS } from "@/lib/constants/export-columns";

const shipment = {
  id: "1",
  company_name: "SDC",
  vehicle_no: "MH01AB1234",
  date_of_loading: "2026-08-10",
  shipment_no: "SHP-1",
  lr_no: "LR-1",
  driver_name: "RAM KUMAR",
  license_no: "",
  loaded_from: "IOCL Trombay",
  loaded_to: "Pune",
  product: "Diesel",
  loading_party_name: "BPCL SP2 SGC",
  vehicle_qnt: 12000,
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
};

describe("EntriesTable Vehicle Qty column", () => {
  it("shows the quantity together with its unit", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Vehicle Qty")).toBeInTheDocument();
    expect(screen.getByText("12000 KL")).toBeInTheDocument();
  });
});

describe("EntriesTable role gating", () => {
  it("renders Edit and Delete actions when canEdit and canDelete are both true", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("hides the Delete action when canDelete is false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("hides both Edit and Delete but still allows row click to view when canEdit is false", async () => {
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    await user.click(screen.getByText("MH01AB1234"));
    expect(onRowClick).toHaveBeenCalledWith("1");
  });
});

describe("EntriesTable row click", () => {
  it("calls onRowClick (view) and not onEditRow when a row is clicked", async () => {
    const onRowClick = vi.fn();
    const onEditRow = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onEditRow={onEditRow}
        canEdit
        canDelete
      />,
    );

    await user.click(screen.getByText("MH01AB1234"));

    expect(onRowClick).toHaveBeenCalledWith("1");
    expect(onEditRow).not.toHaveBeenCalled();
  });

  it("calls onEditRow and not onRowClick when the Edit action is clicked", async () => {
    const onRowClick = vi.fn();
    const onEditRow = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onEditRow={onEditRow}
        canEdit
        canDelete
      />,
    );

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect(onEditRow).toHaveBeenCalledWith("1");
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("EntriesTable column visibility", () => {
  it("renders only the columns listed in visibleColumnKeys, merging loaded_from/loaded_to into Route", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Vehicle No")).toBeInTheDocument();
    expect(screen.getByText("Route")).toBeInTheDocument();
    expect(screen.queryByText("Driver")).not.toBeInTheDocument();
    expect(screen.queryByText("RTKM")).not.toBeInTheDocument();
  });

  it("renders every field as its own column, including loaded_from and loaded_to separately, when visibleColumnKeys omits the merged Route pair adjacency", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={["vehicle_no", "driver_name", "rtkm", "loaded_from"]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Driver")).toBeInTheDocument();
    expect(screen.getByText("RTKM")).toBeInTheDocument();
    expect(screen.getByText("Loaded From")).toBeInTheDocument();
    expect(screen.queryByText("Route")).not.toBeInTheDocument();
  });

  it("renders the full 32-column set without error when every column is selected", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={EXPORT_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Entry By")).toBeInTheDocument();
  });
});

describe("EntriesTable null-safe rendering", () => {
  it("renders a blank cell (not the literal 'null') for a null numeric field", () => {
    render(
      <EntriesTable
        shipments={[{ ...shipment, rate: null }]}
        visibleColumnKeys={["rate"]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.queryByText("null")).not.toBeInTheDocument();
  });

  it("avoids rendering the literal word null for vehicle_qnt when quantity is null", () => {
    render(
      <EntriesTable
        shipments={[{ ...shipment, vehicle_qnt: null }]}
        visibleColumnKeys={["vehicle_qnt"]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
  });

  it("avoids rendering the literal word null for vehicle_qnt when the unit is null but quantity is set", () => {
    render(
      <EntriesTable
        shipments={[{ ...shipment, vehicle_qnt: 24, vehicle_qnt_unit: null as unknown as string }]}
        visibleColumnKeys={["vehicle_qnt"]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onEditRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
  });
});
