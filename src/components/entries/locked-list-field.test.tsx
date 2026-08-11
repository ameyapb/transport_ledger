import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LockedListField } from "./locked-list-field";
import { OTHER_OPTION_LABEL } from "@/lib/constants/entry-form";

describe("LockedListField", () => {
  it("reveals an inline text input when the Other option is chosen", async () => {
    const user = userEvent.setup();
    render(
      <LockedListField
        id="product"
        label="Product"
        value=""
        options={["Diesel"]}
        placeholder="Select product"
        onValueSelected={vi.fn()}
        onCustomValueSaved={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));

    expect(screen.getByPlaceholderText(/new value/i)).toBeInTheDocument();
  });

  it("calls onCustomValueSaved and onValueSelected with the typed value when Save is clicked", async () => {
    const handleSaved = vi.fn();
    const handleSelected = vi.fn();
    const user = userEvent.setup();
    render(
      <LockedListField
        id="product"
        label="Product"
        value=""
        options={[]}
        placeholder="Select product"
        onValueSelected={handleSelected}
        onCustomValueSaved={handleSaved}
      />,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));
    await user.type(screen.getByPlaceholderText(/new value/i), "Kerosene");
    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(handleSaved).toHaveBeenCalledWith("Kerosene");
    expect(handleSelected).toHaveBeenCalledWith("Kerosene");
  });

  it("calls onValueSelected directly when an existing option is chosen", async () => {
    const handleSelected = vi.fn();
    const user = userEvent.setup();
    render(
      <LockedListField
        id="product"
        label="Product"
        value=""
        options={["Diesel"]}
        placeholder="Select product"
        onValueSelected={handleSelected}
        onCustomValueSaved={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText("Diesel"));

    expect(handleSelected).toHaveBeenCalledWith("Diesel");
  });
});
