"use client";

import { useMemo, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, FileText, UploadCloud, X } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PanelSectionCard } from "./panel-section-card";
import { parseShipmentCsv } from "@/lib/entries/shipment-csv";
import { parseShipmentJson } from "@/lib/entries/shipment-json";
import { normalizeCsvRow, partitionNewAndDuplicate } from "@/lib/entries/import-dedup";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { buildImportSummary } from "@/lib/entries/import-summary";
import { buildImportTemplateCsv, buildImportTemplateJson } from "@/lib/entries/import-template";
import { importShipments } from "@/lib/actions/import-shipments";
import { downloadBlob } from "@/lib/utils";
import {
  IMPORT_DIALOG_BUTTON_LABEL,
  IMPORT_DIALOG_ERROR_NO_FILE,
  IMPORT_DIALOG_ERROR_PARSE_FAILED,
  IMPORT_DIALOG_ERROR_UNSUPPORTED_TYPE,
  IMPORT_DIALOG_FILE_LABEL,
  IMPORT_DIALOG_TEMPLATE_CSV_LABEL,
  IMPORT_DIALOG_TEMPLATE_JSON_LABEL,
  IMPORT_DIALOG_TEMPLATE_PROMPT,
  IMPORT_DIALOG_TITLE,
  IMPORT_DIALOG_WARNING_INVALID_NUMBERS,
} from "@/lib/constants/entries-filter";
import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

const CSV_EXTENSION = ".csv";
const JSON_EXTENSION = ".json";
const BYTES_PER_KILOBYTE = 1024;
const TEMPLATE_CSV_FILENAME = "daily-loading-import-template.csv";
const TEMPLATE_JSON_FILENAME = "daily-loading-import-template.json";
const FIRST_DATA_ROW_NUMBER = 1;

const COLUMN_LABEL_BY_FIELD = new Map(EXPORT_COLUMNS.map((column) => [column.field, column.label]));

type ImportDataDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingShipments: ShipmentRow[];
  onImported: () => void;
};

type NumericFieldWarning = { row: number; field: string };

type ParsedFile = {
  file: File;
  format: "CSV" | "JSON";
  candidates: Partial<ShipmentFormInput>[];
  numericFieldWarnings: NumericFieldWarning[];
};

type ParseOutcome = { parsed: ParsedFile } | { blockingError: string } | null;

