import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesTable } from "./entries-table";

const shipments = [
  {
    id: "1",
    vehicle_no: "MH01AB1234",
    date_of_loading: "2026-08-10",
    bill_amount: 1000,
    payment_status: "Partial Paid",
  },
];

describe("EntriesTable", () => {
  it("renders a Partial badge for 'Partial Paid' status (fixes POC miscategorization)", () => {
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByText("Partial")).toBeInTheDocument();
  });

  it("calls onRowClick with the shipment id when a row is clicked", async () => {
    const handleRowClick = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={handleRowClick} onDelete={vi.fn()} />);

    await user.click(screen.getByText("MH01AB1234"));

    expect(handleRowClick).toHaveBeenCalledWith("1");
  });
});
