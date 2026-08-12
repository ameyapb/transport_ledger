import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesTable } from "./entries-table";
import { TABLE_ROW_DENSITY } from "@/lib/constants/table-density";

const shipments = [
  {
    id: "1",
    vehicle_no: "MH01AB1234",
    date_of_loading: "2026-08-10",
    loaded_from: "IOCL Trombay",
    loaded_to: "Pune",
    bill_amount: 1000,
    payment_status: "Partial Paid",
    toll_status: "Payment Pending",
  },
];

describe("EntriesTable", () => {
  it("renders a Partial badge for 'Partial Paid' payment status (fixes POC miscategorization)", () => {
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    const row = screen.getByText("MH01AB1234").closest("tr")!;
    expect(within(row).getByText("Partial")).toBeInTheDocument();
  });

  it("renders a merged Route column combining loaded_from and loaded_to", () => {
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    const row = screen.getByText("MH01AB1234").closest("tr")!;
    expect(within(row).getByText((_, element) => element?.textContent === "IOCL Trombay→Pune")).toBeInTheDocument();
  });

  it("renders a Toll Status badge bucketed the same way as Payment Status", () => {
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    const row = screen.getByText("MH01AB1234").closest("tr")!;
    expect(within(row).getByText("Pending")).toBeInTheDocument();
  });

  it("calls onRowClick with the shipment id when a row is clicked", async () => {
    const handleRowClick = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={handleRowClick} onDelete={vi.fn()} />);

    await user.click(screen.getByText("MH01AB1234"));

    expect(handleRowClick).toHaveBeenCalledWith("1");
  });

  it("renders an Edit icon button that calls onRowClick without also triggering the row click", async () => {
    const handleRowClick = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={handleRowClick} onDelete={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /edit/i }));

    expect(handleRowClick).toHaveBeenCalledTimes(1);
    expect(handleRowClick).toHaveBeenCalledWith("1");
  });

  it("renders a Delete icon button that calls onDelete with the shipment id", async () => {
    const handleDelete = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={handleDelete} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(handleDelete).toHaveBeenCalledWith("1");
  });

  it("renders a zero bill amount without bold emphasis", () => {
    const zeroAmountShipment = [{ ...shipments[0], bill_amount: 0 }];
    render(<EntriesTable shipments={zeroAmountShipment} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByText("0")).toHaveClass("text-muted-foreground");
  });

  it("defaults to comfortable row padding when no rowDensity is given", () => {
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByText("MH01AB1234")).toHaveClass("py-3");
  });

  it("applies tighter row padding for compact and ultra-compact density", () => {
    const { rerender } = render(
      <EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} rowDensity={TABLE_ROW_DENSITY.COMPACT} />,
    );
    expect(screen.getByText("MH01AB1234")).toHaveClass("py-2");

    rerender(
      <EntriesTable
        shipments={shipments}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        rowDensity={TABLE_ROW_DENSITY.ULTRA_COMPACT}
      />,
    );
    expect(screen.getByText("MH01AB1234")).toHaveClass("py-1");
  });
});
