import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useEntryForm } from "./use-entry-form";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { NOT_APPLICABLE_LABEL, PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION } from "@/lib/constants/entry-form";

const ELIGIBLE_LOCATIONS = ["IOCL TROMBAY"];
const ELIGIBLE_TENDERS = ["BPCL SP2 SGC"];

function setup(fetchRtkm = vi.fn().mockResolvedValue(null)) {
  return renderHook(() =>
    useEntryForm({
      initialValues: null,
      eligibleLocations: ELIGIBLE_LOCATIONS,
      eligibleTenders: ELIGIBLE_TENDERS,
      fetchRtkm,
      defaults: buildDefaultEntryFormValues("2026-08-10", null),
      open: true,
    }),
  );
}

describe("useEntryForm - toll reactivity", () => {
  it("flips toll-applicable when loadedFrom matches an eligible location", () => {
    const { result } = setup();

    act(() => result.current.setField("loaded_from", "IOCL Trombay"));

    expect(result.current.isTollApplicableNow).toBe(true);
  });

  it("resets toll fields to Not Applicable/0 when flipping from applicable to not", () => {
    const { result } = setup();

    act(() => result.current.setField("loaded_from", "IOCL Trombay"));
    act(() => result.current.setField("toll_amount", 500));
    act(() => result.current.setField("loaded_from", "Some Other Depot"));

    expect(result.current.isTollApplicableNow).toBe(false);
    expect(result.current.values.toll_amount).toBe(0);
    expect(result.current.values.toll_status).toBe(NOT_APPLICABLE_LABEL);
  });

  it("resets cash_toll and cash_toll_received to 0 when flipping from applicable to not", () => {
    const { result } = setup();

    act(() => result.current.setField("loaded_from", "IOCL Trombay"));
    act(() => result.current.setField("cash_toll", 500));
    act(() => result.current.setField("cash_toll_received", 300));
    act(() => result.current.setField("loaded_from", "Some Other Depot"));

    expect(result.current.values.cash_toll).toBe(0);
    expect(result.current.values.cash_toll_received).toBe(0);
    expect(result.current.tollShortPreview).toBe(0);
  });

  it("clears a leftover Not Applicable status when flipping back to applicable", () => {
    const { result } = setup();

    act(() => result.current.setField("loaded_from", "Some Other Depot"));
    act(() => result.current.setField("loaded_from", ""));
    act(() => result.current.setField("loaded_from", "IOCL Trombay"));

    expect(result.current.values.toll_status).not.toBe(NOT_APPLICABLE_LABEL);
  });

  it("includes the Toll Reimbursement Pending option only when toll-applicable", () => {
    const { result } = setup();

    expect(result.current.paymentStatusOptions).not.toContain(
      PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION,
    );

    act(() => result.current.setField("loaded_from", "IOCL Trombay"));

    expect(result.current.paymentStatusOptions).toContain(
      PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION,
    );
  });
});

describe("useEntryForm - unit toggle", () => {
  it("converts the quantity value when switching KL to MT and recomputes bill amount", () => {
    const { result } = setup();

    act(() => result.current.setField("vehicle_qnt", 24));
    act(() => result.current.setField("rate", 10));
    const klBillAmount = result.current.billAmountPreview;

    act(() => result.current.setUnit("MT"));

    expect(result.current.values.vehicle_qnt_unit).toBe("MT");
    expect(result.current.values.vehicle_qnt).not.toBe(24);
    expect(result.current.billAmountPreview).not.toBe(klBillAmount);
  });
});

describe("useEntryForm - RTKM autofill", () => {
  it("autofills rtkm from route history on new entries when the field is empty", async () => {
    const fetchRtkm = vi.fn().mockResolvedValue(77);
    const { result } = setup(fetchRtkm);

    act(() => result.current.setField("loaded_from", "A"));
    act(() => result.current.setField("loaded_to", "B"));

    await waitFor(() => expect(result.current.values.rtkm).toBe(77));
    expect(fetchRtkm).toHaveBeenCalledWith("A", "B");
  });

  it("does not autofill when rtkm is already non-zero", async () => {
    const fetchRtkm = vi.fn().mockResolvedValue(77);
    const { result } = setup(fetchRtkm);

    act(() => result.current.setField("rtkm", 5));
    act(() => result.current.setField("loaded_from", "A"));
    act(() => result.current.setField("loaded_to", "B"));

    await waitFor(() => expect(fetchRtkm).not.toHaveBeenCalled());
    expect(result.current.values.rtkm).toBe(5);
  });
});

describe("useEntryForm - reopen with new initialValues", () => {
  it("loads the newly selected entry's values instead of keeping the previously edited entry's values", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", null);
    const firstEntry = { ...defaults, shipment_no: "SHP-1", vehicle_no: "MH01AB1111" };
    const secondEntry = { ...defaults, shipment_no: "SHP-2", vehicle_no: "MH02CD2222" };

    const { result, rerender } = renderHook(
      ({ initialValues, open }) =>
        useEntryForm({
          initialValues,
          eligibleLocations: ELIGIBLE_LOCATIONS,
          eligibleTenders: ELIGIBLE_TENDERS,
          fetchRtkm: vi.fn().mockResolvedValue(null),
          defaults,
          open,
        }),
      { initialProps: { initialValues: firstEntry, open: true } },
    );

    expect(result.current.values.shipment_no).toBe("SHP-1");

    rerender({ initialValues: secondEntry, open: true });

    expect(result.current.values.shipment_no).toBe("SHP-2");
    expect(result.current.values.vehicle_no).toBe("MH02CD2222");
  });

  it("resets to defaults when reopened for a new entry after editing an existing one", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", null);
    const existingEntry = { ...defaults, shipment_no: "SHP-1", vehicle_no: "MH01AB1111" };

    const { result, rerender } = renderHook(
      ({ initialValues, open }) =>
        useEntryForm({
          initialValues,
          eligibleLocations: ELIGIBLE_LOCATIONS,
          eligibleTenders: ELIGIBLE_TENDERS,
          fetchRtkm: vi.fn().mockResolvedValue(null),
          defaults,
          open,
        }),
      { initialProps: { initialValues: existingEntry as typeof defaults | null, open: true } },
    );

    expect(result.current.values.shipment_no).toBe("SHP-1");

    rerender({ initialValues: null, open: true });

    expect(result.current.values.shipment_no).toBe(defaults.shipment_no);
  });
});

describe("useEntryForm - computed amounts", () => {
  it("recomputes billAmountPreview and shortAmountPreview live", () => {
    const { result } = setup();

    act(() => {
      result.current.setField("vehicle_qnt", 10);
      result.current.setField("rate", 5);
      result.current.setField("rtkm", 2);
      result.current.setField("short_qty", 3);
      result.current.setField("shortage_rate", 4);
    });

    expect(result.current.billAmountPreview).toBe(100);
    expect(result.current.shortAmountPreview).toBe(12);
  });

  it("recomputes tollShortPreview when cash_toll or cash_toll_received changes", () => {
    const { result } = setup();

    act(() => result.current.setField("cash_toll", 100));
    expect(result.current.tollShortPreview).toBe(100);

    act(() => result.current.setField("cash_toll_received", 60));
    expect(result.current.tollShortPreview).toBe(40);
  });
});
