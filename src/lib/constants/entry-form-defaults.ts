import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { NOT_APPLICABLE_LABEL, VEHICLE_QNT_UNIT } from "./entry-form";

export function buildDefaultEntryFormValues(
  todayIso: string,
  lastEnteredBy: string | null,
): ShipmentFormInput {
  return {
    company_name: "",
    date_of_loading: todayIso,
    vehicle_no: "",
    shipment_no: "",
    lr_no: "",
    driver_name: "",
    license_no: "",
    loaded_from: "",
    loaded_to: "",
    product: "",
    loading_party_name: "",
    vehicle_qnt: 0,
    vehicle_qnt_unit: VEHICLE_QNT_UNIT.KL,
    rtkm: 0,
    rate: 0,
    short_qty: 0,
    shortage_rate: 0,
    challan_status: "",
    toll_status: NOT_APPLICABLE_LABEL,
    toll_amount: 0,
    toll_payment_status: "",
    cash_toll: 0,
    cash_toll_received: 0,
    payment_status: "",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: lastEnteredBy ?? "",
    license_pending: false,
  };
}
