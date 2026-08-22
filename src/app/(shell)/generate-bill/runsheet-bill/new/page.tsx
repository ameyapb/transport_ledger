import { RunsheetBillForm } from "@/components/generate-bill/runsheet-bill-form";
import { getActiveBillOptionPools } from "@/lib/supabase/queries/bill-option-pools";

export default async function NewRunsheetBillPage() {
  const optionPools = await getActiveBillOptionPools();

  return (
    <div className="p-8">
      <RunsheetBillForm mode="create" optionPools={optionPools} />
    </div>
  );
}
