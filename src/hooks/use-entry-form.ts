"use client";

import { useEffect, useState } from "react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { computeBillAmount, computeShortAmount, computeTollShort } from "@/lib/bill-amount";
import { toShipmentFormInput } from "@/lib/entries/import-dedup";
import {
  NOT_APPLICABLE_LABEL,
  PAYMENT_STATUS_BASE_OPTIONS,
  PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION,
  VEHICLE_QNT_UNIT,
} from "@/lib/constants/entry-form";

const KL_TO_MT_FACTOR = 0.85;

type UseEntryFormOptions = {
  initialValues: ShipmentFormInput | null;
  fetchRtkm: (loadedFrom: string, loadedTo: string) => Promise<number | null>;
  defaults: ShipmentFormInput;
  open: boolean;
};

export function useEntryForm({
  initialValues,
  fetchRtkm,
  defaults,
  open,
}: UseEntryFormOptions) {
  const [values, setValues] = useState<ShipmentFormInput>(
    initialValues ? toShipmentFormInput(initialValues) : defaults,
  );
  const [paymentRecdTouched, setPaymentRecdTouched] = useState(initialValues !== null);
  const isNewEntry = initialValues === null;

  const [previousOpenState, setPreviousOpenState] = useState({ open, initialValues });
  if (previousOpenState.open !== open || previousOpenState.initialValues !== initialValues) {
    setPreviousOpenState({ open, initialValues });
    if (open) {
      setValues(initialValues ? toShipmentFormInput(initialValues) : defaults);
      setPaymentRecdTouched(initialValues !== null);
    }
  }

  const isTollApplicableNow = values.toll_status !== NOT_APPLICABLE_LABEL;

  const billAmountPreview = computeBillAmount(values.vehicle_qnt, values.rate, values.rtkm);
  const shortAmountPreview = computeShortAmount(values.short_qty, values.shortage_rate);
  const tollShortPreview = computeTollShort(values.cash_toll, values.cash_toll_received);
  const tollAmountTotalPreview = (values.toll_amount ?? 0) + (values.cash_toll_received ?? 0);

  const paymentStatusOptions = isTollApplicableNow
    ? [...PAYMENT_STATUS_BASE_OPTIONS, PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION]
    : [...PAYMENT_STATUS_BASE_OPTIONS];

  function withPaymentRecdAutoFill(next: ShipmentFormInput, touched: boolean): ShipmentFormInput {
    if (touched) return next;
    const suggestedPaymentRecd =
      computeBillAmount(next.vehicle_qnt, next.rate, next.rtkm) -
      computeShortAmount(next.short_qty, next.shortage_rate);
    return next.payment_recd === suggestedPaymentRecd ? next : { ...next, payment_recd: suggestedPaymentRecd };
  }

  function setField(key: keyof ShipmentFormInput, value: unknown) {
    const touched = key === "payment_recd" ? true : paymentRecdTouched;
    if (key === "payment_recd") setPaymentRecdTouched(true);

    setValues((previous) => {
      const next = { ...previous, [key]: value } as ShipmentFormInput;

      if (key === "toll_status" && value === NOT_APPLICABLE_LABEL) {
        next.challan_status = "";
        next.toll_amount = null;
        next.toll_payment_status = NOT_APPLICABLE_LABEL;
        next.cash_toll = null;
        next.cash_toll_received = null;
        next.toll_amount_received_from_company = null;
      }

      return withPaymentRecdAutoFill(next, touched);
    });
  }

  function setUnit(unit: "KL" | "MT") {
    setValues((previous) => {
      if (previous.vehicle_qnt_unit === unit) return previous;

      const currentQty = previous.vehicle_qnt ?? 0;
      const convertedQty =
        unit === VEHICLE_QNT_UNIT.MT
          ? Math.round(currentQty * KL_TO_MT_FACTOR * 100) / 100
          : Math.round((currentQty / KL_TO_MT_FACTOR) * 100) / 100;

      return withPaymentRecdAutoFill(
        { ...previous, vehicle_qnt_unit: unit, vehicle_qnt: convertedQty },
        paymentRecdTouched,
      );
    });
  }

  useEffect(() => {
    if (!isNewEntry) return;
    if (values.rtkm) return;
    if (!values.loaded_from.trim() || !values.loaded_to.trim()) return;

    let cancelled = false;

    fetchRtkm(values.loaded_from, values.loaded_to).then((rtkm) => {
      if (cancelled || rtkm === null) return;
      setValues((previous) =>
        previous.rtkm ? previous : withPaymentRecdAutoFill({ ...previous, rtkm }, paymentRecdTouched),
      );
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.loaded_from, values.loaded_to, isNewEntry]);

  return {
    values,
    setField,
    setUnit,
    isTollApplicableNow,
    billAmountPreview,
    shortAmountPreview,
    tollShortPreview,
    tollAmountTotalPreview,
    paymentStatusOptions,
  };
}
