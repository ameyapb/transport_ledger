"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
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
  const [search, setSearch] = useState("");

  const filteredValues = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return values;
    return values.filter((row) => row.value.toLowerCase().includes(query));
  }, [values, search]);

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
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={`Search ${label.toLowerCase()} values`}
              placeholder={`Search ${label.toLowerCase()} values`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-8"
            />
          </div>

          {filteredValues.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">No matches for &ldquo;{search.trim()}&rdquo;.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {filteredValues.map((row) => (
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
        </>
      )}
    </div>
  );
}
