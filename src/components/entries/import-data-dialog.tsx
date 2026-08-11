"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { parseShipmentCsv } from "@/lib/entries/shipment-csv";
import { parseShipmentJson } from "@/lib/entries/shipment-json";
import { normalizeCsvRow, partitionNewAndDuplicate } from "@/lib/entries/import-dedup";
import { buildImportSummary } from "@/lib/entries/import-summary";
import { importShipments } from "@/lib/actions/import-shipments";
import {
  EXPORT_DIALOG_CANCEL_LABEL,
  IMPORT_DIALOG_BUTTON_LABEL,
  IMPORT_DIALOG_ERROR_NO_FILE,
  IMPORT_DIALOG_ERROR_PARSE_FAILED,
  IMPORT_DIALOG_ERROR_UNSUPPORTED_TYPE,
  IMPORT_DIALOG_FILE_LABEL,
  IMPORT_DIALOG_TITLE,
} from "@/lib/constants/entries-filter";
import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

const CSV_EXTENSION = ".csv";
const JSON_EXTENSION = ".json";

type ImportDataDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingShipments: ShipmentRow[];
  onImported: () => void;
};

async function readCandidates(selected: File): Promise<Partial<ShipmentFormInput>[] | null> {
  const text = await selected.text();
  const lowercaseName = selected.name.toLowerCase();

  if (lowercaseName.endsWith(JSON_EXTENSION)) {
    const { rows, errors } = parseShipmentJson(text);
    if (errors.length > 0) {
      toast.error(errors[0] ?? IMPORT_DIALOG_ERROR_PARSE_FAILED);
      return null;
    }
    return rows;
  }

  if (lowercaseName.endsWith(CSV_EXTENSION)) {
    const { rows, errors } = parseShipmentCsv(text);
    if (errors.length > 0) {
      toast.error(errors[0] ?? IMPORT_DIALOG_ERROR_PARSE_FAILED);
      return null;
    }
    return rows
      .map((row) => normalizeCsvRow(row))
      .filter((result) => !result.skipped)
      .map((result) => result.input);
  }

  toast.error(IMPORT_DIALOG_ERROR_UNSUPPORTED_TYPE);
  return null;
}

export function ImportDataDialog({ open, onOpenChange, existingShipments, onImported }: ImportDataDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  async function handleImport() {
    if (!file) {
      toast.error(IMPORT_DIALOG_ERROR_NO_FILE);
      return;
    }

    setImporting(true);
    const candidates = await readCandidates(file);
    if (!candidates) {
      setImporting(false);
      return;
    }

    const { toInsert, duplicateCount } = partitionNewAndDuplicate(candidates, existingShipments);
    const result = await importShipments(toInsert);
    setImporting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(buildImportSummary(result.insertedCount, duplicateCount));
    setFile(null);
    onOpenChange(false);
    onImported();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{IMPORT_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="import-file">{IMPORT_DIALOG_FILE_LABEL}</Label>
          <input
            id="import-file"
            aria-label={IMPORT_DIALOG_FILE_LABEL}
            type="file"
            accept={`${JSON_EXTENSION},${CSV_EXTENSION}`}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {EXPORT_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleImport} disabled={importing}>
            {IMPORT_DIALOG_BUTTON_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
