import { notFound } from "next/navigation";
import { TollBillForm } from "@/components/generate-bill/toll-bill-form";
import { getActiveBillOptionPools } from "@/lib/supabase/queries/bill-option-pools";
import { getTollBillById } from "@/lib/supabase/queries/toll-bill-by-id";

type EditTollBillPageProps = { params: Promise<{ id: string }> };

export default async function EditTollBillPage({ params }: EditTollBillPageProps) {
  const { id } = await params;
  const [optionPools, bill] = await Promise.all([getActiveBillOptionPools(), getTollBillById(id)]);

  if (!bill) notFound();

  return (
    <div className="p-8">
      <TollBillForm mode="edit" billId={id} initialBill={bill} optionPools={optionPools} />
    </div>
  );
}
