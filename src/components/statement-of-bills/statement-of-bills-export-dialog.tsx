"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ClipboardCopy, FileJson, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { buildStatementOfBillExportRows } from "@/lib/statement-of-bills/build-export-rows";
import { statementOfBillsToCsv } from "@/lib/statement-of-bills/statement-of-bill-csv";
import { statementOfBillsToJson } from "@/lib/statement-of-bills/statement-of-bill-json";
import { exportStatementOfBillsXlsx } from "@/lib/actions/export-statement-of-bills-xlsx";
import type { StatementOfBillFilterCriteria } from "@/lib/statement-of-bills/filter-statement-of-bills";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import {
  EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL,
  EXPORT_STATEMENT_OF_BILLS_CANCEL_LABEL,
  EXPORT_STATEMENT_OF_BILLS_DIALOG_DESCRIPTION,
  EXPORT_STATEMENT_OF_BILLS_DIALOG_TITLE,
  EXPORT_STATEMENT_OF_BILLS_ERROR_COPY_FAILED,
  EXPORT_STATEMENT_OF_BILLS_ERROR_NO_COLUMNS,
  EXPORT_STATEMENT_OF_BILLS_ERROR_XLSX_FAILED,
  EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_COPY,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_CSV,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_JSON,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_XLSX,
} from "@/lib/constants/statement-of-bills";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";
import { downloadBlob } from "@/lib/utils";

type StatementOfBillsExportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: StatementOfBillRow[];
  visibleColumnKeys: StatementOfBillColumnKey[];
  filterCriteria: StatementOfBillFilterCriteria;
  onPrint: () => void;
};

type ExportFormatOption = {
  key: string;
  icon: typeof FileSpreadsheet;
  title: string;
  subtitle: string;
  onSelect: () => void | Promise<void>;
  disabled?: boolean;
  recommended?: boolean;
};

export function StatementOfBillsExportDialog({
  open,
  onOpenChange,
  rows,
  visibleColumnKeys,
  filterCriteria,
  onPrint,
}: StatementOfBillsExportDialogProps) {
  const [exporting, setExporting] = useState(false);

  const exportRows = useMemo(
    () => buildStatementOfBillExportRows(rows, visibleColumnKeys, filterCriteria),
    [rows, visibleColumnKeys, filterCriteria],
  );

  function requireColumns(): boolean {
    if (visibleColumnKeys.length === 0) {
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_NO_COLUMNS);
      return false;
    }
    return true;
  }

  function handlePrint() {
    onOpenChange(false);
    onPrint();
  }

  function handleDownloadCsv() {
    if (!requireColumns()) return;
    const csv = statementOfBillsToCsv(exportRows, visibleColumnKeys);
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.csv`);
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_CSV);
  }

  function handleDownloadJson() {
    if (!requireColumns()) return;
    const json = statementOfBillsToJson(exportRows);
    downloadBlob(new Blob([json], { type: "application/json" }), `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.json`);
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_JSON);
  }

  async function handleDownloadXlsx() {
    if (!requireColumns()) return;
    setExporting(true);
    const result = await exportStatementOfBillsXlsx(exportRows, visibleColumnKeys);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_XLSX);
  }

  async function handleCopy() {
    if (!requireColumns()) return;
    const tsv = exportRows
      .map((row) => visibleColumnKeys.map((key) => row[key] ?? "").join("\t"))
      .join("\n");

    try {
      await navigator.clipboard.writeText(tsv);
      toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_COPY);
    } catch {
      handleDownloadCsv();
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_COPY_FAILED);
    }
  }

  const formatOptions: ExportFormatOption[] = [
    {
      key: "xlsx",
      icon: FileSpreadsheet,
      title: "Download .xlsx",
      subtitle: "Excel workbook",
      onSelect: handleDownloadXlsx,
      disabled: exporting,
      recommended: true,
    },
    { key: "copy", icon: ClipboardCopy, title: "Copy for Sheets", subtitle: "Tab-separated clipboard", onSelect: handleCopy },
    { key: "csv", icon: FileText, title: "Download .csv", subtitle: "Plain comma-separated", onSelect: handleDownloadCsv },
    { key: "json", icon: FileJson, title: "Download .json", subtitle: "Filtered, visible-column records", onSelect: handleDownloadJson },
    { key: "print", icon: Printer, title: "Print", subtitle: "Browser print dialog", onSelect: handlePrint },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>{EXPORT_STATEMENT_OF_BILLS_DIALOG_TITLE}</DialogTitle>
          <DialogDescription>{EXPORT_STATEMENT_OF_BILLS_DIALOG_DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <PanelSectionCard icon={FileSpreadsheet} title="Export as">
          <div className="flex flex-col gap-1 p-2.5">
            {formatOptions.map(({ key, icon: Icon, title, subtitle, onSelect, disabled, recommended }) => (
              <button
                key={key}
                type="button"
                onClick={() => void onSelect()}
                disabled={disabled}
                className={
                  recommended
                    ? "flex items-center gap-2.5 rounded-lg border border-primary/45 bg-primary/[0.08] px-3 py-1.5 text-left transition-colors hover:bg-primary/[0.14] disabled:pointer-events-none disabled:opacity-50"
                    : "flex items-center gap-2.5 rounded-lg border border-border px-3 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.06]"
                }
              >
                <span
                  className={
                    recommended
                      ? "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/25 text-primary"
                      : "flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
                  }
                >
                  <Icon className="size-3.5" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold">{title}</span>
                  <span className="block text-[11px] text-muted-foreground">{subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        </PanelSectionCard>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {EXPORT_STATEMENT_OF_BILLS_CANCEL_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
