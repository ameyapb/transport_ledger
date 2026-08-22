import { TollBillForm } from "@/components/generate-bill/toll-bill-form";
import { getActiveBillOptionPools } from "@/lib/supabase/queries/bill-option-pools";

export default async function NewTollBillPage() {
  const optionPools = await getActiveBillOptionPools();

  return (
    <div className="p-8">
      <TollBillForm mode="create" optionPools={optionPools} />
    </div>
  );
}
