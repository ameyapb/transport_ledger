import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesTable } from "./entries-table";

const shipment = {
  id: "1",
  vehicle_no: "MH01AB1234",
  date_of_loading: "2026-08-10",
  loaded_from: "IOCL Trombay",
  loaded_to: "Pune",
  vehicle_qnt: 12000,
  vehicle_qnt_unit: "KL",
  bill_amount: 1000,
  payment_status: "Payment Pending",
  toll_status: "Payment Pending",
};

describe("EntriesTable Vehicle Qty column", () => {
  it("shows the quantity together with its unit", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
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
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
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
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("hides both Edit and Delete and disables row click when canEdit is false", async () => {
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    await user.click(screen.getByText("MH01AB1234"));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("EntriesTable view action", () => {
  it("renders a View action that calls onViewRow without triggering row click", async () => {
    const onViewRow = vi.fn();
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onViewRow={onViewRow}
        canEdit
        canDelete
      />,
    );

    await user.click(screen.getByRole("button", { name: "View" }));

    expect(onViewRow).toHaveBeenCalledWith("1");
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("still shows View when canEdit and canDelete are both false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
  });

  it("hides View when canView is explicitly false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
        canView={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "View" })).not.toBeInTheDocument();
  });
});
