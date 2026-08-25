"use client";

import { useState } from "react";
import { Printer, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/utils";
import {
  BILL_PRINT_TOOLBAR_PRINT_BUTTON_LABEL,
  BILL_PRINT_TOOLBAR_EXPORT_EXCEL_BUTTON_LABEL,
} from "@/lib/constants/generate-bill";

type ExportXlsxResult = { success: true; base64: string } | { success: false; error?: string };

const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type BillPrintToolbarProps = {
  exportXlsx: () => Promise<ExportXlsxResult>;
  fileBasename: string;
  exportErrorMessage: string;
  exportSuccessMessage: string;
};

export function BillPrintToolbar({
  exportXlsx,
  fileBasename,
  exportErrorMessage,
  exportSuccessMessage,
}: BillPrintToolbarProps) {
  const [exporting, setExporting] = useState(false);

  function handlePrint() {
    window.print();
  }

  async function handleExportExcel() {
    setExporting(true);
    const result = await exportXlsx();
    setExporting(false);

    if (!result.success) {
      toast.error(exportErrorMessage);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(new Blob([bytes], { type: XLSX_MIME_TYPE }), `${fileBasename}.xlsx`);
    toast.success(exportSuccessMessage);
  }

  return (
    <div className="flex gap-2 print:hidden">
      <Button type="button" variant="outline" onClick={handlePrint}>
        <Printer className="size-4" />
        {BILL_PRINT_TOOLBAR_PRINT_BUTTON_LABEL}
      </Button>
      <Button type="button" variant="outline" onClick={() => void handleExportExcel()} disabled={exporting}>
        <FileSpreadsheet className="size-4" />
        {BILL_PRINT_TOOLBAR_EXPORT_EXCEL_BUTTON_LABEL}
      </Button>
    </div>
  );
}
