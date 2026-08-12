"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addConfigValue, deleteConfigValue } from "@/lib/actions/config-list";
import type { ConfigListRow } from "@/lib/supabase/queries/config-lists";
import type { ConfigListTable } from "@/lib/constants/shipment";

const CONFIG_LIST_DELETE_PIN_PROMPT = "Enter delete PIN";

type ConfigListEditorProps = {
  label: string;
  table: ConfigListTable;
  initialValues: ConfigListRow[];
};

export function ConfigListEditor({ label, table, initialValues }: ConfigListEditorProps) {
  const [values, setValues] = useState(initialValues);
  const [newValue, setNewValue] = useState("");

  async function handleAdd() {
    const trimmed = newValue.trim();
    if (!trimmed) return;

    const pin = window.prompt(CONFIG_LIST_DELETE_PIN_PROMPT);
    if (pin === null) return;

    const result = await addConfigValue(table, trimmed, pin);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`${label} value added`);
    setNewValue("");
    window.location.reload();
  }

  async function handleDelete(id: string) {
    const pin = window.prompt(CONFIG_LIST_DELETE_PIN_PROMPT);
    if (pin === null) return;

    const result = await deleteConfigValue(table, id, pin);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`${label} value deleted`);
    setValues((current) => current.filter((row) => row.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Input
          placeholder={`New ${label.toLowerCase()} value`}
          value={newValue}
          onChange={(event) => setNewValue(event.target.value)}
        />
        <Button type="button" onClick={handleAdd}>
          Add
        </Button>
      </div>

      {values.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">No values yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {values.map((row) => (
            <li
              key={row.id}
              className="flex items-center gap-2 border border-border bg-muted py-1.5 pr-1.5 pl-3 text-[12.5px]"
            >
              <span>{row.value}</span>
              <button
                type="button"
                aria-label={`Delete ${row.value}`}
                onClick={() => handleDelete(row.id)}
                className="flex size-4.5 items-center justify-center text-muted-foreground hover:text-destructive"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
