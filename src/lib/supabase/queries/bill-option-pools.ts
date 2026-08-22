import { createSupabaseServerClient } from "@/lib/supabase/server";

export const BILL_OPTION_POOLS_TABLE = "bill_option_pools";

export const BILL_OPTION_POOL_TYPES = [
  "vendor_code",
  "supplier",
  "site",
  "gstin_na",
  "gstin",
  "place_of_supply",
] as const;
export type BillOptionPoolType = (typeof BILL_OPTION_POOL_TYPES)[number];

export type BillOptionPoolRow = {
  id: string;
  pool_type: BillOptionPoolType;
  label: string;
  metadata: Record<string, string>;
};

function buildEmptyGroups(): Record<BillOptionPoolType, BillOptionPoolRow[]> {
  const groups = {} as Record<BillOptionPoolType, BillOptionPoolRow[]>;
  for (const poolType of BILL_OPTION_POOL_TYPES) {
    groups[poolType] = [];
  }
  return groups;
}

export async function getActiveBillOptionPools(): Promise<Record<BillOptionPoolType, BillOptionPoolRow[]>> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(BILL_OPTION_POOLS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("label", { ascending: true });

  const groups = buildEmptyGroups();
  if (error || !data) return groups;

  for (const row of data as BillOptionPoolRow[]) {
    groups[row.pool_type].push(row);
  }

  return groups;
}
