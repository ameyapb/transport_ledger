"use client";

import { BillPrintToolbar } from "@/components/generate-bill/shared/bill-print-toolbar";
import { exportTollBillXlsx } from "@/lib/actions/export-toll-bill-xlsx";
import {
  EXPORT_TOLL_BILL_ERROR_XLSX_FAILED,
  EXPORT_TOLL_BILL_FILE_BASENAME,
  EXPORT_TOLL_BILL_SUCCESS_XLSX,
} from "@/lib/constants/toll-bill-list";
import type { TollBillRecord } from "@/lib/supabase/queries/toll-bill-by-id";

type TollBillPrintToolbarProps = { record: TollBillRecord };

export function TollBillPrintToolbar({ record }: TollBillPrintToolbarProps) {
  return (
    <BillPrintToolbar
      exportXlsx={() => exportTollBillXlsx(record)}
      fileBasename={EXPORT_TOLL_BILL_FILE_BASENAME}
      exportErrorMessage={EXPORT_TOLL_BILL_ERROR_XLSX_FAILED}
      exportSuccessMessage={EXPORT_TOLL_BILL_SUCCESS_XLSX}
    />
  );
}
