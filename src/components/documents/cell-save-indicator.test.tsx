import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CellSaveIndicator } from "./cell-save-indicator";

describe("CellSaveIndicator", () => {
  it("renders nothing for idle status", () => {
    const { container } = render(<CellSaveIndicator status="idle" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for error status (the input border already signals error)", () => {
    const { container } = render(<CellSaveIndicator status="error" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a Saving label for saving status", () => {
    render(<CellSaveIndicator status="saving" />);
    expect(screen.getByText("Saving")).toBeInTheDocument();
  });

  it("renders a Saved label for saved status", () => {
    render(<CellSaveIndicator status="saved" />);
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });
});
