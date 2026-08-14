import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { TOLL_STATUS_OPTIONS } from "@/lib/constants/entry-form";

describe("EntryFormGroupToll", () => {
  it("disables all 6 toll fields when not toll-applicable", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        isTollApplicable={false}
        tollShortPreview={0}
      />,
    );

    expect(screen.getByLabelText(/toll status/i)).not.toBeDisabled();
    expect(screen.getByLabelText("Fastag Toll Amount")).toBeDisabled();
    expect(screen.getByLabelText(/toll payment status/i)).toBeDisabled();
    expect(screen.getByLabelText("Cash Toll Applicable")).toBeDisabled();
    expect(screen.getByLabelText("Cash Toll Received")).toBeDisabled();
    expect(screen.getByLabelText("Toll Amount Received from Company")).toBeDisabled();
  });

  it("enables toll fields when toll-applicable", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={() => {}}
        isTollApplicable
        tollShortPreview={0}
      />,
    );

    expect(screen.getByLabelText("Cash Toll Received")).not.toBeDisabled();
  });

  it("renders Toll Short as a read-only computed card, not an input", () => {
    render(
      <EntryFormGroupToll
        values={{ ...buildDefaultEntryFormValues("2026-08-10", null), cash_toll: 100, cash_toll_received: 60 }}
        onFieldChange={() => {}}
        isTollApplicable
        tollShortPreview={40}
      />,
    );

    expect(screen.queryByLabelText(/toll short/i)).not.toBeInTheDocument();
    expect(screen.getByText("Toll Short (auto)")).toBeInTheDocument();
    expect(screen.getByText(/40/)).toBeInTheDocument();
  });

  it("renders Toll Status as a dropdown with exactly Claimed / Not Claimed / Not Applicable", async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn();

    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={onFieldChange}
        isTollApplicable
        tollShortPreview={0}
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

    render(
      <EntryFormGroupToll values={values} onFieldChange={() => {}} isTollApplicable tollShortPreview={0} />,
    );

    const trigger = screen.getByRole("combobox", { name: /toll status/i });
    expect(trigger).not.toHaveTextContent("Legacy free text value");
  });
});

describe("EntryFormGroupToll - Toll Amount Received from Company", () => {
  it("renders Toll Amount Received from Company between Cash Toll Received and Toll Short", () => {
    render(
      <EntryFormGroupToll
        values={{ ...buildDefaultEntryFormValues("2026-08-10", null), toll_amount_received_from_company: 300 }}
        onFieldChange={vi.fn()}
        isTollApplicable
        tollShortPreview={0}
      />,
    );

    const input = screen.getByLabelText(/toll amount received from company/i) as HTMLInputElement;
    expect(input.value).toBe("300");
  });

  it("updates toll_amount_received_from_company on change", async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn();

    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={onFieldChange}
        isTollApplicable
        tollShortPreview={0}
      />,
    );

    const input = screen.getByLabelText(/toll amount received from company/i);
    await user.type(input, "7");

    expect(onFieldChange).toHaveBeenCalledWith("toll_amount_received_from_company", 7);
  });
});

describe("EntryFormGroupToll disabled prop", () => {
  it("disables Toll Status even when toll is applicable, when disabled is true", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={vi.fn()}
        isTollApplicable
        tollShortPreview={0}
        disabled
      />,
    );

    expect(screen.getByLabelText("Toll Status")).toBeDisabled();
  });
});
