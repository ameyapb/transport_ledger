import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { AutocompleteField } from "./autocomplete-field";

function ControlledAutocompleteField({
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof AutocompleteField>, "value"> & { onChange: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <AutocompleteField
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe("AutocompleteField", () => {
  it("renders the current value and calls onChange on free typing", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField
        label="Vehicle No."
        onChange={handleChange}
        suggestions={["MH01AB1234", "MH02CD5678"]}
      />,
    );

    const input = screen.getByLabelText("Vehicle No.");
    await user.type(input, "MH03");

    expect(handleChange).toHaveBeenLastCalledWith("MH03");
  });

  it("selecting a suggestion calls onChange with that suggestion", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField
        label="Vehicle No."
        onChange={handleChange}
        suggestions={["MH01AB1234"]}
      />,
    );

    await user.type(screen.getByLabelText("Vehicle No."), "MH");
    await user.click(await screen.findByText("MH01AB1234"));

    expect(handleChange).toHaveBeenCalledWith("MH01AB1234");
  });

  it("does not show suggestions on focus alone, before typing", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AutocompleteField
        label="Vehicle No."
        value=""
        onChange={handleChange}
        suggestions={["MH01AB1234"]}
      />,
    );

    await user.click(screen.getByLabelText("Vehicle No."));

    expect(screen.queryByText("MH01AB1234")).not.toBeInTheDocument();
  });

  it("pressing Enter selects the highlighted suggestion", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField
        label="Vehicle No."
        onChange={handleChange}
        suggestions={["MH01AB1234", "MH02CD5678"]}
      />,
    );

    const input = screen.getByLabelText("Vehicle No.");
    await user.type(input, "MH");
    await screen.findByText("MH01AB1234");
    await user.keyboard("{Enter}");

    expect(handleChange).toHaveBeenLastCalledWith("MH01AB1234");
  });

  it("ArrowDown moves the highlighted suggestion before Enter confirms it", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField
        label="Vehicle No."
        onChange={handleChange}
        suggestions={["MH01AB1234", "MH02CD5678"]}
      />,
    );

    const input = screen.getByLabelText("Vehicle No.");
    await user.type(input, "MH");
    await screen.findByText("MH02CD5678");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(handleChange).toHaveBeenLastCalledWith("MH02CD5678");
  });

  it("pressing Enter with no suggestions showing does not throw or change the value", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField label="Vehicle No." onChange={handleChange} suggestions={[]} />,
    );

    const input = screen.getByLabelText("Vehicle No.");
    await user.type(input, "MH03");
    handleChange.mockClear();
    await user.keyboard("{Enter}");

    expect(handleChange).not.toHaveBeenCalled();
  });

  it("uppercases input when uppercase is set", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ControlledAutocompleteField
        label="Driver Name"
        onChange={handleChange}
        suggestions={[]}
        uppercase
      />,
    );

    await user.type(screen.getByLabelText("Driver Name"), "raj");

    expect(handleChange).toHaveBeenLastCalledWith("RAJ");
  });
});

describe("AutocompleteField disabled state", () => {
  it("disables the input and does not open suggestions when disabled", () => {
    render(
      <AutocompleteField
        label="Vehicle No."
        value="MH01AB1234"
        onChange={vi.fn()}
        suggestions={["MH01AB1234", "MH02CD5678"]}
        disabled
      />,
    );

    expect(screen.getByLabelText("Vehicle No.")).toBeDisabled();
  });
});
