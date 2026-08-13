import { describe, expect, it } from "vitest";
import { getSectionCompletionState } from "./entry-form-sections";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

describe("getSectionCompletionState", () => {
  const baseValues = buildDefaultEntryFormValues("2026-08-10", null);

  it("marks shipment-vehicle complete when minimum identification passes", () => {
    const state = getSectionCompletionState({ ...baseValues, vehicle_no: "MH01AB1234" }, false);
    expect(state["shipment-vehicle"]).toBe(true);
  });

  it("marks shipment-vehicle incomplete when vehicle/shipment/lr are all blank", () => {
    const state = getSectionCompletionState(baseValues, false);
    expect(state["shipment-vehicle"]).toBe(false);
  });

  it("marks route-product complete only when loaded_from, loaded_to, and product are all filled", () => {
    const complete = getSectionCompletionState(
      { ...baseValues, loaded_from: "A", loaded_to: "B", product: "MS" },
      false,
    );
    const incomplete = getSectionCompletionState({ ...baseValues, loaded_from: "A", loaded_to: "B" }, false);

    expect(complete["route-product"]).toBe(true);
    expect(incomplete["route-product"]).toBe(false);
  });

  it("marks billing complete when rate is greater than zero", () => {
    expect(getSectionCompletionState({ ...baseValues, rate: 1450 }, false).billing).toBe(true);
    expect(getSectionCompletionState({ ...baseValues, rate: 0 }, false).billing).toBe(false);
  });

  it("marks toll complete when not applicable, regardless of challan_status", () => {
    const state = getSectionCompletionState(baseValues, false);
    expect(state.toll).toBe(true);
  });

  it("marks toll complete only once challan_status is filled when toll is applicable", () => {
    const incomplete = getSectionCompletionState(baseValues, true);
    const complete = getSectionCompletionState({ ...baseValues, challan_status: "Pending" }, true);

    expect(incomplete.toll).toBe(false);
    expect(complete.toll).toBe(true);
  });

  it("marks toll complete once challan_status is filled when manually set to Claimed or Not Claimed", () => {
    const claimed = getSectionCompletionState(
      { ...baseValues, toll_status: "Claimed", challan_status: "Pending" },
      true,
    );
    const notClaimed = getSectionCompletionState(
      { ...baseValues, toll_status: "Not Claimed", challan_status: "Pending" },
      true,
    );

    expect(claimed.toll).toBe(true);
    expect(notClaimed.toll).toBe(true);
  });

  it("marks payment complete when payment_status is set", () => {
    const incomplete = getSectionCompletionState(baseValues, false);
    const complete = getSectionCompletionState({ ...baseValues, payment_status: "Payment Pending" }, false);

    expect(incomplete.payment).toBe(false);
    expect(complete.payment).toBe(true);
  });
});
