import { describe, expect, it } from "vitest";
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
});
