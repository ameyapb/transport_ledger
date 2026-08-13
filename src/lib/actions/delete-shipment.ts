"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import {
  DELETE_SHIPMENT_ACTION_LOG_LABEL,
  DELETE_SHIPMENT_ERROR_NOT_FOUND,
  NOT_AUTHORIZED_ERROR,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";

type DeleteShipmentResult = { success: true } | { success: false; error: string };

export async function deleteShipment(id: string): Promise<DeleteShipmentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase
    .from(SHIPMENTS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("id", id);

  if (error) {
    return { success: false, error: DELETE_SHIPMENT_ERROR_NOT_FOUND };
  }

  console.log(
    JSON.stringify({
      shipmentId: id,
      actorId: profile.id,
      action: DELETE_SHIPMENT_ACTION_LOG_LABEL,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
