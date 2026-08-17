"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { updateDocRowIgnoreAge } from "@/lib/actions/update-doc-row-ignore-age";
import type { DocRow } from "@/lib/supabase/queries/documents";

const IGNORE_AGE_SAVE_ERROR_TOAST = "Could not save the Ignore Age setting for this row";

type IgnoreAgeCellProps = {
  row: DocRow;
  editable: boolean;
  isRowEditing: boolean;
};

export function IgnoreAgeCell({ row, editable, isRowEditing }: IgnoreAgeCellProps) {
  const [ignoreAge, setIgnoreAge] = useState(row.ignoreAge);

  if (!editable) {
    return null;
  }

  async function handleCheckedChange(checked: boolean) {
    setIgnoreAge(checked);
    const result = await updateDocRowIgnoreAge({ rowId: row.id, ignoreAge: checked });
    if (!result.success) {
      setIgnoreAge(!checked);
      toast.error(IGNORE_AGE_SAVE_ERROR_TOAST);
    }
  }

  return (
    <Checkbox
      checked={ignoreAge}
      onCheckedChange={handleCheckedChange}
      disabled={!isRowEditing}
      aria-label="Ignore Age"
    />
  );
}
