import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { getEntryFormLookups } from "@/lib/supabase/queries/entry-form-lookups";
import { getActiveStatementOfBillRows } from "@/lib/supabase/queries/statement-of-bills";
import { EntriesPageClient } from "./entries-page-client";

export default async function EntriesPage() {
  const supabase = await createSupabaseServerClient();
  const { data: shipments } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("date_of_loading", { ascending: false });

  const [{ lookups, lastEnteredBy }, currentProfile, statementOfBillRows] = await Promise.all([
    getEntryFormLookups(),
    getCurrentProfile(),
    getActiveStatementOfBillRows(),
  ]);

  return (
    <EntriesPageClient
      initialShipments={shipments ?? []}
      lookups={lookups}
      lastEnteredBy={lastEnteredBy}
      currentUserRole={currentProfile?.role ?? null}
      statementOfBillRows={statementOfBillRows}
    />
  );
}
