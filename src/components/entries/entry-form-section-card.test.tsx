import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Truck } from "lucide-react";
import { EntryFormSectionCard } from "./entry-form-section-card";

describe("EntryFormSectionCard", () => {
  it("renders the title, field count, and children", () => {
    render(
      <EntryFormSectionCard icon={Truck} title="Shipment & Vehicle" fieldCount={8}>
        <div>Field content</div>
      </EntryFormSectionCard>,
    );

    expect(screen.getByText("Shipment & Vehicle")).toBeInTheDocument();
    expect(screen.getByText("8 fields")).toBeInTheDocument();
    expect(screen.getByText("Field content")).toBeInTheDocument();
  });

  it("omits the field count badge when fieldCount is not provided", () => {
    render(
      <EntryFormSectionCard icon={Truck} title="Billing">
        <div>Field content</div>
      </EntryFormSectionCard>,
    );

    expect(screen.queryByText(/fields$/)).not.toBeInTheDocument();
  });
});
