"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrashTable } from "@/components/trash/trash-table";
import { TrashBulkActionBar } from "@/components/trash/trash-bulk-action-bar";
import type { TrashItem } from "@/lib/supabase/queries/trash";

export type TrashPageClientProps = {
  items: TrashItem[];
  canManageTrash: boolean;
};

export function TrashPageClient({ items, canManageTrash }: TrashPageClientProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const selectedItems = items.filter((item) => selectedIds.has(item.id));

  function handleCleared() {
    setSelectedIds(new Set());
    router.refresh();
  }

  return (
    <div>
      {canManageTrash && <TrashBulkActionBar selectedItems={selectedItems} onCleared={handleCleared} />}
      <TrashTable
        items={items}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        canManageTrash={canManageTrash}
      />
    </div>
  );
}
