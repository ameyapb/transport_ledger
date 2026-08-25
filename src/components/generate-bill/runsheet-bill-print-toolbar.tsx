"use client";

import { BillPrintToolbar } from "@/components/generate-bill/shared/bill-print-toolbar";
import { exportRunsheetBillXlsx } from "@/lib/actions/export-runsheet-bill-xlsx";
import {
  EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED,
  EXPORT_RUNSHEET_BILL_FILE_BASENAME,
  EXPORT_RUNSHEET_BILL_SUCCESS_XLSX,
} from "@/lib/constants/runsheet-bill-list";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

type RunsheetBillPrintToolbarProps = { record: RunsheetBillRecord };

export function RunsheetBillPrintToolbar({ record }: RunsheetBillPrintToolbarProps) {
  return (
    <BillPrintToolbar
      exportXlsx={() => exportRunsheetBillXlsx(record)}
      fileBasename={EXPORT_RUNSHEET_BILL_FILE_BASENAME}
      exportErrorMessage={EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED}
      exportSuccessMessage={EXPORT_RUNSHEET_BILL_SUCCESS_XLSX}
    />
  );
}
