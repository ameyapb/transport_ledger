import { Sidebar } from "@/components/shell/sidebar";
import { BrandStrip } from "@/components/shell/brand-strip";
import { Toaster } from "@/components/ui/sonner";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();

  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar currentUserRole={profile?.role ?? null} />
      <main className="flex min-w-0 flex-1 flex-col">
        <BrandStrip />
        <div className="min-w-0 flex-1">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
