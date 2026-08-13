import { beforeAll, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardShipmentActivityChart } from "./dashboard-shipment-activity-chart";
import type { ShipmentsPerDay } from "@/lib/dashboard/compute-shipments-per-day";

const series: ShipmentsPerDay[] = [
  { date: "2026-02-01", count: 2 },
  { date: "2026-02-03", count: 5 },
];

beforeAll(() => {
  Element.prototype.getBoundingClientRect = () =>
    ({ width: 400, height: 130, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => {} }) as DOMRect;
});

describe("DashboardShipmentActivityChart", () => {
  it("renders the Shipment Activity heading", () => {
    render(
      <DashboardShipmentActivityChart series={series} totalShipments={7} totalBilled={100000} received={60000} />,
    );

    expect(screen.getByText("Shipment Activity")).toBeInTheDocument();
  });

  it("renders the Last N shipments subline using totalShipments", () => {
    render(
      <DashboardShipmentActivityChart series={series} totalShipments={7} totalBilled={100000} received={60000} />,
    );

    expect(screen.getByText("Last 7 shipments")).toBeInTheDocument();
  });

  it("renders Total Billed and Received info boxes with formatCurrency-formatted values", () => {
    render(
      <DashboardShipmentActivityChart series={series} totalShipments={7} totalBilled={100000} received={60000} />,
    );

    expect(screen.getByText("Total Billed")).toBeInTheDocument();
    expect(screen.getByText("₹1,00,000.00")).toBeInTheDocument();
    expect(screen.getByText("Received")).toBeInTheDocument();
    expect(screen.getByText("₹60,000.00")).toBeInTheDocument();
  });

  it("renders the received-percent-of-billed caption", () => {
    render(
      <DashboardShipmentActivityChart series={series} totalShipments={7} totalBilled={100000} received={60000} />,
    );

    expect(screen.getByText("60% of billed")).toBeInTheDocument();
  });

  it("renders 0% (not NaN% or a crash) when totalBilled is 0", () => {
    render(<DashboardShipmentActivityChart series={[]} totalShipments={0} totalBilled={0} received={0} />);

    expect(screen.getByText("0% of billed")).toBeInTheDocument();
  });

  it("renders one bar per series entry", () => {
    const { container } = render(
      <DashboardShipmentActivityChart series={series} totalShipments={7} totalBilled={100000} received={60000} />,
    );

    expect(container.querySelectorAll(".recharts-bar-rectangle").length).toBe(series.length);
  });
});
