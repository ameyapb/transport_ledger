"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isConfigValueTaken } from "@/lib/supabase/queries/config-lists";
import type { ConfigListTable } from "@/lib/constants/shipment";

const SAVE_CUSTOM_CONFIG_VALUE_ERROR_BLANK = "Value cannot be blank.";
const SAVE_CUSTOM_CONFIG_VALUE_ERROR_DUPLICATE = "This value already exists.";
const SAVE_CUSTOM_CONFIG_VALUE_ERROR_WRITE_FAILED = "Could not save the new value. Please try again.";

type SaveCustomConfigValueOptions = {
  isCustom?: boolean;
};

export async function saveCustomConfigValue(
  table: ConfigListTable,
  value: string,
  options?: SaveCustomConfigValueOptions,
): Promise<{ success: true } | { success: false; error: string }> {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return { success: false, error: SAVE_CUSTOM_CONFIG_VALUE_ERROR_BLANK };
  }

  if (await isConfigValueTaken(table, trimmed)) {
    return { success: false, error: SAVE_CUSTOM_CONFIG_VALUE_ERROR_DUPLICATE };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = options?.isCustom
    ? await supabase.from(table).insert({ value: trimmed, is_custom: true })
    : await supabase.from(table).insert({ value: trimmed });

  if (error) {
    return { success: false, error: SAVE_CUSTOM_CONFIG_VALUE_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
