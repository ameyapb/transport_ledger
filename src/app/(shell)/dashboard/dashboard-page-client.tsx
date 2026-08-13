"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardRecentEntries } from "@/components/dashboard/dashboard-recent-entries";
import { DashboardEmptyState } from "@/components/dashboard/dashboard-empty-state";
import { EntryFormDialog, type EntryFormLookups } from "@/components/entries/entry-form-dialog";
import { fetchRtkmForRoute } from "@/lib/actions/fetch-rtkm-for-route";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

type DashboardPageClientProps = {
  recentShipments: ShipmentRow[];
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
  currentUserRole: UserRole | null;
};

export function DashboardPageClient({
  recentShipments,
  lookups: initialLookups,
  lastEnteredBy,
  currentUserRole,
}: DashboardPageClientProps) {
  const router = useRouter();
  const [lookups, setLookups] = useState(initialLookups);
  const [newEntryDialogOpen, setNewEntryDialogOpen] = useState(false);

  const canCreateEntry = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;

  function addProductToLookups(product: string) {
    setLookups((current) => ({ ...current, products: [...current.products, product] }));
  }

  function addLoadingPartyNameToLookups(name: string) {
    setLookups((current) => ({ ...current, loadingPartyNames: [...current.loadingPartyNames, name] }));
  }

  function addDriverToLookups(name: string) {
    setLookups((current) => ({
      ...current,
      driverNameSuggestions: [...current.driverNameSuggestions, name],
      knownDrivers: [...current.knownDrivers, name],
    }));
  }

  if (recentShipments.length === 0) {
    return (
      <>
        <DashboardEmptyState onNewEntry={() => setNewEntryDialogOpen(true)} canCreateEntry={canCreateEntry} />
        <EntryFormDialog
          open={newEntryDialogOpen}
          onOpenChange={setNewEntryDialogOpen}
          initialValues={null}
          lookups={lookups}
          defaults={buildDefaultEntryFormValues(new Date().toISOString().slice(0, 10), lastEnteredBy)}
          fetchRtkm={fetchRtkmForRoute}
          onSaved={() => router.refresh()}
          onProductAdded={addProductToLookups}
          onLoadingPartyNameAdded={addLoadingPartyNameToLookups}
          onDriverAdded={addDriverToLookups}
        />
      </>
    );
  }

  return (
    <DashboardRecentEntries
      shipments={recentShipments}
      lookups={lookups}
      lastEnteredBy={lastEnteredBy}
      currentUserRole={currentUserRole}
      onProductAdded={addProductToLookups}
      onLoadingPartyNameAdded={addLoadingPartyNameToLookups}
      onDriverAdded={addDriverToLookups}
    />
  );
}
