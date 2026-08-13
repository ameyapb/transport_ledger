import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatTile } from "./stat-tile";

describe("StatTile", () => {
  it("renders the label and value", () => {
    render(<StatTile label="Total Shipments" value="42" />);

    expect(screen.getByText("Total Shipments")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("applies warning tone styling when tone is 'warning'", () => {
    render(<StatTile label="Toll Pending" value="₹1,200" tone="warning" />);

    expect(screen.getByText("₹1,200")).toHaveClass("text-destructive");
  });

  it("defaults to default tone styling when tone is omitted", () => {
    render(<StatTile label="Total Billed" value="₹5,000" />);

    expect(screen.getByText("₹5,000")).not.toHaveClass("text-destructive");
  });
});
