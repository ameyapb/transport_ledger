"use client";

import { useRouter } from "next/navigation";
import { AllBillsTable } from "./all-bills-table";
import type { AllBillsRow } from "@/lib/supabase/queries/all-bills";
import type { UserRole } from "@/lib/constants/auth";

type AllBillsListSectionProps = {
  rows: AllBillsRow[];
  currentUserRole: UserRole | null;
};

export function AllBillsListSection({ rows, currentUserRole }: AllBillsListSectionProps) {
  const router = useRouter();

  return <AllBillsTable rows={rows} currentUserRole={currentUserRole} onRowChanged={() => router.refresh()} />;
}
