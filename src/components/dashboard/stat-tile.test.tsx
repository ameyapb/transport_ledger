import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Truck, AlertCircle } from "lucide-react";
import { StatTile } from "./stat-tile";

describe("StatTile", () => {
  it("renders the label and value", () => {
    render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(screen.getByText("Total Shipments")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders the given icon", () => {
    const { container } = render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(container.querySelector(".lucide-truck")).toBeInTheDocument();
  });

  it("applies warning tone styling when tone is 'warning'", () => {
    render(<StatTile icon={AlertCircle} label="Toll Pending" value="₹1,200" tone="warning" />);

    expect(screen.getByText("₹1,200")).toHaveClass("text-destructive");
  });

  it("defaults to default tone styling when tone is omitted", () => {
    render(<StatTile icon={Truck} label="Total Billed" value="₹5,000" />);

    expect(screen.getByText("₹5,000")).not.toHaveClass("text-destructive");
  });

  it("does not render any trend or delta text", () => {
    render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/vs last/i)).not.toBeInTheDocument();
  });
});
