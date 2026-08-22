import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RUNSHEET_BILL_PRINT_VIEW_HEADING = "INVOICE";
const RUNSHEET_BILL_PRINT_VIEW_SUPPLIER_HEADING = "Supplier";
const RUNSHEET_BILL_PRINT_VIEW_RECIPIENT_HEADING = "IOCL (Recipient)";
const RUNSHEET_BILL_PRINT_VIEW_TOTAL_LABEL = "Total Amount";
const RUNSHEET_BILL_PRINT_VIEW_SIGNATORY_LABEL = "Authorized Signatory";

function computeTotalAmount(record: RunsheetBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.amount, 0);
}

type RunsheetBillPrintViewProps = { record: RunsheetBillRecord };

export function RunsheetBillPrintView({ record }: RunsheetBillPrintViewProps) {
  const totalAmount = computeTotalAmount(record);

  return (
    <div className="hidden print:flex print:w-full print:flex-col print:gap-4 print:p-6 print:text-sm">
      <h1 className="text-right text-lg font-semibold">{RUNSHEET_BILL_PRINT_VIEW_HEADING}</h1>

      <div className="flex justify-end gap-8 text-xs">
        <div>
          <div>IOCL Bill No.: {record.iocl_bill_number}</div>
          <div>Bill No.: {record.bill_no}</div>
        </div>
        <div>Date: {formatDisplayDate(record.bill_date)}</div>
      </div>

      <div className="grid grid-cols-2 gap-6 text-xs">
        <div>
          <div className="font-semibold">{RUNSHEET_BILL_PRINT_VIEW_SUPPLIER_HEADING}</div>
          <div>{record.supplier_name}</div>
          <div className="whitespace-pre-line">{record.supplier_address}</div>
          <div data-testid="print-view-supplier-gstin">GSTIN: {record.gstin_na}</div>
        </div>
        <div>
          <div className="font-semibold">{RUNSHEET_BILL_PRINT_VIEW_RECIPIENT_HEADING}</div>
          <div>{record.site_label}</div>
          <div className="whitespace-pre-line">{record.site_address}</div>
          <div data-testid="print-view-iocl-gstin">GSTIN: {record.gstin_number}</div>
          <div>Place of Supply: {record.place_of_supply}</div>
          <div>HSN/SAC: {record.hsn_sac}</div>
          <div>Period: {formatRunsheetBillPeriod(record.period_from, record.period_to)}</div>
          <div>Reverse Charge Applicable: {record.reverse_charge}</div>
        </div>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className="border px-2 py-1 text-left">Sr.No</th>
            <th className="border px-2 py-1 text-left">Description</th>
            <th className="border px-2 py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {record.line_items.map((item) => (
            <tr key={item.id}>
              <td className="border px-2 py-1">{item.srNo}</td>
              <td className="border px-2 py-1">{item.description}</td>
              <td className="border px-2 py-1 text-right">{formatCurrency(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col items-end gap-1 text-xs">
        <div>Amount in words: {amountInWords(totalAmount)}</div>
        <div className="font-semibold">
          {RUNSHEET_BILL_PRINT_VIEW_TOTAL_LABEL}: {formatCurrency(totalAmount)}
        </div>
      </div>

      <div className="mt-8 flex flex-col items-end gap-8 text-xs">
        <div className="flex flex-col items-center gap-1">
          <div>For {record.supplier_name}</div>
          <div>{RUNSHEET_BILL_PRINT_VIEW_SIGNATORY_LABEL}</div>
        </div>
      </div>
    </div>
  );
}
