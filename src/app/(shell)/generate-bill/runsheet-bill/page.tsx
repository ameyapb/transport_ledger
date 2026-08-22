import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RunsheetBillListTable } from "@/components/generate-bill/runsheet-bill-list-table";
import { getActiveRunsheetBills } from "@/lib/supabase/queries/runsheet-bills";
import { RUNSHEET_BILL_LIST_NEW_BILL_LABEL, RUNSHEET_BILL_LIST_PAGE_TITLE } from "@/lib/constants/runsheet-bill-list";

export default async function RunsheetBillListPage() {
  const rows = await getActiveRunsheetBills();

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{RUNSHEET_BILL_LIST_PAGE_TITLE}</h1>
        <Link href="/generate-bill/runsheet-bill/new">
          <Button>{RUNSHEET_BILL_LIST_NEW_BILL_LABEL}</Button>
        </Link>
      </div>
      <RunsheetBillListTable rows={rows} />
    </div>
  );
}
