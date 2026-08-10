import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-2xl font-semibold">Manifest Ledger</h1>
      <Link href="/style-guide" className="text-primary underline">
        View style guide
      </Link>
    </div>
  );
}
