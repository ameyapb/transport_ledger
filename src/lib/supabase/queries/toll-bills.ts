import { createSupabaseServerClient } from "@/lib/supabase/server";

export const TOLL_BILLS_TABLE = "toll_bills";

const TOLL_BILL_LIST_COLUMNS =
  "id, bill_no, bill_date, supplier_name, site_label, period_from, period_to, total_amount, payment_status";

export type TollBillListRow = {
  id: string;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  period_from: string | null;
  period_to: string | null;
  total_amount: number;
  payment_status: string | null;
};

export async function getActiveTollBills(): Promise<TollBillListRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(TOLL_BILLS_TABLE)
    .select(TOLL_BILL_LIST_COLUMNS)
    .is("deleted_at", null)
    .order("bill_date", { ascending: false });

  if (error || !data) return [];

  return data as TollBillListRow[];
}
