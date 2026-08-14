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
    vehicle_qnt: null,
    vehicle_qnt_unit: VEHICLE_QNT_UNIT.KL,
    rtkm: null,
    rate: null,
    short_qty: null,
    shortage_rate: null,
    challan_status: "",
    toll_status: NOT_APPLICABLE_LABEL,
    toll_amount: null,
    toll_payment_status: "",
    cash_toll: null,
    cash_toll_received: null,
    toll_amount_received_from_company: null,
    payment_status: "",
    payment_recd: null,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: lastEnteredBy ?? "",
    license_pending: false,
  };
}
