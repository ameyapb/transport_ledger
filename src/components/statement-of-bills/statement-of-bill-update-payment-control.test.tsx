import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StatementOfBillUpdatePaymentControl } from "./statement-of-bill-update-payment-control";

const mockUpdateStatementOfBillPayment = vi.fn();
vi.mock("@/lib/actions/update-statement-of-bill-payment", () => ({
  updateStatementOfBillPayment: (...args: unknown[]) => mockUpdateStatementOfBillPayment(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("StatementOfBillUpdatePaymentControl", () => {
  beforeEach(() => {
    mockUpdateStatementOfBillPayment.mockReset();
    mockUpdateStatementOfBillPayment.mockResolvedValue({ success: true });
  });

  it("does not open the payment prompt when 'Payment Pending' is chosen", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillUpdatePaymentControl rowId="row-1" onUpdated={() => {}} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Payment Pending" }));

    expect(screen.queryByText(/record partial payment|record payment received/i)).not.toBeInTheDocument();
    expect(mockUpdateStatementOfBillPayment).not.toHaveBeenCalled();
  });

  it("opens the payment prompt when 'Partial Paid' is chosen", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillUpdatePaymentControl rowId="row-1" onUpdated={() => {}} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Partial Paid" }));

    expect(screen.getByText(/record partial payment/i)).toBeInTheDocument();
  });

  it("calls updateStatementOfBillPayment with the row id and status on submit, then calls onUpdated", async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(<StatementOfBillUpdatePaymentControl rowId="row-42" onUpdated={onUpdated} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Payment Received" }));
    await user.type(screen.getByLabelText(/amount received/i), "1000");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    await waitFor(() => {
      expect(mockUpdateStatementOfBillPayment).toHaveBeenCalledWith({
        id: "row-42",
        status: "Payment Received",
        amountReceived: "1000",
        paymentDetails: "",
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });
});
