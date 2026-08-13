import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { DEFAULT_AUTHENTICATED_PATH, USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { getConfigListWithIds } from "@/lib/supabase/queries/config-lists";
import { DRIVERS_TABLE, LOADING_PARTY_NAMES_TABLE, PRODUCTS_TABLE } from "@/lib/constants/shipment";
import { SettingsPageClient } from "@/components/settings/settings-page-client";

export default async function SettingsPage() {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    redirect(DEFAULT_AUTHENTICATED_PATH);
  }

  const [products, loadingPartyNames, drivers] = await Promise.all([
    getConfigListWithIds(PRODUCTS_TABLE),
    getConfigListWithIds(LOADING_PARTY_NAMES_TABLE),
    getConfigListWithIds(DRIVERS_TABLE),
  ]);

  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Manage the controlled vocabularies used across Daily Loading entries
        </p>
      </div>
      <SettingsPageClient
        products={products}
        loadingPartyNames={loadingPartyNames}
        drivers={drivers}
        canManage
      />
    </div>
  );
}
