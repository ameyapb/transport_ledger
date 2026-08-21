import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsToolbar } from "./statement-of-bills-toolbar";

const noop = () => {};

describe("StatementOfBillsToolbar", () => {
  it("calls onSearchChange as the user types in the search box", () => {
    const onSearchChange = vi.fn();
    render(
      <StatementOfBillsToolbar
        search="" onSearchChange={onSearchChange}
        tankerNoFilter="" onTankerNoFilterChange={noop} knownTankerNos={["MH-01-AB-1234"]}
        paymentStatusFilter="all" onPaymentStatusFilterChange={noop}
        dateFrom="" dateTo="" onDateRangeChange={noop}
        visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={noop}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: "acme" } });
    expect(onSearchChange).toHaveBeenCalledWith("acme");
  });

  it("renders the Columns popover trigger", () => {
    render(
      <StatementOfBillsToolbar
        search="" onSearchChange={noop}
        tankerNoFilter="" onTankerNoFilterChange={noop} knownTankerNos={[]}
        paymentStatusFilter="all" onPaymentStatusFilterChange={noop}
        dateFrom="" dateTo="" onDateRangeChange={noop}
        visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={noop}
      />,
    );
    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });
});
