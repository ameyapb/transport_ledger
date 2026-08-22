"use client";

import { useState } from "react";
import { Printer, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportRunsheetBillXlsx } from "@/lib/actions/export-runsheet-bill-xlsx";
import { downloadBlob } from "@/lib/utils";
import {
  EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED,
  EXPORT_RUNSHEET_BILL_FILE_BASENAME,
  EXPORT_RUNSHEET_BILL_SUCCESS_XLSX,
} from "@/lib/constants/runsheet-bill-list";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RUNSHEET_BILL_PRINT_BUTTON_LABEL = "Print";
const RUNSHEET_BILL_EXPORT_EXCEL_BUTTON_LABEL = "Export Excel";

type RunsheetBillPrintToolbarProps = { record: RunsheetBillRecord };

export function RunsheetBillPrintToolbar({ record }: RunsheetBillPrintToolbarProps) {
  const [exporting, setExporting] = useState(false);

  function handlePrint() {
    window.print();
  }

  async function handleExportExcel() {
    setExporting(true);
    const result = await exportRunsheetBillXlsx(record);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_RUNSHEET_BILL_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_RUNSHEET_BILL_SUCCESS_XLSX);
  }

  return (
    <div className="flex gap-2 print:hidden">
      <Button type="button" variant="outline" onClick={handlePrint}>
        <Printer className="size-4" />
        {RUNSHEET_BILL_PRINT_BUTTON_LABEL}
      </Button>
      <Button type="button" variant="outline" onClick={() => void handleExportExcel()} disabled={exporting}>
        <FileSpreadsheet className="size-4" />
        {RUNSHEET_BILL_EXPORT_EXCEL_BUTTON_LABEL}
      </Button>
    </div>
  );
}
