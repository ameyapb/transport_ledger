"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { updateDocCellValue } from "@/lib/actions/update-doc-cell";

export type DocCellSaveStatus = "idle" | "saving" | "saved" | "error";

const SAVED_STATUS_RESET_DELAY_MS = 1500;

type UseDocCellAutosaveOptions = {
  rowId: string;
  columnKey: string;
  initialValue: string;
  debounceMs: number;
  rowLabel: string;
  columnLabel: string;
};

export function useDocCellAutosave({
  rowId,
  columnKey,
  initialValue,
  debounceMs,
  rowLabel,
  columnLabel,
}: UseDocCellAutosaveOptions) {
  const [value, setValue] = useState(initialValue);
  const [status, setStatus] = useState<DocCellSaveStatus>("idle");
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      if (savedResetTimer.current) clearTimeout(savedResetTimer.current);
    };
  }, []);

  async function save(nextValue: string) {
    setStatus("saving");
    const result = await updateDocCellValue({ rowId, columnKey, value: nextValue });

    if (!result.success) {
      setStatus("error");
      toast.error(`Could not save "${columnLabel}" for ${rowLabel}`);
      return;
    }

    setStatus("saved");
    savedResetTimer.current = setTimeout(() => setStatus("idle"), SAVED_STATUS_RESET_DELAY_MS);
  }

  function onChange(nextValue: string) {
    setValue(nextValue);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      void save(nextValue);
    }, debounceMs);
  }

  function commitNow(nextValue: string) {
    setValue(nextValue);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    void save(nextValue);
  }

  return { value, status, onChange, commitNow };
}
