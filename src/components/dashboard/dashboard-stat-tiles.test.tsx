import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardStatTiles } from "./dashboard-stat-tiles";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";

const stats: DashboardStats = {
  totalShipments: 42,
  totalBilled: 500000,
  received: 300000,
  balanceDue: 190000,
  totalShortage: 10000,
  tollPending: 15000,
};

describe("DashboardStatTiles", () => {
  it("renders all 6 tile labels", () => {
    render(<DashboardStatTiles stats={stats} />);

    expect(screen.getByText("Total Shipments")).toBeInTheDocument();
    expect(screen.getByText("Total Billed")).toBeInTheDocument();
    expect(screen.getByText("Received")).toBeInTheDocument();
    expect(screen.getByText("Balance Due")).toBeInTheDocument();
    expect(screen.getByText("Total Shortage")).toBeInTheDocument();
    expect(screen.getByText("Toll Pending")).toBeInTheDocument();
  });

  it("renders totalShipments as a plain count, not currency", () => {
    render(<DashboardStatTiles stats={stats} />);

    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders money tiles via formatCurrency (INR, no decimals)", () => {
    render(<DashboardStatTiles stats={stats} />);

    expect(screen.getByText("₹5,00,000")).toBeInTheDocument();
    expect(screen.getByText("₹3,00,000")).toBeInTheDocument();
  });

  it("does not render any trend or delta text across all tiles", () => {
    render(<DashboardStatTiles stats={stats} />);

    expect(screen.queryByText(/vs last/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/% of/i)).not.toBeInTheDocument();
  });
});
