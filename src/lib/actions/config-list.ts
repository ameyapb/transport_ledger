"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { isConfigValueTaken } from "@/lib/supabase/queries/config-lists";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import {
  CONFIG_LIST_ADD_ACTION_LOG_LABEL,
  CONFIG_LIST_DELETE_ACTION_LOG_LABEL,
  CONFIG_LIST_ERROR_ADD_FAILED,
  CONFIG_LIST_ERROR_BLANK_VALUE,
  CONFIG_LIST_ERROR_DELETE_FAILED,
  CONFIG_LIST_ERROR_DUPLICATE_VALUE,
  NOT_AUTHORIZED_ERROR,
  type ConfigListTable,
} from "@/lib/constants/shipment";

type ConfigListActionResult = { success: true } | { success: false; error: string };

export async function addConfigValue(
  table: ConfigListTable,
  value: string,
): Promise<ConfigListActionResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { success: false, error: CONFIG_LIST_ERROR_BLANK_VALUE };
  }

  if (await isConfigValueTaken(table, trimmed)) {
    return { success: false, error: CONFIG_LIST_ERROR_DUPLICATE_VALUE };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(table).insert({ value: trimmed });

  if (error) {
    return { success: false, error: CONFIG_LIST_ERROR_ADD_FAILED };
  }

  console.log(
    JSON.stringify({
      table,
      value: trimmed,
      actorId: profile.id,
      action: CONFIG_LIST_ADD_ACTION_LOG_LABEL,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}

export async function deleteConfigValue(
  table: ConfigListTable,
  id: string,
): Promise<ConfigListActionResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(table).update({ deleted_at: deletedAt }).eq("id", id);

  if (error) {
    return { success: false, error: CONFIG_LIST_ERROR_DELETE_FAILED };
  }

  console.log(
    JSON.stringify({
      table,
      id,
      actorId: profile.id,
      action: CONFIG_LIST_DELETE_ACTION_LOG_LABEL,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
