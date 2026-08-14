"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isLrNoTaken, isShipmentNoTaken } from "@/lib/supabase/queries/shipment-lookups";
import { checkMinimumIdentification } from "@/lib/entry-validation";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import {
  NOT_AUTHORIZED_ERROR,
  SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE,
  SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE,
  SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO,
  SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO,
  SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION,
  SAVE_SHIPMENT_ERROR_WRITE_FAILED,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";

const SHIPMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const POSTGRES_ERROR_CODE_ROW_LEVEL_SECURITY = "42501";

function isRowLevelSecurityError(errorCode: string | undefined): boolean {
  return errorCode === POSTGRES_ERROR_CODE_ROW_LEVEL_SECURITY;
}

export type ShipmentFormInput = {
  company_name: string;
  date_of_loading: string;
  vehicle_no: string;
  shipment_no: string;
  lr_no: string;
  driver_name: string;
  license_no: string;
  loaded_from: string;
  loaded_to: string;
  product: string;
  loading_party_name: string;
  vehicle_qnt: number | null;
  vehicle_qnt_unit: string;
  rtkm: number | null;
  rate: number | null;
  short_qty: number | null;
  shortage_rate: number | null;
  challan_status: string;
  toll_status: string;
  toll_amount: number | null;
  toll_payment_status: string;
  cash_toll: number | null;
  cash_toll_received: number | null;
  toll_amount_received_from_company: number | null;
  payment_status: string;
  payment_recd: number | null;
  payment_details: string;
  runsheet_payment_details: string;
  entered_by: string;
  license_pending: boolean;
};

export type ShipmentRow = ShipmentFormInput & {
  id: string;
  bill_amount: number;
  short_amount: number;
  toll_short: number;
};

export type SaveShipmentResult = { success: true; id: string } | { success: false; error: string };

type ShipmentActionLogEntry = {
  action: string;
  shipmentId?: string;
  error?: string;
  errorCode?: string;
};

function logShipmentAction({ action, shipmentId, error, errorCode }: ShipmentActionLogEntry): void {
  const log = error === undefined && errorCode === undefined ? console.log : console.error;
  log(
    JSON.stringify({
      ...(shipmentId !== undefined && { shipmentId }),
      action,
      ...(error !== undefined && { error }),
      ...(errorCode !== undefined && { errorCode }),
      timestamp: new Date().toISOString(),
    }),
  );
}

async function validateShipment(
  input: ShipmentFormInput,
  excludeId?: string,
): Promise<{ error: string } | null> {
  if (!checkMinimumIdentification(input.vehicle_no, input.shipment_no, input.lr_no)) {
    return { error: SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION };
  }

  if (await isShipmentNoTaken(input.shipment_no, excludeId)) {
    return { error: SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO };
  }

  if (await isLrNoTaken(input.lr_no, excludeId)) {
    return { error: SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO };
  }

  return null;
}

export async function createShipment(input: ShipmentFormInput): Promise<SaveShipmentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, SHIPMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const validationError = await validateShipment(input);
  if (validationError) {
    return { success: false, error: validationError.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .insert(input)
    .select("id")
    .single();

  if (error || !data) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE,
      error: error?.message,
      errorCode: error?.code,
    });
    return {
      success: false,
      error: isRowLevelSecurityError(error?.code) ? NOT_AUTHORIZED_ERROR : SAVE_SHIPMENT_ERROR_WRITE_FAILED,
    };
  }

  logShipmentAction({ action: SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE, shipmentId: data.id });

  return { success: true, id: data.id };
}

export async function updateShipment(
  id: string,
  input: ShipmentFormInput,
): Promise<SaveShipmentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, SHIPMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const validationError = await validateShipment(input, id);
  if (validationError) {
    return { success: false, error: validationError.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(SHIPMENTS_TABLE).update(input).eq("id", id);

  if (error) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE,
      shipmentId: id,
      error: error.message,
      errorCode: error.code,
    });
    return {
      success: false,
      error: isRowLevelSecurityError(error.code) ? NOT_AUTHORIZED_ERROR : SAVE_SHIPMENT_ERROR_WRITE_FAILED,
    };
  }

  logShipmentAction({ action: SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE, shipmentId: id });

  return { success: true, id };
}
