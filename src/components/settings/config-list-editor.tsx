"use client";

import { useState } from "react";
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

      <ul className="flex flex-col divide-y rounded-md border">
        {values.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-foreground">No values yet.</li>
        )}
        {values.map((row) => (
          <li key={row.id} className="flex items-center justify-between px-4 py-2">
            <span className="text-sm">{row.value}</span>
            <Button variant="outline" size="sm" onClick={() => handleDelete(row.id)}>
              Delete
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
