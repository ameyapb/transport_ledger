import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RunsheetBillListSection } from "@/components/generate-bill/runsheet-bill-list-section";
import { getActiveRunsheetBills } from "@/lib/supabase/queries/runsheet-bills";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { RUNSHEET_BILL_LIST_NEW_BILL_LABEL, RUNSHEET_BILL_LIST_PAGE_TITLE } from "@/lib/constants/runsheet-bill-list";

const RUNSHEET_BILL_CREATE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export default async function RunsheetBillListPage() {
  const [rows, profile] = await Promise.all([getActiveRunsheetBills(), getCurrentProfile()]);
  const canCreateRunsheetBill = hasRole(profile, RUNSHEET_BILL_CREATE_ALLOWED_ROLES);

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{RUNSHEET_BILL_LIST_PAGE_TITLE}</h1>
        {canCreateRunsheetBill && (
          <Link href="/generate-bill/runsheet-bill/new">
            <Button>{RUNSHEET_BILL_LIST_NEW_BILL_LABEL}</Button>
          </Link>
        )}
      </div>
      <RunsheetBillListSection rows={rows} currentUserRole={profile?.role ?? null} />
    </div>
  );
}
