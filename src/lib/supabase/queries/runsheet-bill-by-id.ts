import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RunsheetBillLineItemRow = { id: string; srNo: number; description: string; amount: number };

export type RunsheetBillRecord = {
  id: string;
  iocl_bill_number: string | null;
  bill_date: string | null;
  vendor_code: string | null;
  bill_no: string | null;
  supplier_name: string | null;
  supplier_address: string | null;
  site_label: string | null;
  site_address: string | null;
  gstin_na: string | null;
  gstin_number: string | null;
  reverse_charge: "YES" | "NO";
  place_of_supply: string | null;
  period_from: string | null;
  period_to: string | null;
  hsn_sac: string | null;
  line_items: RunsheetBillLineItemRow[];
};

export async function getRunsheetBillById(id: string): Promise<RunsheetBillRecord | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("runsheet_bills")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (error || !data) return null;

  return data as RunsheetBillRecord;
}
