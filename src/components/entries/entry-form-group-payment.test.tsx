import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntryFormGroupPayment } from "./entry-form-group-payment";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

describe("EntryFormGroupPayment", () => {
  it("renders only the options passed via paymentStatusOptions", async () => {
    render(
      <EntryFormGroupPayment
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        paymentStatusOptions={["Payment Pending", "Partial Paid", "Payment Received"]}
        suggestedPaymentRecd={0}
      />,
    );

    expect(screen.queryByText("Toll Reimbursement Pending")).not.toBeInTheDocument();
  });

  it("labels the field Trip Amount Received", () => {
    render(
      <EntryFormGroupPayment
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        paymentStatusOptions={["Payment Pending"]}
        suggestedPaymentRecd={0}
      />,
    );

    expect(screen.getByText("Trip Amount Received")).toBeInTheDocument();
    expect(screen.queryByText("Payment Amount Received")).not.toBeInTheDocument();
  });

  it("shows a suggested-value caption reflecting Bill Amount minus Short Amount", () => {
    render(
      <EntryFormGroupPayment
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        paymentStatusOptions={["Payment Pending"]}
        suggestedPaymentRecd={1234}
      />,
    );

    expect(screen.getByText(/1,234/)).toBeInTheDocument();
  });
});
