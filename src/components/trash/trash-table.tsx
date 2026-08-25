"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { restoreTrashItem } from "@/lib/actions/restore-trash-item";
import { purgeTrashItem } from "@/lib/actions/purge-trash-item";
import { formatDisplayDateTime } from "@/lib/format-date";
import type { TrashItem } from "@/lib/supabase/queries/trash";
import {
  TRASH_SOURCE_LABELS,
  TRASH_TABLE_RESTORE_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX,
  RESTORE_TRASH_ITEM_SUCCESS_MESSAGE,
  PURGE_TRASH_ITEM_SUCCESS_MESSAGE,
} from "@/lib/constants/trash";

export type TrashTableProps = {
  items: TrashItem[];
  selectedIds: Set<string>;
  onSelectionChange: (selectedIds: Set<string>) => void;
  canManageTrash: boolean;
};

export function TrashTable({ items, selectedIds, onSelectionChange, canManageTrash }: TrashTableProps) {
  const router = useRouter();
  const [purgeTargetId, setPurgeTargetId] = useState<string | null>(null);

  function toggleRow(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  async function handleRestore(item: TrashItem) {
    const result = await restoreTrashItem({ id: item.id, source: item.source });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(RESTORE_TRASH_ITEM_SUCCESS_MESSAGE);
    router.refresh();
  }

  async function handlePurgeConfirm(item: TrashItem) {
    const result = await purgeTrashItem({ id: item.id, source: item.source });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(PURGE_TRASH_ITEM_SUCCESS_MESSAGE);
    router.refresh();
  }

  const purgeTarget = items.find((item) => item.id === purgeTargetId) ?? null;

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            {canManageTrash && <TableHead />}
            <TableHead>Source</TableHead>
            <TableHead>Item</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Deleted</TableHead>
            {canManageTrash && <TableHead>Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              {canManageTrash && (
                <TableCell>
                  <Checkbox checked={selectedIds.has(item.id)} onCheckedChange={() => toggleRow(item.id)} />
                </TableCell>
              )}
              <TableCell>
                <Badge>{TRASH_SOURCE_LABELS[item.source]}</Badge>
              </TableCell>
              <TableCell>{item.title}</TableCell>
              <TableCell className="text-muted-foreground">{item.subtitle ?? "-"}</TableCell>
              <TableCell className="text-muted-foreground">{formatDisplayDateTime(item.deletedAt)}</TableCell>
              {canManageTrash && (
                <TableCell>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      aria-label={`Restore ${item.title}`}
                      onClick={() => handleRestore(item)}
                      className="text-sm text-primary hover:underline"
                    >
                      {TRASH_TABLE_RESTORE_LABEL}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete permanently ${item.title}`}
                      onClick={() => setPurgeTargetId(item.id)}
                      className="text-sm text-destructive hover:underline"
                    >
                      {TRASH_TABLE_DELETE_PERMANENTLY_LABEL}
                    </button>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ConfirmDeleteDialog
        open={purgeTarget !== null}
        onOpenChange={(open) => !open && setPurgeTargetId(null)}
        onConfirm={() => purgeTarget && handlePurgeConfirm(purgeTarget)}
        description={`${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX} "${purgeTarget?.title ?? ""}"${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX}`}
      />
    </>
  );
}
