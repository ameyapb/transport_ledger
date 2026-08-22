"use client";

import { useRouter } from "next/navigation";
import { TollBillListTable } from "./toll-bill-list-table";
import type { TollBillListRow } from "@/lib/supabase/queries/toll-bills";
import type { UserRole } from "@/lib/constants/auth";

type TollBillListSectionProps = {
  rows: TollBillListRow[];
  currentUserRole: UserRole | null;
};

export function TollBillListSection({ rows, currentUserRole }: TollBillListSectionProps) {
  const router = useRouter();

  return <TollBillListTable rows={rows} currentUserRole={currentUserRole} onRowChanged={() => router.refresh()} />;
}
