"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EntriesTable } from "@/components/entries/entries-table";
import { EntriesFilterBar } from "@/components/entries/entries-filter-bar";
import { EntryFormDialog, type EntryFormLookups } from "@/components/entries/entry-form-dialog";
import { fetchRtkmForRoute } from "@/lib/actions/fetch-rtkm-for-route";
import { deleteShipment } from "@/lib/actions/delete-shipment";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import {
  filterEntries,
  ENTRIES_STATUS_FILTER_ALL,
  type EntriesStatusFilterValue,
} from "@/lib/entries/filter-entries";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

type EntriesPageClientProps = {
  initialShipments: ShipmentRow[];
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
};

export function EntriesPageClient({ initialShipments, lookups, lastEnteredBy }: EntriesPageClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<ShipmentRow | null>(null);
  const [search, setSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<EntriesStatusFilterValue>(
    ENTRIES_STATUS_FILTER_ALL,
  );
  const [tollStatusFilter, setTollStatusFilter] = useState<EntriesStatusFilterValue>(
    ENTRIES_STATUS_FILTER_ALL,
  );

  const filteredShipments = useMemo(
    () =>
      filterEntries(initialShipments, {
        search,
        paymentStatus: paymentStatusFilter,
        tollStatus: tollStatusFilter,
      }),
    [initialShipments, search, paymentStatusFilter, tollStatusFilter],
  );

  function openNewEntry() {
    setEditingShipment(null);
    setDialogOpen(true);
  }

  function openEditEntry(id: string) {
    const shipment = initialShipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment);
    setDialogOpen(true);
  }

  async function handleDelete(id: string) {
    const pin = window.prompt("Enter delete PIN");
    if (pin === null) return;

    const result = await deleteShipment(id, pin);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success("Entry deleted");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Entries — Daily Loading</h1>
        <Button onClick={openNewEntry}>+ New Entry</Button>
      </div>

      <EntriesFilterBar
        search={search}
        onSearchChange={setSearch}
        paymentStatus={paymentStatusFilter}
        onPaymentStatusChange={setPaymentStatusFilter}
        tollStatus={tollStatusFilter}
        onTollStatusChange={setTollStatusFilter}
      />

      <EntriesTable shipments={filteredShipments} onRowClick={openEditEntry} onDelete={handleDelete} />

      <EntryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialValues={editingShipment}
        lookups={lookups}
        defaults={buildDefaultEntryFormValues(new Date().toISOString().slice(0, 10), lastEnteredBy)}
        fetchRtkm={fetchRtkmForRoute}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
