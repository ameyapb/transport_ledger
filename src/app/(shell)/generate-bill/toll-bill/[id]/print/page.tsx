import { notFound } from "next/navigation";
import { TollBillPrintView } from "@/components/generate-bill/toll-bill-print-view";
import { TollBillPrintToolbar } from "@/components/generate-bill/toll-bill-print-toolbar";
import { getTollBillById } from "@/lib/supabase/queries/toll-bill-by-id";

type PrintTollBillPageProps = { params: Promise<{ id: string }> };

export default async function PrintTollBillPage({ params }: PrintTollBillPageProps) {
  const { id } = await params;
  const bill = await getTollBillById(id);

  if (!bill) notFound();

  return (
    <div className="flex flex-col gap-4 p-8">
      <TollBillPrintToolbar record={bill} />
      <TollBillPrintView record={bill} />
    </div>
  );
}
