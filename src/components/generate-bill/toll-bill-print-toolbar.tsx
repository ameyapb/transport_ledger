"use client";

import { useState } from "react";
import { Printer, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportTollBillXlsx } from "@/lib/actions/export-toll-bill-xlsx";
import { downloadBlob } from "@/lib/utils";
import {
  EXPORT_TOLL_BILL_ERROR_XLSX_FAILED,
  EXPORT_TOLL_BILL_FILE_BASENAME,
  EXPORT_TOLL_BILL_SUCCESS_XLSX,
} from "@/lib/constants/toll-bill-list";
import type { TollBillRecord } from "@/lib/supabase/queries/toll-bill-by-id";

const TOLL_BILL_PRINT_BUTTON_LABEL = "Print";
const TOLL_BILL_EXPORT_EXCEL_BUTTON_LABEL = "Export Excel";

type TollBillPrintToolbarProps = { record: TollBillRecord };

export function TollBillPrintToolbar({ record }: TollBillPrintToolbarProps) {
  const [exporting, setExporting] = useState(false);

  function handlePrint() {
    window.print();
  }

  async function handleExportExcel() {
    setExporting(true);
    const result = await exportTollBillXlsx(record);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_TOLL_BILL_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_TOLL_BILL_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_TOLL_BILL_SUCCESS_XLSX);
  }

  return (
    <div className="flex gap-2 print:hidden">
      <Button type="button" variant="outline" onClick={handlePrint}>
        <Printer className="size-4" />
        {TOLL_BILL_PRINT_BUTTON_LABEL}
      </Button>
      <Button type="button" variant="outline" onClick={() => void handleExportExcel()} disabled={exporting}>
        <FileSpreadsheet className="size-4" />
        {TOLL_BILL_EXPORT_EXCEL_BUTTON_LABEL}
      </Button>
    </div>
  );
}
