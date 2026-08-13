import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { TOLL_STATUS_OPTIONS } from "@/lib/constants/entry-form";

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

  it("renders Toll Status as a dropdown with exactly Claimed / Not Claimed / Not Applicable", async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn();

    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={onFieldChange}
        isTollApplicable
      />,
    );

    expect(TOLL_STATUS_OPTIONS).toEqual(["Claimed", "Not Claimed", "Not Applicable"]);

    const trigger = screen.getByRole("combobox", { name: /toll status/i });
    await user.click(trigger);

    for (const option of TOLL_STATUS_OPTIONS) {
      expect(screen.getByRole("option", { name: option })).toBeInTheDocument();
    }

    await user.click(screen.getByRole("option", { name: "Not Claimed" }));
    expect(onFieldChange).toHaveBeenCalledWith("toll_status", "Not Claimed");
  });

  it("does not crash when an existing saved value doesn't match one of the three options", () => {
    const values = { ...buildDefaultEntryFormValues("2026-08-10", null), toll_status: "Legacy free text value" };

    render(<EntryFormGroupToll values={values} onFieldChange={() => {}} isTollApplicable />);

    const trigger = screen.getByRole("combobox", { name: /toll status/i });
    expect(trigger).not.toHaveTextContent("Legacy free text value");
  });
});
