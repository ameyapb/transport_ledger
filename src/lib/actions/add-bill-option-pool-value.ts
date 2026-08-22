"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_BILL_OPTION_POOL_VALUE_ACTION_LOG_LABEL,
  ADD_BILL_OPTION_POOL_VALUE_ERROR_BLANK,
  ADD_BILL_OPTION_POOL_VALUE_ERROR_WRITE_FAILED,
} from "@/lib/constants/bill-option-pools";
import { BILL_OPTION_POOLS_TABLE, type BillOptionPoolType } from "@/lib/supabase/queries/bill-option-pools";

const ADD_BILL_OPTION_POOL_VALUE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddBillOptionPoolValueResult = { success: true; id: string } | { success: false; error: string };

export async function addBillOptionPoolValue(
  poolType: BillOptionPoolType,
  label: string,
  metadata?: Record<string, string>,
): Promise<AddBillOptionPoolValueResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, ADD_BILL_OPTION_POOL_VALUE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmedLabel = label.trim();
  if (trimmedLabel.length === 0) {
    return { success: false, error: ADD_BILL_OPTION_POOL_VALUE_ERROR_BLANK };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(BILL_OPTION_POOLS_TABLE)
    .insert({ pool_type: poolType, label: trimmedLabel, metadata: metadata ?? {} })
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_BILL_OPTION_POOL_VALUE_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_BILL_OPTION_POOL_VALUE_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_BILL_OPTION_POOL_VALUE_ACTION_LOG_LABEL,
      poolId: data.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, id: data.id };
}
