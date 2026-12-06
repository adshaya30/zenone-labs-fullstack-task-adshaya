"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchAccount, postAuth, SessionExpiredError } from "@/lib/auth-client";

export default function AdminPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function checkRole() {
      try {
        const response = await fetchAccount(controller.signal);
        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Unable to load account.");

        const account = (await response.json()) as { role?: string };
        if (controller.signal.aborted) return;
        if (account.role !== "ADMIN") {
          router.replace("/tasks");
          return;
        }
        setIsAdmin(true);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof SessionExpiredError) {
          router.replace("/login");
          return;
        }
        setError("Unable to load your account. Please try again.");
      }
    }

    void checkRole();
    return () => controller.abort();
  }, [router]);

  async function logout() {
    try {
      const response = await postAuth("logout");
      if (!response.ok) throw new Error("Unable to log out.");
      router.replace("/login");
    } catch {
      setError("Unable to log out. Please try again.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#e3cbbf] p-6 text-[#510000]">
      <section className="w-full max-w-md rounded-2xl bg-white p-8">
        {isAdmin && (
          <>
            <h1 className="text-3xl font-semibold">Admin dashboard</h1>
            <p className="mt-3 text-lg">Coming soon</p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link href="/tasks" className="rounded-lg bg-[#510000] px-4 py-2 text-white">
                My tasks
              </Link>
              <button type="button" className="px-4 py-2 font-medium" onClick={logout}>
                Log out
              </button>
            </div>
          </>
        )}
        {!isAdmin && !error && <p role="status">Checking access…</p>}
        {error && <p className="mt-4" role="alert">{error}</p>}
      </section>
    </main>
  );
}
