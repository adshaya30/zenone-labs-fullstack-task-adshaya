export async function postAuth(action: "login" | "register" | "logout" | "refresh", data?: Record<string, string>) {
  const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
  if (!csrfResponse.ok) throw new Error("Unable to connect. Please try again.");
  const { token } = (await csrfResponse.json()) as { token: string };
  return fetch("/api/auth/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": token },
    body: data ? JSON.stringify(data) : undefined,
  });
}

let refreshInProgress: Promise<Response> | undefined;

export async function fetchAccount(signal: AbortSignal) {
  const path = "/api/auth/me";
  const response = await fetch(path, { signal, cache: "no-store" });
  if (response.status !== 401) return response;

  refreshInProgress ??= postAuth("refresh").finally(() => {
    refreshInProgress = undefined;
  });
  const refreshed = await refreshInProgress;
  if (!refreshed.ok) return refreshed;

  return fetch(path, { signal, cache: "no-store" });
}
