import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunsheetBillUpdatePaymentControl } from "./runsheet-bill-update-payment-control";

const mockUpdateRunsheetBillPayment = vi.fn();
vi.mock("@/lib/actions/update-runsheet-bill-payment", () => ({
  updateRunsheetBillPayment: (...args: unknown[]) => mockUpdateRunsheetBillPayment(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillUpdatePaymentControl", () => {
  it("opens the Payment Prompt for Payment Received and submits the amount/details to the action", async () => {
    mockUpdateRunsheetBillPayment.mockResolvedValue({ success: true });
    const onUpdated = vi.fn();
    render(<RunsheetBillUpdatePaymentControl billId="bill-1" onUpdated={onUpdated} />);

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Received"));

    await userEvent.type(screen.getByLabelText("Amount Received"), "1000");
    await userEvent.type(screen.getByLabelText("Payment Details"), "cash");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(mockUpdateRunsheetBillPayment).toHaveBeenCalledWith({
        id: "bill-1",
        status: "Payment Received",
        amountReceived: "1000",
        paymentDetails: "CASH",
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it("treats Payment Pending as a no-op that does not open the prompt", async () => {
    render(<RunsheetBillUpdatePaymentControl billId="bill-1" onUpdated={vi.fn()} />);

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Pending"));

    expect(screen.queryByText("Amount Received")).not.toBeInTheDocument();
  });
});
