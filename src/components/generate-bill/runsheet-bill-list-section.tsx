"use client";

import { useRouter } from "next/navigation";
import { RunsheetBillListTable } from "./runsheet-bill-list-table";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";
import type { UserRole } from "@/lib/constants/auth";

type RunsheetBillListSectionProps = {
  rows: RunsheetBillListRow[];
  currentUserRole: UserRole | null;
};

export function RunsheetBillListSection({ rows, currentUserRole }: RunsheetBillListSectionProps) {
  const router = useRouter();

  return <RunsheetBillListTable rows={rows} currentUserRole={currentUserRole} onRowChanged={() => router.refresh()} />;
}
