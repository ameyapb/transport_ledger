import { notFound } from "next/navigation";
import { RunsheetBillPrintView } from "@/components/generate-bill/runsheet-bill-print-view";
import { RunsheetBillPrintToolbar } from "@/components/generate-bill/runsheet-bill-print-toolbar";
import { getRunsheetBillById } from "@/lib/supabase/queries/runsheet-bill-by-id";

type PrintRunsheetBillPageProps = { params: Promise<{ id: string }> };

export default async function PrintRunsheetBillPage({ params }: PrintRunsheetBillPageProps) {
  const { id } = await params;
  const bill = await getRunsheetBillById(id);

  if (!bill) notFound();

  return (
    <div className="flex flex-col gap-4 p-8">
      <RunsheetBillPrintToolbar record={bill} />
      <RunsheetBillPrintView record={bill} />
    </div>
  );
}
