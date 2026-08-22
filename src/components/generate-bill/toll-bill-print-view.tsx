import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatBillPeriod } from "@/lib/bill-period";
import type { TollBillRecord } from "@/lib/supabase/queries/toll-bill-by-id";

const TOLL_BILL_PRINT_VIEW_HEADING = "INVOICE";
const TOLL_BILL_PRINT_VIEW_SUPPLIER_HEADING = "Supplier";
const TOLL_BILL_PRINT_VIEW_RECIPIENT_HEADING = "IOCL (Recipient)";
const TOLL_BILL_PRINT_VIEW_TOTAL_LABEL = "Total Amount";
const TOLL_BILL_PRINT_VIEW_SIGNATORY_LABEL = "Authorized Signatory";

function computeTotalAmount(record: TollBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.tollAmount, 0);
}

type TollBillPrintViewProps = { record: TollBillRecord };

export function TollBillPrintView({ record }: TollBillPrintViewProps) {
  const totalAmount = computeTotalAmount(record);

  return (
    <div className="hidden print:flex print:w-full print:flex-col print:gap-4 print:p-6 print:text-sm">
      <h1 className="text-right text-lg font-semibold">{TOLL_BILL_PRINT_VIEW_HEADING}</h1>

      <div className="flex justify-end gap-8 text-xs">
        <div>Bill No.: {record.bill_no}</div>
        <div>Date: {formatDisplayDate(record.bill_date)}</div>
      </div>

      <div className="grid grid-cols-2 gap-6 text-xs">
        <div>
          <div className="font-semibold">{TOLL_BILL_PRINT_VIEW_SUPPLIER_HEADING}</div>
          <div>{record.supplier_name}</div>
          <div className="whitespace-pre-line">{record.supplier_address}</div>
          <div data-testid="print-view-supplier-gstin">GSTIN: {record.gstin_na}</div>
        </div>
        <div>
          <div className="font-semibold">{TOLL_BILL_PRINT_VIEW_RECIPIENT_HEADING}</div>
          <div>{record.site_label}</div>
          <div className="whitespace-pre-line">{record.site_address}</div>
          <div data-testid="print-view-iocl-gstin">GSTIN: {record.gstin_number}</div>
          <div>Place of Supply: {record.place_of_supply}</div>
          <div>HSN/SAC: {record.hsn_sac}</div>
          <div>Period: {formatBillPeriod(record.period_from, record.period_to)}</div>
          <div>Reverse Charge Applicable: {record.reverse_charge}</div>
        </div>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className="border px-2 py-1 text-left">Sr.No</th>
            <th className="border px-2 py-1 text-left">Challan No</th>
            <th className="border px-2 py-1 text-left">Tanker No</th>
            <th className="border px-2 py-1 text-left">Date</th>
            <th className="border px-2 py-1 text-left">From</th>
            <th className="border px-2 py-1 text-left">Destination</th>
            <th className="border px-2 py-1 text-left">LR No</th>
            <th className="border px-2 py-1 text-right">Quantity</th>
            <th className="border px-2 py-1 text-right">Toll Amount</th>
          </tr>
        </thead>
        <tbody>
          {record.line_items.map((item) => (
            <tr key={item.id}>
              <td className="border px-2 py-1">{item.srNo}</td>
              <td className="border px-2 py-1">{item.challanNo}</td>
              <td className="border px-2 py-1">{item.tankerNo}</td>
              <td className="border px-2 py-1">{formatDisplayDate(item.date)}</td>
              <td className="border px-2 py-1">{item.from}</td>
              <td className="border px-2 py-1">{item.destination}</td>
              <td className="border px-2 py-1">{item.lrNo}</td>
              <td className="border px-2 py-1 text-right">{item.quantity}</td>
              <td className="border px-2 py-1 text-right">{formatCurrency(item.tollAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col items-end gap-1 text-xs">
        <div>Amount in words: {amountInWords(totalAmount)}</div>
        <div className="font-semibold">
          {TOLL_BILL_PRINT_VIEW_TOTAL_LABEL}: {formatCurrency(totalAmount)}
        </div>
      </div>

      <div className="mt-8 flex flex-col items-end gap-8 text-xs">
        <div className="flex flex-col items-center gap-1">
          <div>For {record.supplier_name}</div>
          <div>{TOLL_BILL_PRINT_VIEW_SIGNATORY_LABEL}</div>
        </div>
      </div>
    </div>
  );
}
