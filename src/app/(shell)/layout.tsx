import { Sidebar } from "@/components/shell/sidebar";
import { Toaster } from "@/components/ui/sonner";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar />
      <main className="min-w-0 flex-1">{children}</main>
      <Toaster />
    </div>
  );
}
