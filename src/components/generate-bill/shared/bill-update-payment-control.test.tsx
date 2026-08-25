import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BillUpdatePaymentControl } from "./bill-update-payment-control";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("BillUpdatePaymentControl", () => {
  it("opens the Payment Prompt for Payment Received and submits the amount/details to the action", async () => {
    const updatePayment = vi.fn().mockResolvedValue({ success: true });
    const onUpdated = vi.fn();
    render(
      <BillUpdatePaymentControl
        billId="bill-1"
        onUpdated={onUpdated}
        updatePayment={updatePayment}
        successMessage="Payment status updated."
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Received"));

    await userEvent.type(screen.getByLabelText("Amount Received"), "1000");
    await userEvent.type(screen.getByLabelText("Payment Details"), "cash");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(updatePayment).toHaveBeenCalledWith({
        id: "bill-1",
        status: "Payment Received",
        amountReceived: "1000",
        paymentDetails: "CASH",
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it("treats Payment Pending as a no-op that does not open the prompt", async () => {
    const updatePayment = vi.fn();
    render(
      <BillUpdatePaymentControl
        billId="bill-1"
        onUpdated={vi.fn()}
        updatePayment={updatePayment}
        successMessage="Payment status updated."
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Pending"));

    expect(screen.queryByText("Amount Received")).not.toBeInTheDocument();
    expect(updatePayment).not.toHaveBeenCalled();
  });

  it("shows an error and does not call onUpdated when the update fails", async () => {
    const updatePayment = vi.fn().mockResolvedValue({ success: false, error: "nope" });
    const onUpdated = vi.fn();
    render(
      <BillUpdatePaymentControl
        billId="bill-1"
        onUpdated={onUpdated}
        updatePayment={updatePayment}
        successMessage="Payment status updated."
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Received"));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(updatePayment).toHaveBeenCalled();
    });
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
