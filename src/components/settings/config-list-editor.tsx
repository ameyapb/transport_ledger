"use client";

import { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { addConfigValue, deleteConfigValue } from "@/lib/actions/config-list";
import type { ConfigListRow } from "@/lib/supabase/queries/config-lists";
import type { ConfigListTable } from "@/lib/constants/shipment";

type ConfigListEditorProps = {
  label: string;
  table: ConfigListTable;
  initialValues: ConfigListRow[];
  canManage: boolean;
};

export function ConfigListEditor({ label, table, initialValues, canManage }: ConfigListEditorProps) {
  const [values, setValues] = useState(initialValues);
  const [newValue, setNewValue] = useState("");
  const [search, setSearch] = useState("");
  const [addPopoverOpen, setAddPopoverOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredValues = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return values;
    return values.filter((row) => row.value.toLowerCase().includes(query));
  }, [values, search]);

  async function handleAdd() {
    const trimmed = newValue.trim();
    if (!trimmed) return;

    const result = await addConfigValue(table, trimmed);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`${label} value added`);
    setNewValue("");
    setAddPopoverOpen(false);
    window.location.reload();
  }

  async function handleDelete(id: string) {
    const result = await deleteConfigValue(table, id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(`${label} value deleted`);
    setValues((current) => current.filter((row) => row.id !== id));
  }

  function confirmDelete() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    handleDelete(id);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {values.length > 0 && (
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={`Search ${label.toLowerCase()} values`}
              placeholder={`Search ${label.toLowerCase()} values`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-8"
            />
          </div>
        )}

        {canManage && (
          <Popover open={addPopoverOpen} onOpenChange={setAddPopoverOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant={values.length > 0 ? "outline" : "default"} className="shrink-0 gap-1.5">
                <Plus className="size-3.5" />
                Add value
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
              <Input
                autoFocus
                placeholder={`New ${label.toLowerCase()} value`}
                value={newValue}
                onChange={(event) => setNewValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleAdd();
                }}
              />
              <Button type="button" onClick={handleAdd}>
                Add
              </Button>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {values.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">No values yet.</p>
      ) : (
        <>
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
                  {canManage && (
                    <button
                      type="button"
                      aria-label={`Delete ${row.value}`}
                      onClick={() => setPendingDeleteId(row.id)}
                      className="flex size-4.5 items-center justify-center text-muted-foreground hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ConfirmDeleteDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        onConfirm={confirmDelete}
        description={`Are you sure you want to delete "${values.find((row) => row.id === pendingDeleteId)?.value ?? ""}"?`}
      />
    </div>
  );
}
