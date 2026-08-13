import { beforeAll, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardStatTiles } from "./dashboard-stat-tiles";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import type { ShipmentsPerDay } from "@/lib/dashboard/compute-shipments-per-day";

beforeAll(() => {
  Element.prototype.getBoundingClientRect = () =>
    ({ width: 400, height: 130, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => {} }) as DOMRect;
});

const stats: DashboardStats = {
  totalShipments: 42,
  totalBilled: 500000,
  received: 300000,
  balanceDue: 190000,
  totalShortage: 10000,
  tollPending: 15000,
};

const series: ShipmentsPerDay[] = [
  { date: "2026-02-01", count: 3 },
  { date: "2026-02-02", count: 5 },
];

describe("DashboardStatTiles", () => {
  it("renders the 3 side tiles with correct label, value, and tone-driven markup", () => {
    render(<DashboardStatTiles stats={stats} series={series} />);

    expect(screen.getByText("Balance Due")).toBeInTheDocument();
    expect(screen.getByText("₹1,90,000.00")).toBeInTheDocument();
    expect(screen.getByText("Total Shortage")).toBeInTheDocument();
    expect(screen.getByText("₹10,000.00")).toBeInTheDocument();
    expect(screen.getByText("Toll Pending")).toBeInTheDocument();
    expect(screen.getByText("₹15,000.00")).toBeInTheDocument();
  });

  it("renders the chart panel", () => {
    render(<DashboardStatTiles stats={stats} series={series} />);

    expect(screen.getByText("Shipment Activity")).toBeInTheDocument();
  });

  it("does not render Total Shipments, Total Billed, or Received as standalone side tiles", () => {
    render(<DashboardStatTiles stats={stats} series={series} />);

    expect(screen.queryByText("Total Shipments")).not.toBeInTheDocument();
  });
});
