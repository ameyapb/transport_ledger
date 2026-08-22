import { createSupabaseServerClient } from "@/lib/supabase/server";

export type TollBillLineItemRow = {
  id: string;
  srNo: number;
  challanNo: string;
  tankerNo: string;
  date: string | null;
  from: string;
  destination: string;
  lrNo: string;
  quantity: number;
  tollAmount: number;
};

export type TollBillRecord = {
  id: string;
  bill_no: string | null;
  bill_date: string | null;
  vendor_code: string | null;
  supplier_name: string | null;
  supplier_address: string | null;
  site_label: string | null;
  site_address: string | null;
  place_of_supply: string | null;
  gstin_na: string | null;
  gstin_number: string | null;
  reverse_charge: "YES" | "NO";
  period_from: string | null;
  period_to: string | null;
  hsn_sac: string | null;
  line_items: TollBillLineItemRow[];
};

export async function getTollBillById(id: string): Promise<TollBillRecord | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("toll_bills")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (error || !data) return null;

  return data as TollBillRecord;
}
