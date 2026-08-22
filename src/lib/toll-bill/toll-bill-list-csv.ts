import Papa from "papaparse";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatBillPeriod } from "@/lib/bill-period";
import type { TollBillListRow } from "@/lib/supabase/queries/toll-bills";

const TOLL_BILL_LIST_CSV_HEADERS = [
  "Bill No.",
  "Date",
  "Supplier",
  "Site",
  "Period",
  "Total Amount",
  "Payment Status",
];

export function tollBillListToCsv(rows: TollBillListRow[]): string {
  const labeledRows = rows.map((row) => ({
    "Bill No.": row.bill_no ?? "",
    Date: formatDisplayDate(row.bill_date),
    Supplier: row.supplier_name ?? "",
    Site: row.site_label ?? "",
    Period: formatBillPeriod(row.period_from, row.period_to),
    "Total Amount": formatCurrency(row.total_amount),
    "Payment Status": row.payment_status ?? "",
  }));

  const csv = Papa.unparse(labeledRows, { columns: TOLL_BILL_LIST_CSV_HEADERS, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}
