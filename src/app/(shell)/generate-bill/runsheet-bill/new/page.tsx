import { redirect } from "next/navigation";
import { RunsheetBillForm } from "@/components/generate-bill/runsheet-bill-form";
import { getActiveBillOptionPools } from "@/lib/supabase/queries/bill-option-pools";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { DEFAULT_AUTHENTICATED_PATH, USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";

const RUNSHEET_BILL_CREATE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export default async function NewRunsheetBillPage() {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, RUNSHEET_BILL_CREATE_ALLOWED_ROLES)) {
    redirect(DEFAULT_AUTHENTICATED_PATH);
  }

  const optionPools = await getActiveBillOptionPools();

  return (
    <div className="p-8">
      <RunsheetBillForm mode="create" optionPools={optionPools} />
    </div>
  );
}
