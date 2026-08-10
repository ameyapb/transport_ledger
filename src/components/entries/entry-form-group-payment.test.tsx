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
      />,
    );

    expect(screen.queryByText("Toll Reimbursement Pending")).not.toBeInTheDocument();
  });
});
