"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EntriesTable } from "@/components/entries/entries-table";
import { EntryFormDialog, type EntryFormLookups } from "@/components/entries/entry-form-dialog";
import { fetchRtkmForRoute } from "@/lib/actions/fetch-rtkm-for-route";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { toShipmentFormInput } from "@/lib/entries/import-dedup";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

const DASHBOARD_RECENT_ENTRIES_CAN_DELETE = false;

type DashboardRecentEntriesProps = {
  shipments: ShipmentRow[];
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
  currentUserRole: UserRole | null;
  onProductAdded?: (product: string) => void;
  onLoadingPartyNameAdded?: (name: string) => void;
  onDriverAdded?: (name: string) => void;
};

export function DashboardRecentEntries({
  shipments,
  lookups,
  lastEnteredBy,
  currentUserRole,
  onProductAdded,
  onLoadingPartyNameAdded,
  onDriverAdded,
}: DashboardRecentEntriesProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<(ShipmentFormInput & { id: string }) | null>(
    null,
  );
  const [isViewingReadOnly, setIsViewingReadOnly] = useState(false);

  const canEditEntries = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;

  const activeShipments = shipments.map((shipment) => ({
    id: shipment.id,
    shipment_no: shipment.shipment_no,
    lr_no: shipment.lr_no,
  }));

  function openEditEntry(id: string) {
    if (!canEditEntries) return;
    const shipment = shipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment ? { ...toShipmentFormInput(shipment), id: shipment.id } : null);
    setIsViewingReadOnly(false);
    setDialogOpen(true);
  }

  function openViewEntry(id: string) {
    const shipment = shipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment ? { ...toShipmentFormInput(shipment), id: shipment.id } : null);
    setIsViewingReadOnly(true);
    setDialogOpen(true);
  }

  return (
    <>
      <EntriesTable
        shipments={shipments}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={openViewEntry}
        onDelete={() => {}}
        onEditRow={openEditEntry}
        canEdit={canEditEntries}
        canDelete={DASHBOARD_RECENT_ENTRIES_CAN_DELETE}
      />

      <EntryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialValues={editingShipment}
        lookups={lookups}
        defaults={buildDefaultEntryFormValues(new Date().toISOString().slice(0, 10), lastEnteredBy)}
        fetchRtkm={fetchRtkmForRoute}
        activeShipments={activeShipments}
        onSaved={() => router.refresh()}
        onProductAdded={onProductAdded}
        onLoadingPartyNameAdded={onLoadingPartyNameAdded}
        onDriverAdded={onDriverAdded}
        readOnly={isViewingReadOnly}
      />
    </>
  );
}
