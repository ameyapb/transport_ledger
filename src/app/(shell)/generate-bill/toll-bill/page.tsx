import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TollBillListSection } from "@/components/generate-bill/toll-bill-list-section";
import { getActiveTollBills } from "@/lib/supabase/queries/toll-bills";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { TOLL_BILL_LIST_NEW_BILL_LABEL, TOLL_BILL_LIST_PAGE_TITLE } from "@/lib/constants/toll-bill-list";

export default async function TollBillListPage() {
  const [rows, profile] = await Promise.all([getActiveTollBills(), getCurrentProfile()]);

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{TOLL_BILL_LIST_PAGE_TITLE}</h1>
        <Link href="/generate-bill/toll-bill/new">
          <Button>{TOLL_BILL_LIST_NEW_BILL_LABEL}</Button>
        </Link>
      </div>
      <TollBillListSection rows={rows} currentUserRole={profile?.role ?? null} />
    </div>
  );
}
