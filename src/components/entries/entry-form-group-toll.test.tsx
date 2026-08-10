import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

describe("EntryFormGroupToll", () => {
  it("disables all 5 toll fields when not toll-applicable", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        isTollApplicable={false}
      />,
    );

    expect(screen.getByLabelText(/challan status/i)).toBeDisabled();
    expect(screen.getByLabelText(/toll status/i)).toBeDisabled();
    expect(screen.getByLabelText(/toll amount/i)).toBeDisabled();
    expect(screen.getByLabelText(/toll payment status/i)).toBeDisabled();
    expect(screen.getByLabelText(/cash toll/i)).toBeDisabled();
  });

  it("enables toll fields when toll-applicable", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        isTollApplicable
      />,
    );

    expect(screen.getByLabelText(/challan status/i)).not.toBeDisabled();
  });
});
