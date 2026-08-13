"use client";

import { useEffect, useState } from "react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { isTollApplicable } from "@/lib/toll-eligibility";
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
  eligibleLocations: string[];
  eligibleTenders: string[];
  fetchRtkm: (loadedFrom: string, loadedTo: string) => Promise<number | null>;
  defaults: ShipmentFormInput;
  open: boolean;
};

export function useEntryForm({
  initialValues,
  eligibleLocations,
  eligibleTenders,
  fetchRtkm,
  defaults,
  open,
}: UseEntryFormOptions) {
  const [values, setValues] = useState<ShipmentFormInput>(
    initialValues ? toShipmentFormInput(initialValues) : defaults,
  );
  const [paymentRecdTouched, setPaymentRecdTouched] = useState(initialValues !== null);
  const isNewEntry = initialValues === null;

  useEffect(() => {
    if (!open) return;
    setValues(initialValues ? toShipmentFormInput(initialValues) : defaults);
    setPaymentRecdTouched(initialValues !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialValues]);

  const isTollApplicableNow = isTollApplicable(
    values.loaded_from,
    values.loading_party_name,
    eligibleLocations,
    eligibleTenders,
  );

  const billAmountPreview = computeBillAmount(values.vehicle_qnt, values.rate, values.rtkm);
  const shortAmountPreview = computeShortAmount(values.short_qty, values.shortage_rate);
  const tollShortPreview = computeTollShort(values.cash_toll, values.cash_toll_received);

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

      if (key === "loaded_from" || key === "loading_party_name") {
        const wasApplicable = isTollApplicable(
          previous.loaded_from,
          previous.loading_party_name,
          eligibleLocations,
          eligibleTenders,
        );
        const nowApplicable = isTollApplicable(
          next.loaded_from,
          next.loading_party_name,
          eligibleLocations,
          eligibleTenders,
        );

        if (wasApplicable && !nowApplicable) {
          next.challan_status = "";
          next.toll_status = NOT_APPLICABLE_LABEL;
          next.toll_amount = 0;
          next.toll_payment_status = NOT_APPLICABLE_LABEL;
          next.cash_toll = 0;
          next.cash_toll_received = 0;
        } else if (!wasApplicable && nowApplicable) {
          if (next.toll_status === NOT_APPLICABLE_LABEL) next.toll_status = "";
          if (next.toll_payment_status === NOT_APPLICABLE_LABEL) next.toll_payment_status = "";
        }
      }

      return withPaymentRecdAutoFill(next, touched);
    });
  }

  function setUnit(unit: "KL" | "MT") {
    setValues((previous) => {
      if (previous.vehicle_qnt_unit === unit) return previous;

      const convertedQty =
        unit === VEHICLE_QNT_UNIT.MT
          ? Math.round(previous.vehicle_qnt * KL_TO_MT_FACTOR * 100) / 100
          : Math.round((previous.vehicle_qnt / KL_TO_MT_FACTOR) * 100) / 100;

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
    paymentStatusOptions,
  };
}
