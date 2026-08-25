"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { downloadBlob } from "@/lib/utils";
import { exportAllData } from "@/lib/actions/export-all-data";
import {
  EXPORT_ALL_DATA_BUILDING_LABEL,
  EXPORT_ALL_DATA_BUTTON_LABEL,
  EXPORT_ALL_DATA_ERROR_MESSAGE,
  EXPORT_ALL_DATA_FILE_BASENAME,
  EXPORT_ALL_DATA_SUCCESS_MESSAGE,
} from "@/lib/constants/generate-bill";

function base64ToZipBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: "application/zip" });
}

export function ExportAllDataButton() {
  const [isExporting, setIsExporting] = useState(false);

  async function handleClick() {
    setIsExporting(true);
    const result = await exportAllData();
    setIsExporting(false);

    if (!result.success) {
      toast.error(result.error ?? EXPORT_ALL_DATA_ERROR_MESSAGE);
      return;
    }

    downloadBlob(base64ToZipBlob(result.base64), `${EXPORT_ALL_DATA_FILE_BASENAME}.zip`);
    toast.success(EXPORT_ALL_DATA_SUCCESS_MESSAGE);
  }

  return (
    <button type="button" onClick={handleClick} disabled={isExporting} className="w-full">
      <Card className="flex h-32 flex-col items-center justify-center gap-1 p-4 text-center font-medium transition-colors hover:bg-accent">
        <span>{EXPORT_ALL_DATA_BUTTON_LABEL}</span>
        {isExporting && <span className="text-xs text-muted-foreground">{EXPORT_ALL_DATA_BUILDING_LABEL}</span>}
      </Card>
    </button>
  );
}
