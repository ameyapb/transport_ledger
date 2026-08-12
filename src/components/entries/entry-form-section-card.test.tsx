import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Truck } from "lucide-react";
import { EntryFormSectionCard } from "./entry-form-section-card";

describe("EntryFormSectionCard", () => {
  it("renders the title and children", () => {
    render(
      <EntryFormSectionCard icon={Truck} title="Shipment & Vehicle">
        <div>Field content</div>
      </EntryFormSectionCard>,
    );

    expect(screen.getByText("Shipment & Vehicle")).toBeInTheDocument();
    expect(screen.getByText("Field content")).toBeInTheDocument();
  });
});
