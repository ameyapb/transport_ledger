"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR, SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE } from "@/lib/constants/documents";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  TRASH_ERROR_UNKNOWN_SOURCE,
  RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED,
  RESTORE_TRASH_ITEM_ACTION_LOG_LABEL,
  type TrashSource,
} from "@/lib/constants/trash";

export type RestoreTrashItemResult = { success: true } | { success: false; error: string };

const SOURCE_TABLE: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: SHIPMENTS_TABLE,
  [TRASH_SOURCE_STATEMENT]: STATEMENT_OF_BILLS_TABLE,
  [TRASH_SOURCE_DOC]: DOC_ROWS_TABLE,
};

async function buildStatementRestorePayload(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  id: string,
): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = { deleted_at: null };

  const { data: row } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("linked_runsheet_bill_id, linked_toll_bill_id")
    .eq("id", id)
    .single();

  if (!row) return payload;

  if (row.linked_runsheet_bill_id) {
    const { data: bill } = await supabase
      .from(RUNSHEET_BILLS_TABLE)
      .select("id")
      .eq("id", row.linked_runsheet_bill_id)
      .maybeSingle();
    if (!bill) payload.linked_runsheet_bill_id = null;
  }

  if (row.linked_toll_bill_id) {
    const { data: bill } = await supabase
      .from(TOLL_BILLS_TABLE)
      .select("id")
      .eq("id", row.linked_toll_bill_id)
      .maybeSingle();
    if (!bill) payload.linked_toll_bill_id = null;
  }

  return payload;
}

export async function restoreTrashItem({
  id,
  source,
}: {
  id: string;
  source: TrashSource;
}): Promise<RestoreTrashItemResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const table = SOURCE_TABLE[source];
  if (!table) {
    return { success: false, error: TRASH_ERROR_UNKNOWN_SOURCE };
  }

  const supabase = await createSupabaseServerClient();
  const payload =
    source === TRASH_SOURCE_STATEMENT ? await buildStatementRestorePayload(supabase, id) : { deleted_at: null };

  const { error } = await supabase.from(table).update(payload).eq("id", id);

  if (error) {
    return { success: false, error: RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: RESTORE_TRASH_ITEM_ACTION_LOG_LABEL,
      itemId: id,
      source,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}

export async function restoreTrashItems(
  items: { id: string; source: TrashSource }[],
): Promise<RestoreTrashItemResult> {
  for (const item of items) {
    const result = await restoreTrashItem(item);
    if (!result.success) return result;
  }
  return { success: true };
}
