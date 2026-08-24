import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

export type AllBillsBillType = "runsheet" | "toll";

export type AllBillsLineItem = {
  id: string;
  description: string;
  amount: number;
};

export type AllBillsRow = {
  id: string;
  billType: AllBillsBillType;
  billLabel: string;
  billDate: string | null;
  supplierName: string | null;
  siteLabel: string | null;
  totalAmount: number;
  paymentStatus: string | null;
  lineItems: AllBillsLineItem[];
};

const ALL_BILLS_RUNSHEET_COLUMNS =
  "id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, total_amount, payment_status, line_items";
const ALL_BILLS_TOLL_COLUMNS =
  "id, bill_no, bill_date, supplier_name, site_label, total_amount, payment_status, line_items";

type RunsheetBillRecord = {
  id: string;
  iocl_bill_number: string | null;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  total_amount: number;
  payment_status: string | null;
  line_items: Array<{ id: string; description: string; amount: number }>;
};

type TollBillRecord = {
  id: string;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  total_amount: number;
  payment_status: string | null;
  line_items: Array<{
    id: string;
    challanNo: string;
    tankerNo: string;
    from: string;
    destination: string;
    tollAmount: number;
  }>;
};

function toRunsheetAllBillsRow(bill: RunsheetBillRecord): AllBillsRow {
  return {
    id: bill.id,
    billType: "runsheet",
    billLabel: bill.iocl_bill_number || bill.bill_no || "",
    billDate: bill.bill_date,
    supplierName: bill.supplier_name,
    siteLabel: bill.site_label,
    totalAmount: bill.total_amount,
    paymentStatus: bill.payment_status,
    lineItems: bill.line_items.map((item) => ({ id: item.id, description: item.description, amount: item.amount })),
  };
}

function toTollAllBillsRow(bill: TollBillRecord): AllBillsRow {
  return {
    id: bill.id,
    billType: "toll",
    billLabel: bill.bill_no || "",
    billDate: bill.bill_date,
    supplierName: bill.supplier_name,
    siteLabel: bill.site_label,
    totalAmount: bill.total_amount,
    paymentStatus: bill.payment_status,
    lineItems: bill.line_items.map((item) => ({
      id: item.id,
      description: `${item.challanNo} · ${item.tankerNo} · ${item.from} to ${item.destination}`,
      amount: item.tollAmount,
    })),
  };
}

export async function getActiveAllBillsRows(): Promise<AllBillsRow[]> {
  const supabase = await createSupabaseServerClient();

  const [runsheetResult, tollResult] = await Promise.all([
    supabase
      .from(RUNSHEET_BILLS_TABLE)
      .select(ALL_BILLS_RUNSHEET_COLUMNS)
      .is("deleted_at", null)
      .order("bill_date", { ascending: false }),
    supabase
      .from(TOLL_BILLS_TABLE)
      .select(ALL_BILLS_TOLL_COLUMNS)
      .is("deleted_at", null)
      .order("bill_date", { ascending: false }),
  ]);

  const runsheetRows = ((runsheetResult.data ?? []) as RunsheetBillRecord[]).map(toRunsheetAllBillsRow);
  const tollRows = ((tollResult.data ?? []) as TollBillRecord[]).map(toTollAllBillsRow);

  return [...runsheetRows, ...tollRows].sort((a, b) => (b.billDate ?? "").localeCompare(a.billDate ?? ""));
}
