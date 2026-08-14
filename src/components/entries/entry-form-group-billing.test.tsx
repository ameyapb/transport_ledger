import { describe, expect, it, vi } from "vitest";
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

  it("renders short_qty blank with placeholder 0 when null", () => {
    render(
      <EntryFormGroupBilling
        values={{ ...buildDefaultEntryFormValues("2026-08-10", null), short_qty: null }}
        onFieldChange={vi.fn()}
        billAmountPreview={0}
        shortAmountPreview={0}
      />,
    );

    const input = screen.getByLabelText("Short Quantity") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("0");
  });

  it("shows the formula with 0 fallback when quantity/rate/rtkm are null", () => {
    render(
      <EntryFormGroupBilling
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={vi.fn()}
        billAmountPreview={0}
        shortAmountPreview={0}
      />,
    );

    expect(screen.getByText(/0 KL × ₹0/)).toBeInTheDocument();
  });
});
