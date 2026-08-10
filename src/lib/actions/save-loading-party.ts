"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LOADING_PARTY_NAMES_TABLE } from "@/lib/constants/shipment";

const SAVE_LOADING_PARTY_ERROR_BLANK = "Party name cannot be blank.";
const SAVE_LOADING_PARTY_ERROR_WRITE_FAILED = "Could not save the new party. Please try again.";

export async function saveCustomLoadingParty(
  value: string,
): Promise<{ success: true } | { success: false; error: string }> {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return { success: false, error: SAVE_LOADING_PARTY_ERROR_BLANK };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from(LOADING_PARTY_NAMES_TABLE)
    .insert({ value: trimmed, is_custom: true });

  if (error) {
    return { success: false, error: SAVE_LOADING_PARTY_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
