import { createSupabaseServerClient } from "@/lib/supabase/server";

export const STATEMENT_OF_BILLS_TABLE = "statement_of_bills";

export type StatementOfBillRow = {
  id: string;
  pmt_status: string | null;
  bill_no: string | null;
  bill_date: string | null;
  loading_date: string | null;
  lr_runsheet_no: string | null;
  tanker_no: string | null;
  from_location: string | null;
  to_location: string | null;
  product: string | null;
  party_name: string | null;
  loaded_qty: number | null;
  unloaded_qty: number | null;
  shortage_qty: number | null;
  rate_rs: number | null;
  bill_value: number | null;
  detention_charges: number | null;
  advance: number | null;
  advance_details: string | null;
  tds_amt: number | null;
  shortage_amt: number | null;
  commission_amt: number | null;
  amount_diff: number | null;
  amt_received: number | null;
  payment_status: string | null;
  payment_details: string | null;
  linked_bill_id: string | null;
  linked_bill_type: "runsheet" | "toll" | null;
};

export async function getActiveStatementOfBillRows(): Promise<StatementOfBillRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("bill_date", { ascending: false });

  if (error) return [];

  return data as StatementOfBillRow[];
}
