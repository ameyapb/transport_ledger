import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryFormGroupShipmentVehicle } from "./entry-form-group-shipment-vehicle";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { CHALLAN_STATUS_OPTIONS } from "@/lib/constants/entry-form";

const baseValues = buildDefaultEntryFormValues("2026-08-10", null);
const baseSuggestions = {
  enteredBy: [],
  vehicleNo: [],
  lrNo: [],
  driverName: [],
};

describe("EntryFormGroupShipmentVehicle", () => {
  it("shows a duplicate-shipment-no warning when isDuplicateShipmentNo is true", () => {
    render(
      <EntryFormGroupShipmentVehicle
        values={{ ...baseValues, shipment_no: "SHP-001" }}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo
        isDuplicateLrNo={false}
      />,
    );

    expect(screen.getByText(/already in use/i)).toBeInTheDocument();
  });

  it("shows a duplicate-LR-no warning when isDuplicateLrNo is true", () => {
    render(
      <EntryFormGroupShipmentVehicle
        values={{ ...baseValues, lr_no: "LR-001" }}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo={false}
        isDuplicateLrNo
      />,
    );

    expect(screen.getByText(/this lr no\. is already in use/i)).toBeInTheDocument();
  });

  it("shows the license-pending badge when license_pending is true", () => {
    render(
      <EntryFormGroupShipmentVehicle
        values={{ ...baseValues, license_pending: true }}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo={false}
        isDuplicateLrNo={false}
      />,
    );

    expect(screen.getByText(/pending/i)).toBeInTheDocument();
  });

  it("calls onFieldChange when Company Name is changed", async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <EntryFormGroupShipmentVehicle
        values={baseValues}
        onFieldChange={handleChange}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo={false}
        isDuplicateLrNo={false}
      />,
    );

    await user.click(screen.getByLabelText("Company Name"));
    await user.click(await screen.findByText("SGC"));

    expect(handleChange).toHaveBeenCalledWith("company_name", "SGC");
  });

  it("shows a grouped caption explaining the Vehicle No. / Shipment No. / LR No. identification rule", () => {
    render(
      <EntryFormGroupShipmentVehicle
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo={false}
        isDuplicateLrNo={false}
      />,
    );

    expect(screen.getByText(/fill in at least one to identify this trip/i)).toBeInTheDocument();
  });

  it("renders Challan Status as an always-enabled dropdown", async () => {
    const user = userEvent.setup();
    const onFieldChange = vi.fn();

    render(
      <EntryFormGroupShipmentVehicle
        values={baseValues}
        onFieldChange={onFieldChange}
        suggestions={baseSuggestions}
        isNewVehicle={false}
        isNewDriver={false}
        isDuplicateShipmentNo={false}
        isDuplicateLrNo={false}
      />,
    );

    const trigger = screen.getByRole("combobox", { name: /challan status/i });
    expect(trigger).not.toBeDisabled();

    await user.click(trigger);
    for (const option of CHALLAN_STATUS_OPTIONS) {
      expect(screen.getByRole("option", { name: option })).toBeInTheDocument();
    }
  });
});
