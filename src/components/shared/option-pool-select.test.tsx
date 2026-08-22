import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OptionPoolSelect } from "./option-pool-select";

const mockAddBillOptionPoolValue = vi.fn();
vi.mock("@/lib/actions/add-bill-option-pool-value", () => ({
  addBillOptionPoolValue: (...args: unknown[]) => mockAddBillOptionPoolValue(...args),
}));

const SITE_OPTIONS = [
  { id: "1", pool_type: "site" as const, label: "Koyali Terminal", metadata: { address: "KOYALI, GUJRAT", hsnSac: "" } },
];

describe("OptionPoolSelect", () => {
  beforeEach(() => {
    mockAddBillOptionPoolValue.mockReset();
  });

  it("calls onChange with the selected option's label and metadata", async () => {
    const onChange = vi.fn();
    render(
      <OptionPoolSelect
        poolType="site"
        options={SITE_OPTIONS}
        value={null}
        onChange={onChange}
        onOptionAdded={vi.fn()}
        extraFields={[{ key: "address", label: "ADDRESS", multiline: true }]}
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Koyali Terminal"));

    expect(onChange).toHaveBeenCalledWith({ label: "Koyali Terminal", metadata: { address: "KOYALI, GUJRAT", hsnSac: "" } });
  });

  it("use-once mode calls onChange directly without calling the server action, for a metadata-bearing pool (bug fix)", async () => {
    const onChange = vi.fn();
    const onOptionAdded = vi.fn();
    render(
      <OptionPoolSelect
        poolType="site"
        options={SITE_OPTIONS}
        value={null}
        onChange={onChange}
        onOptionAdded={onOptionAdded}
        extraFields={[{ key: "address", label: "ADDRESS", multiline: true }]}
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("+ Add new..."));

    await userEvent.type(screen.getByLabelText("New value"), "New Site");
    await userEvent.type(screen.getByLabelText("ADDRESS"), "42 NEW RD");
    await userEvent.click(screen.getByLabelText("Use Once Only"));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ label: "New Site", metadata: { address: "42 NEW RD" } });
    });
    expect(mockAddBillOptionPoolValue).not.toHaveBeenCalled();
    expect(onOptionAdded).not.toHaveBeenCalled();
  });

  it("save-for-future mode calls the server action and both callbacks on success", async () => {
    mockAddBillOptionPoolValue.mockResolvedValue({ success: true, id: "pool-9" });
    const onChange = vi.fn();
    const onOptionAdded = vi.fn();
    render(
      <OptionPoolSelect
        poolType="vendor_code"
        options={[]}
        value={null}
        onChange={onChange}
        onOptionAdded={onOptionAdded}
      />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("+ Add new..."));
    await userEvent.type(screen.getByLabelText("New value"), "99999999");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(mockAddBillOptionPoolValue).toHaveBeenCalledWith("vendor_code", "99999999", {});
    });
    expect(onOptionAdded).toHaveBeenCalledWith({ id: "pool-9", pool_type: "vendor_code", label: "99999999", metadata: {} });
    expect(onChange).toHaveBeenCalledWith({ label: "99999999", metadata: {} });
  });

  it("shows an inline error and does not call onChange when the save action fails", async () => {
    mockAddBillOptionPoolValue.mockResolvedValue({ success: false, error: "Could not save the new value. Please try again." });
    const onChange = vi.fn();
    render(
      <OptionPoolSelect poolType="vendor_code" options={[]} value={null} onChange={onChange} onOptionAdded={vi.fn()} />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("+ Add new..."));
    await userEvent.type(screen.getByLabelText("New value"), "12345678");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Could not save the new value. Please try again.")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("defaults the add-new mode to Save for Future Bills", async () => {
    render(
      <OptionPoolSelect poolType="vendor_code" options={[]} value={null} onChange={vi.fn()} onOptionAdded={vi.fn()} />,
    );

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("+ Add new..."));

    expect(screen.getByLabelText("Save for Future Bills")).toBeChecked();
  });

  it("displays a use-once value in the closed trigger even though it was never added to options", () => {
    render(
      <OptionPoolSelect
        poolType="vendor_code"
        options={[]}
        value={{ label: "99999999", metadata: {} }}
        onChange={vi.fn()}
        onOptionAdded={vi.fn()}
      />,
    );

    expect(screen.getByRole("combobox")).toHaveTextContent("99999999");
  });
});
