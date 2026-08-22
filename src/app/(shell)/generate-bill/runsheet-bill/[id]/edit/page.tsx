import { notFound } from "next/navigation";
import { RunsheetBillForm } from "@/components/generate-bill/runsheet-bill-form";
import { getActiveBillOptionPools } from "@/lib/supabase/queries/bill-option-pools";
import { getRunsheetBillById } from "@/lib/supabase/queries/runsheet-bill-by-id";

type EditRunsheetBillPageProps = { params: Promise<{ id: string }> };

export default async function EditRunsheetBillPage({ params }: EditRunsheetBillPageProps) {
  const { id } = await params;
  const [optionPools, bill] = await Promise.all([getActiveBillOptionPools(), getRunsheetBillById(id)]);

  if (!bill) notFound();

  return (
    <div className="p-8">
      <RunsheetBillForm mode="edit" billId={id} initialBill={bill} optionPools={optionPools} />
    </div>
  );
}
