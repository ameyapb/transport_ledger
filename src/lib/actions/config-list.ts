"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  CONFIG_LIST_ADD_ACTION_LOG_LABEL,
  CONFIG_LIST_DELETE_ACTION_LOG_LABEL,
  CONFIG_LIST_ERROR_ADD_FAILED,
  CONFIG_LIST_ERROR_BLANK_VALUE,
  CONFIG_LIST_ERROR_DELETE_FAILED,
  CONFIG_LIST_ERROR_INVALID_PIN,
  type ConfigListTable,
} from "@/lib/constants/shipment";

type ConfigListActionResult = { success: true } | { success: false; error: string };

export async function addConfigValue(
  table: ConfigListTable,
  value: string,
  pin: string,
): Promise<ConfigListActionResult> {
  if (pin !== process.env.DELETE_PIN) {
    return { success: false, error: CONFIG_LIST_ERROR_INVALID_PIN };
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { success: false, error: CONFIG_LIST_ERROR_BLANK_VALUE };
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
      action: CONFIG_LIST_ADD_ACTION_LOG_LABEL,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}

export async function deleteConfigValue(
  table: ConfigListTable,
  id: string,
  pin: string,
): Promise<ConfigListActionResult> {
  if (pin !== process.env.DELETE_PIN) {
    return { success: false, error: CONFIG_LIST_ERROR_INVALID_PIN };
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
      action: CONFIG_LIST_DELETE_ACTION_LOG_LABEL,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
