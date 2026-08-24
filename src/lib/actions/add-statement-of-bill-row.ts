"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

const STATEMENT_OF_BILL_ROW_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddStatementOfBillRowResult = { success: true; rowId: string } | { success: false; error: string };

function toInsertPayload(values: Record<StatementOfBillColumnKey, string>): Record<string, string | number | null> {
  const payload: Record<string, string | number | null> = {
    linked_runsheet_bill_id: null,
    linked_toll_bill_id: null,
  };

  for (const column of STATEMENT_OF_BILLS_COLUMNS) {
    const rawValue = (values[column.key] ?? "").trim();
    if (rawValue.length === 0) {
      payload[column.field] = null;
      continue;
    }
    payload[column.field] = column.kind === "number" || column.kind === "money" ? Number(rawValue) : rawValue;
  }

  return payload;
}

export async function addStatementOfBillRow(
  values: Record<StatementOfBillColumnKey, string>,
): Promise<AddStatementOfBillRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, STATEMENT_OF_BILL_ROW_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .insert(toInsertPayload(values))
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
      rowId: data.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/entries");

  return { success: true, rowId: data.id };
}
