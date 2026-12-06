import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#fffaf3] p-6 text-[#510000]">
      <h1 className="text-3xl font-semibold">Todo</h1>
      <nav aria-label="Account" className="flex items-center gap-5">
        <Link href="/register" className="rounded-lg bg-[#510000] px-5 py-2 text-white">Get started</Link>
        <Link href="/login" className="font-semibold underline">Log in</Link>
      </nav>
    </main>
  );
}
