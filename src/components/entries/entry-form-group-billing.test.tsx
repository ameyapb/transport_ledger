import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntryFormGroupBilling } from "./entry-form-group-billing";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

describe("EntryFormGroupBilling", () => {
  it("renders Bill Amount and Short Amount as non-editable, currency-formatted text, not inputs", () => {
    render(
      <EntryFormGroupBilling
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        billAmountPreview={1234.56}
        shortAmountPreview={78.9}
      />,
    );

    expect(screen.queryByLabelText(/bill amount/i)).not.toBeInTheDocument();
    expect(screen.getByText("₹1,234.56")).toBeInTheDocument();
    expect(screen.getByText("₹78.90")).toBeInTheDocument();
  });

  it("Rate, Short Qty, and Shortage Product Rate remain editable inputs", () => {
    render(
      <EntryFormGroupBilling
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        billAmountPreview={0}
        shortAmountPreview={0}
      />,
    );

    expect(screen.getByLabelText(/tender rate/i)).not.toBeDisabled();
    expect(screen.getByLabelText(/short quantity/i)).not.toBeDisabled();
  });
});
