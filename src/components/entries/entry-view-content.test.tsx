import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntryViewContent } from "./entry-view-content";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

const baseValues = {
  ...buildDefaultEntryFormValues("2026-08-10", null),
  vehicle_no: "MH01AB1234",
  shipment_no: "SHP-1",
  lr_no: "LR-1",
  driver_name: "JOHN DOE",
  entered_by: "",
  license_no: "",
  rtkm: 0,
};

describe("EntryViewContent", () => {
  it("renders no input, select, or textarea elements", () => {
    const { container } = render(
      <EntryViewContent
        values={baseValues}
        isTollApplicable={false}
        billAmountPreview={0}
        shortAmountPreview={0}
        tollShortPreview={0}
        isNewVehicleNow={false}
        isNewDriverNow={false}
        isDuplicateShipmentNoNow={false}
        isDuplicateLrNoNow={false}
      />,
    );

    expect(container.querySelectorAll("input, select, textarea")).toHaveLength(0);
  });

  it("renders Not set for an empty entered_by field", () => {
    render(
      <EntryViewContent
        values={baseValues}
        isTollApplicable={false}
        billAmountPreview={0}
        shortAmountPreview={0}
        tollShortPreview={0}
        isNewVehicleNow={false}
        isNewDriverNow={false}
        isDuplicateShipmentNoNow={false}
        isDuplicateLrNoNow={false}
      />,
    );

    expect(screen.getAllByText("Not set").length).toBeGreaterThan(0);
  });

  it("flags the vehicle number in destructive styling when it is a new vehicle", () => {
    render(
      <EntryViewContent
        values={baseValues}
        isTollApplicable={false}
        billAmountPreview={0}
        shortAmountPreview={0}
        tollShortPreview={0}
        isNewVehicleNow
        isNewDriverNow={false}
        isDuplicateShipmentNoNow={false}
        isDuplicateLrNoNow={false}
      />,
    );

    expect(screen.getByText("MH01AB1234")).toHaveClass("text-destructive");
  });

  it("renders the formatted Bill Amount computed value", () => {
    render(
      <EntryViewContent
        values={baseValues}
        isTollApplicable={false}
        billAmountPreview={17400}
        shortAmountPreview={0}
        tollShortPreview={0}
        isNewVehicleNow={false}
        isNewDriverNow={false}
        isDuplicateShipmentNoNow={false}
        isDuplicateLrNoNow={false}
      />,
    );

    expect(screen.getByText("₹17,400.00")).toBeInTheDocument();
  });

  it("renders all five section titles plus the sidebar sections", () => {
    render(
      <EntryViewContent
        values={baseValues}
        isTollApplicable={false}
        billAmountPreview={0}
        shortAmountPreview={0}
        tollShortPreview={0}
        isNewVehicleNow={false}
        isNewDriverNow={false}
        isDuplicateShipmentNoNow={false}
        isDuplicateLrNoNow={false}
      />,
    );

    expect(screen.getByText("Shipment & Vehicle")).toBeInTheDocument();
    expect(screen.getByText("Route & Product")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Toll")).toBeInTheDocument();
    expect(screen.getByText("Payment")).toBeInTheDocument();
    expect(screen.getByText("Trip summary")).toBeInTheDocument();
    expect(screen.getByText("Checks")).toBeInTheDocument();
  });
});
