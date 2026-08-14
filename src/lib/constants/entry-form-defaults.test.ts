import { describe, expect, it } from "vitest";
import { buildDefaultEntryFormValues } from "./entry-form-defaults";

describe("buildDefaultEntryFormValues", () => {
  it("defaults nullable money/quantity fields to null, not 0", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", null);

    expect(defaults.vehicle_qnt).toBeNull();
    expect(defaults.rtkm).toBeNull();
    expect(defaults.rate).toBeNull();
    expect(defaults.short_qty).toBeNull();
    expect(defaults.shortage_rate).toBeNull();
    expect(defaults.toll_amount).toBeNull();
    expect(defaults.cash_toll).toBeNull();
    expect(defaults.cash_toll_received).toBeNull();
    expect(defaults.payment_recd).toBeNull();
  });

  it("still sets non-nullable string/date/boolean defaults as before", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", "Office");

    expect(defaults.date_of_loading).toBe("2026-08-10");
    expect(defaults.entered_by).toBe("Office");
    expect(defaults.license_pending).toBe(false);
  });
});
