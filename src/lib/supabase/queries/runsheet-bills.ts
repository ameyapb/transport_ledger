import { createSupabaseServerClient } from "@/lib/supabase/server";

export const RUNSHEET_BILLS_TABLE = "runsheet_bills";

const RUNSHEET_BILL_LIST_COLUMNS =
  "id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, period_from, period_to, total_amount, payment_status";

export type RunsheetBillListRow = {
  id: string;
  iocl_bill_number: string | null;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  period_from: string | null;
  period_to: string | null;
  total_amount: number;
  payment_status: string | null;
};

export async function getActiveRunsheetBills(): Promise<RunsheetBillListRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(RUNSHEET_BILLS_TABLE)
    .select(RUNSHEET_BILL_LIST_COLUMNS)
    .is("deleted_at", null)
    .order("bill_date", { ascending: false });

  if (error || !data) return [];

  return data as RunsheetBillListRow[];
}