function formatFileSize(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / BYTES_PER_KILOBYTE))} KB`;
}

async function readCandidates(selected: File): Promise<ParseOutcome> {
  const text = await selected.text();
  const lowercaseName = selected.name.toLowerCase();

  if (lowercaseName.endsWith(JSON_EXTENSION)) {
    const { rows, errors } = parseShipmentJson(text);
    if (errors.length > 0) {
      toast.error(errors[0] ?? IMPORT_DIALOG_ERROR_PARSE_FAILED);
      return null;
    }
    return { parsed: { file: selected, format: "JSON", candidates: rows, numericFieldWarnings: [] } };
  }

  if (lowercaseName.endsWith(CSV_EXTENSION)) {
    const { rows, errors } = parseShipmentCsv(text);
    if (errors.length > 0) {
      const message = errors[0] ?? IMPORT_DIALOG_ERROR_PARSE_FAILED;
      toast.error(message);
      return { blockingError: message };
    }

    const candidates: Partial<ShipmentFormInput>[] = [];
    const numericFieldWarnings: NumericFieldWarning[] = [];
    rows.forEach((row, index) => {
      const { input, skipped, invalidNumericFields } = normalizeCsvRow(row);
      if (skipped) return;
      candidates.push(input);
      for (const { field } of invalidNumericFields) {
        numericFieldWarnings.push({ row: index + FIRST_DATA_ROW_NUMBER, field: COLUMN_LABEL_BY_FIELD.get(field) ?? field });
      }
    });

    return { parsed: { file: selected, format: "CSV", candidates, numericFieldWarnings } };
  }

  toast.error(IMPORT_DIALOG_ERROR_UNSUPPORTED_TYPE);
  return null;
}

export function ImportDataDialog({ open, onOpenChange, existingShipments, onImported }: ImportDataDialogProps) {
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [blockingError, setBlockingError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [importing, setImporting] = useState(false);

  const preview = useMemo(() => {
    if (!parsed) return null;
    return partitionNewAndDuplicate(parsed.candidates, existingShipments);
  }, [parsed, existingShipments]);

  function resetState() {
    setParsed(null);
    setBlockingError(null);
    setIsDraggingOver(false);
  }

  async function handleFileSelected(selected: File | undefined) {
    if (!selected) return;
    setParsed(null);
    setBlockingError(null);
    const outcome = await readCandidates(selected);
    if (!outcome) return;
    if ("blockingError" in outcome) {
      setBlockingError(outcome.blockingError);
      return;
    }
    setParsed(outcome.parsed);
  }

  function handleDownloadCsvTemplate() {
    downloadBlob(new Blob([buildImportTemplateCsv()], { type: "text/csv;charset=utf-8" }), TEMPLATE_CSV_FILENAME);
  }

  function handleDownloadJsonTemplate() {
    downloadBlob(new Blob([buildImportTemplateJson()], { type: "application/json" }), TEMPLATE_JSON_FILENAME);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingOver(false);
    void handleFileSelected(event.dataTransfer.files?.[0]);
  }

  async function handleImport() {
    if (!parsed || !preview) {
      toast.error(IMPORT_DIALOG_ERROR_NO_FILE);
      return;
    }

    setImporting(true);
    const result = await importShipments(preview.toInsert);
    setImporting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(buildImportSummary(result.insertedCount, preview.duplicateCount));
    resetState();
    onOpenChange(false);
    onImported();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetState();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="gap-1 border-b border-border px-6 py-5">
          <span className="text-[10.5px] font-bold tracking-wide text-primary uppercase">Bulk import</span>
          <DialogTitle className="text-lg">{IMPORT_DIALOG_TITLE}</DialogTitle>
          <DialogDescription>
            Bring in daily loading entries from a CSV or JSON export. Duplicates by shipment number are skipped
            automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-5">
          <PanelSectionCard icon={UploadCloud} title="Choose file">
            <div className="flex flex-col gap-3 p-3.5">
              <label
                htmlFor="import-file"
                data-dragging={isDraggingOver}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDrop}
                className="flex cursor-pointer flex-col items-center gap-2.5 rounded-lg border-1.5 border-dashed border-border px-5 py-7 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 data-[dragging=true]:border-primary data-[dragging=true]:bg-primary/10"
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <UploadCloud className="size-5" />
                </span>
                <span className="text-[13.5px] font-semibold">Drop your file here, or click to browse</span>
                <span className="text-xs text-muted-foreground">Up to one file at a time</span>
                <span className="mt-0.5 flex gap-1.5">
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[10.5px] font-semibold text-muted-foreground">
                    .CSV
                  </span>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[10.5px] font-semibold text-muted-foreground">
                    .JSON
                  </span>
                </span>
                <input
                  id="import-file"
                  aria-label={IMPORT_DIALOG_FILE_LABEL}
                  type="file"
                  accept={`${JSON_EXTENSION},${CSV_EXTENSION}`}
                  className="sr-only"
                  onChange={(event) => void handleFileSelected(event.target.files?.[0])}
                />
              </label>

              {parsed && (
                <div className="flex items-center gap-3 rounded-lg border border-primary/35 bg-primary/[0.07] px-3.5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/20 text-primary">
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{parsed.file.name}</p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {formatFileSize(parsed.file.size)} · {parsed.format} detected ·{" "}
                      {parsed.candidates.length} row{parsed.candidates.length === 1 ? "" : "s"} found
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove file"
                    onClick={resetState}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}

              <p className="text-[11.5px] text-muted-foreground">
                {IMPORT_DIALOG_TEMPLATE_PROMPT}{" "}
                <button
                  type="button"
                  className="font-semibold text-primary hover:underline"
                  onClick={handleDownloadCsvTemplate}
                >
                  {IMPORT_DIALOG_TEMPLATE_CSV_LABEL}
                </button>{" "}
                ·{" "}
                <button
                  type="button"
                  className="font-semibold text-primary hover:underline"
                  onClick={handleDownloadJsonTemplate}
                >
                  {IMPORT_DIALOG_TEMPLATE_JSON_LABEL}
                </button>
              </p>
            </div>
          </PanelSectionCard>

          {blockingError && (
            <PanelSectionCard icon={AlertTriangle} title="Checks">
              <div className="flex items-start gap-2 p-4 text-xs font-medium text-destructive">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {blockingError}
              </div>
            </PanelSectionCard>
          )}

          {preview && (
            <PanelSectionCard icon={CheckCircle2} title="Checks">
              <div className="flex flex-col gap-2.5 p-4">
                <div className="flex items-start gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  {parsed!.candidates.length} row{parsed!.candidates.length === 1 ? "" : "s"} parsed successfully
                </div>
                {preview.duplicateCount > 0 && (
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {preview.duplicateCount} row{preview.duplicateCount === 1 ? "" : "s"} match existing shipment
                    numbers — will be skipped
                  </div>
                )}
                {parsed!.numericFieldWarnings.length > 0 && (
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {IMPORT_DIALOG_WARNING_INVALID_NUMBERS(parsed!.numericFieldWarnings)}
                  </div>
                )}
                <div className="flex items-start gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  {preview.toInsert.length} new entr{preview.toInsert.length === 1 ? "y" : "ies"} ready to import
                </div>
              </div>
            </PanelSectionCard>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 rounded-b-none border-t border-border bg-muted/50 px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleImport} disabled={importing || !preview}>
            {preview ? `${IMPORT_DIALOG_BUTTON_LABEL} ${preview.toInsert.length} entries` : IMPORT_DIALOG_BUTTON_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
