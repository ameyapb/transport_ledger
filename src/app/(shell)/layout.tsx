import { Sidebar } from "@/components/shell/sidebar";
import { BrandStrip } from "@/components/shell/brand-strip";
import { Toaster } from "@/components/ui/sonner";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        <BrandStrip />
        <div className="min-w-0 flex-1">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
