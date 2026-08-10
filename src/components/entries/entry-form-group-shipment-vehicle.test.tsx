import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryFormGroupShipmentVehicle } from "./entry-form-group-shipment-vehicle";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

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
      />,
    );

    expect(screen.getByText(/already in use/i)).toBeInTheDocument();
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
      />,
    );

    await user.click(screen.getByLabelText("Company Name"));
    await user.click(await screen.findByText("SGC"));

    expect(handleChange).toHaveBeenCalledWith("company_name", "SGC");
  });
});
