"use client";

import { usePathname } from "next/navigation";
import { getPageTitle } from "@/lib/constants/nav";

export function BrandStrip() {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);

  return (
    <div className="flex items-baseline gap-3.5 border-b border-border bg-sidebar px-6.5 py-2.5">
      <span className="text-[13px] font-bold tracking-[0.06em]">MANIFEST</span>
      <span className="rounded-sm bg-sidebar-primary px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-sidebar-primary-foreground">
        LEDGER
      </span>
      {pageTitle && (
        <>
          <span className="h-3.5 w-px self-center bg-border-strong" aria-hidden="true" />
          <span className="font-mono text-[10.5px] tracking-wider text-muted-foreground uppercase">
            {pageTitle}
          </span>
        </>
      )}
    </div>
  );
}
