"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchAccount, postAuth, SessionExpiredError } from "@/lib/auth-client";

export default function AccountPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetchAccount(controller.signal);
        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error();
        const account = (await response.json()) as { name: string };
        setName(account.name);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof SessionExpiredError) {
          router.replace("/login");
          return;
        }
        if (!controller.signal.aborted) setError("Unable to load your account. Please try again.");
      }
    }
    void load();
    return () => controller.abort();
  }, [router]);

  async function logout() {
    try {
      const response = await postAuth("logout");
      if (!response.ok) throw new Error();
      router.replace("/login");
    } catch {
      setError("Unable to log out. Please try again.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffaf3] p-6 text-[#510000]">
      <section className="w-full max-w-md rounded-2xl bg-white p-8">
        <h1 className="text-3xl font-semibold">Todo</h1>
        {name ? <p className="mt-4">Welcome, {name}.</p> : !error && <p role="status" className="mt-4">Loading account…</p>}
        {error && <p role="alert" className="mt-4">{error}</p>}
        {name && <button type="button" onClick={logout}
          className="mt-5 rounded-lg bg-[#510000] px-4 py-2 text-white">Log out</button>}
      </section>
    </main>
  );
}
