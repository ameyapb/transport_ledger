import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentPromptDialog } from "./payment-prompt-dialog";

describe("PaymentPromptDialog", () => {
  it("renders Amount Received and Payment Details fields when open", () => {
    render(
      <PaymentPromptDialog
        open
        onOpenChange={() => {}}
        status="partial"
        onSubmit={async () => ({ success: true })}
      />,
    );

    expect(screen.getByLabelText(/amount received/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/payment details/i)).toBeInTheDocument();
  });

  it("force-uppercases Payment Details as the user types", async () => {
    const user = userEvent.setup();
    render(
      <PaymentPromptDialog
        open
        onOpenChange={() => {}}
        status="received"
        onSubmit={async () => ({ success: true })}
      />,
    );

    await user.type(screen.getByLabelText(/payment details/i), "cheque no 123");

    expect(screen.getByLabelText(/payment details/i)).toHaveValue("CHEQUE NO 123");
  });

  it("calls onSubmit with the entered amount and details, then closes on success", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: true as const }));
    const onOpenChange = vi.fn();
    render(
      <PaymentPromptDialog open onOpenChange={onOpenChange} status="partial" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText(/amount received/i), "2500");
    await user.type(screen.getByLabelText(/payment details/i), "upi");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onSubmit).toHaveBeenCalledWith("2500", "UPI");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("submits with both fields blank when the user leaves them empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: true as const }));
    render(
      <PaymentPromptDialog open onOpenChange={() => {}} status="received" onSubmit={onSubmit} />,
    );

    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onSubmit).toHaveBeenCalledWith("", "");
  });

  it("stays open and does not clear fields when onSubmit returns an error", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: false as const, error: "boom" }));
    const onOpenChange = vi.fn();
    render(
      <PaymentPromptDialog open onOpenChange={onOpenChange} status="partial" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText(/amount received/i), "500");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByLabelText(/amount received/i)).toHaveValue(500);
  });
});
