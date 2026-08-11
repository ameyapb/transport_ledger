import Link from "next/link";
import { Settings } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants/nav";
import { Toaster } from "@/components/ui/sonner";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between border-b px-8 py-4">
        <nav className="flex gap-6">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-medium hover:text-primary">
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/settings" aria-label="Settings" className="text-muted-foreground hover:text-primary">
          <Settings className="size-5" />
        </Link>
      </header>
      <main className="flex-1">{children}</main>
      <Toaster />
    </div>
  );
}
