import Link from "next/link";
import { Card } from "@/components/ui/card";
import { ExportAllDataButton } from "@/components/generate-bill/export-all-data-button";
import {
  GENERATE_BILL_PAGE_TITLE,
  GENERATE_BILL_TILE_ALL_BILLS_TITLE,
  GENERATE_BILL_TILE_COMING_SOON_LABEL,
  GENERATE_BILL_TILE_MANUAL_TITLE,
  GENERATE_BILL_TILE_RUNSHEET_TITLE,
  GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE,
  GENERATE_BILL_TILE_TOLL_TITLE,
} from "@/lib/constants/generate-bill";

const DISABLED_TILE_TITLES = [GENERATE_BILL_TILE_MANUAL_TITLE, GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE];

export default function GenerateBillPage() {
  return (
    <div className="flex flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">{GENERATE_BILL_PAGE_TITLE}</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/generate-bill/runsheet-bill">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_RUNSHEET_TITLE}
          </Card>
        </Link>
        <Link href="/generate-bill/toll-bill">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_TOLL_TITLE}
          </Card>
        </Link>
        <Link href="/generate-bill/all-bills">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_ALL_BILLS_TITLE}
          </Card>
        </Link>
        <ExportAllDataButton />
        {DISABLED_TILE_TITLES.map((title) => (
          <Card
            key={title}
            aria-disabled="true"
            className="flex h-32 flex-col items-center justify-center gap-1 p-4 text-center font-medium text-muted-foreground opacity-60"
          >
            <span>{title}</span>
            <span className="text-xs">{GENERATE_BILL_TILE_COMING_SOON_LABEL}</span>
          </Card>
        ))}
      </div>
    </div>
  );
}
