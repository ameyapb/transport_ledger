import { Sidebar } from "@/components/shell/sidebar";
import { BrandStrip } from "@/components/shell/brand-strip";
import { DocumentAlertBanner } from "@/components/shell/document-alert-banner";
import { Toaster } from "@/components/ui/sonner";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";
import { getTrashedItems } from "@/lib/supabase/queries/trash";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const [profile, { partitions, warnDays }, trashedItems] = await Promise.all([
    getCurrentProfile(),
    getDocPartitionsWithData(),
    getTrashedItems(),
  ]);
  const { expiredCount, warningCount } = computeDocumentAlertCounts(partitions, warnDays);

  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar
        currentUserRole={profile?.role ?? null}
        documentAlertCount={expiredCount + warningCount}
        trashCount={trashedItems.length}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <BrandStrip />
        <DocumentAlertBanner expiredCount={expiredCount} warningCount={warningCount} warnDays={warnDays} />
        <div className="min-w-0 flex-1">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
