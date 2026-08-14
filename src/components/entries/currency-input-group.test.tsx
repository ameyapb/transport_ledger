import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { CurrencyInputGroup, UnitInputGroup } from "./currency-input-group";

function ControlledCurrencyInputGroup({
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof CurrencyInputGroup>, "value"> & { onChange: (value: number | null) => void }) {
  const [value, setValue] = useState<number | null>(1450);
  return (
    <CurrencyInputGroup
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

function ControlledUnitInputGroup({
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof UnitInputGroup>, "value"> & { onChange: (value: number | null) => void }) {
  const [value, setValue] = useState<number | null>(184);
  return (
    <UnitInputGroup
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe("CurrencyInputGroup", () => {
  it("renders the rupee prefix and current value, and reports numeric changes", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<ControlledCurrencyInputGroup id="rate" onChange={handleChange} />);

    expect(screen.getByText("₹")).toBeInTheDocument();
    const input = screen.getByDisplayValue("1450");

    await user.clear(input);
    await user.type(input, "500");

    expect(handleChange).toHaveBeenLastCalledWith(500);
  });

  it("renders an optional trailing suffix", () => {
    render(<CurrencyInputGroup id="toll_amount" value={640} suffix="km" onChange={() => {}} />);
    expect(screen.getByText("km")).toBeInTheDocument();
  });

  it("disables the input when disabled is set", () => {
    render(<CurrencyInputGroup id="toll_amount" value={0} onChange={() => {}} disabled />);
    expect(screen.getByDisplayValue("0")).toBeDisabled();
  });

  it("renders a blank input with placeholder 0 when value is null", () => {
    render(<CurrencyInputGroup id="rate" value={null} onChange={vi.fn()} />);

    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("0");
  });

  it("calls onChange with null when the input is cleared", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CurrencyInputGroup id="rate" value={42} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    await user.clear(input);

    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe("UnitInputGroup", () => {
  it("renders the suffix and reports numeric changes", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<ControlledUnitInputGroup id="rtkm" suffix="km" onChange={handleChange} />);

    expect(screen.getByText("km")).toBeInTheDocument();
    const input = screen.getByDisplayValue("184");

    await user.clear(input);
    await user.type(input, "200");

    expect(handleChange).toHaveBeenLastCalledWith(200);
  });

  it("renders a blank input with placeholder 0 when value is null", () => {
    render(<UnitInputGroup id="vehicle_qnt" value={null} suffix="KL" onChange={vi.fn()} />);

    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("0");
  });
});
