import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { checkMinimumIdentification } from "@/lib/entry-validation";

export const ENTRY_FORM_SECTIONS = [
  "shipment-vehicle",
  "route-product",
  "billing",
  "toll",
  "payment",
] as const;

export type EntryFormSection = (typeof ENTRY_FORM_SECTIONS)[number];

export function getSectionCompletionState(
  values: ShipmentFormInput,
  isTollApplicable: boolean,
): Record<EntryFormSection, boolean> {
  return {
    "shipment-vehicle": checkMinimumIdentification(values.vehicle_no, values.shipment_no, values.lr_no),
    "route-product": [values.loaded_from, values.loaded_to, values.product].every(
      (value) => value.trim().length > 0,
    ),
    billing: (values.rate ?? 0) > 0,
    toll: !isTollApplicable || values.challan_status.trim().length > 0,
    payment: values.payment_status.trim().length > 0,
  };
}
