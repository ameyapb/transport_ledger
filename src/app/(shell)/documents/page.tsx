import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";
import { DocumentsPageClient } from "@/components/documents/documents-page-client";

const DOC_CELL_EDIT_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export default async function DocumentsPage() {
  const [{ partitions, warnDays }, profile] = await Promise.all([
    getDocPartitionsWithData(),
    getCurrentProfile(),
  ]);

  const editable = hasRole(profile, DOC_CELL_EDIT_ALLOWED_ROLES);
  const isAdmin = hasRole(profile, [USER_ROLE_ADMIN]);

  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Documents</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Track expiry and renewal dates for vehicle documents, insurance, and other business records
        </p>
      </div>
      <DocumentsPageClient partitions={partitions} warnDays={warnDays} editable={editable} isAdmin={isAdmin} />
    </div>
  );
}
