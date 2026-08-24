import { AllBillsListSection } from "@/components/generate-bill/all-bills-list-section";
import { getActiveAllBillsRows } from "@/lib/supabase/queries/all-bills";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { ALL_BILLS_PAGE_TITLE } from "@/lib/constants/generate-bill";

export default async function AllBillsPage() {
  const [rows, profile] = await Promise.all([getActiveAllBillsRows(), getCurrentProfile()]);

  return (
    <div className="flex flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">{ALL_BILLS_PAGE_TITLE}</h1>
      <AllBillsListSection rows={rows} currentUserRole={profile?.role ?? null} />
    </div>
  );
}
