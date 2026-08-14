import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ViewField } from "./entry-view-field";

describe("ViewField", () => {
  it("renders the label and value", () => {
    render(<ViewField label="Vehicle No." value="MH01AB1234" />);

    expect(screen.getByText("Vehicle No.")).toBeInTheDocument();
    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
  });

  it("applies muted styling for the muted variant", () => {
    render(<ViewField label="RTKM" value="Not set" variant="muted" />);

    expect(screen.getByText("Not set")).toHaveClass("text-muted-foreground", "italic");
  });

  it("applies destructive styling for the destructive variant", () => {
    render(<ViewField label="Vehicle No." value="MH99ZZ0000" variant="destructive" />);

    expect(screen.getByText("MH99ZZ0000")).toHaveClass("text-destructive");
  });

  it("applies monospace styling when mono is set", () => {
    render(<ViewField label="Shipment No." value="SHP-1" mono />);

    expect(screen.getByText("SHP-1")).toHaveClass("font-mono");
  });

  it("renders no input, select, or textarea elements", () => {
    const { container } = render(<ViewField label="Vehicle No." value="MH01AB1234" />);

    expect(container.querySelectorAll("input, select, textarea")).toHaveLength(0);
  });
});
