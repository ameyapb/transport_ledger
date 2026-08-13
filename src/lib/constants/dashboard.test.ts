import { describe, expect, it } from "vitest";
import { Truck, Receipt, CheckCircle2, AlertCircle, AlertTriangle, Landmark } from "lucide-react";
import { DASHBOARD_STAT_TILES } from "./dashboard";

describe("DASHBOARD_STAT_TILES", () => {
  it("lists exactly the 6 spec §3.1 tiles, in spec order", () => {
    expect(DASHBOARD_STAT_TILES.map((tile) => tile.key)).toEqual([
      "totalShipments",
      "totalBilled",
      "received",
      "balanceDue",
      "totalShortage",
      "tollPending",
    ]);
  });

  it("does not include a 'Payment Pending' 7th tile (POC dead-value bug, dropped per spec)", () => {
    const labels = DASHBOARD_STAT_TILES.map((tile) => tile.label.toLowerCase());

    expect(labels).not.toContain("payment pending");
    expect(DASHBOARD_STAT_TILES).toHaveLength(6);
  });

  it("marks Toll Pending with warning tone", () => {
    const tollPending = DASHBOARD_STAT_TILES.find((tile) => tile.key === "tollPending");

    expect(tollPending?.tone).toBe("warning");
  });

  it("assigns a lucide icon to every tile", () => {
    const expectedIcons = {
      totalShipments: Truck,
      totalBilled: Receipt,
      received: CheckCircle2,
      balanceDue: AlertCircle,
      totalShortage: AlertTriangle,
      tollPending: Landmark,
    };

    for (const tile of DASHBOARD_STAT_TILES) {
      expect(tile.icon).toBe(expectedIcons[tile.key]);
    }
  });
});
