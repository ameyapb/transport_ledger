"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR, SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE } from "@/lib/constants/documents";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  TRASH_ERROR_UNKNOWN_SOURCE,
  PURGE_TRASH_ITEM_ERROR_WRITE_FAILED,
  PURGE_TRASH_ITEM_ACTION_LOG_LABEL,
  type TrashSource,
} from "@/lib/constants/trash";

export type PurgeTrashItemResult = { success: true } | { success: false; error: string };

const SOURCE_TABLE: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: SHIPMENTS_TABLE,
  [TRASH_SOURCE_STATEMENT]: STATEMENT_OF_BILLS_TABLE,
  [TRASH_SOURCE_DOC]: DOC_ROWS_TABLE,
};

export async function purgeTrashItem({
  id,
  source,
}: {
  id: string;
  source: TrashSource;
}): Promise<PurgeTrashItemResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const table = SOURCE_TABLE[source];
  if (!table) {
    return { success: false, error: TRASH_ERROR_UNKNOWN_SOURCE };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(table).delete().eq("id", id);

  if (error) {
    return { success: false, error: PURGE_TRASH_ITEM_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: PURGE_TRASH_ITEM_ACTION_LOG_LABEL,
      itemId: id,
      source,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}

export async function purgeTrashItems(items: { id: string; source: TrashSource }[]): Promise<PurgeTrashItemResult> {
  for (const item of items) {
    const result = await purgeTrashItem(item);
    if (!result.success) return result;
  }
  return { success: true };
}
