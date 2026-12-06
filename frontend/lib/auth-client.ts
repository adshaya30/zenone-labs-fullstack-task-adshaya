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

export class SessionExpiredError extends Error {
  constructor() {
    super("Your session has expired. Please log in again.");
    this.name = "SessionExpiredError";
  }
}

export async function fetchWithRefresh(path: string, init: RequestInit = {}) {
  const options = { ...init, cache: "no-store" as const };
  const response = await fetch(path, options);
  if (response.status !== 401) return response;

  if (init.signal?.aborted) return response;
  refreshInProgress ??= postAuth("refresh").finally(() => {
    refreshInProgress = undefined;
  });
  let refreshed: Response;
  try {
    refreshed = await refreshInProgress;
  } catch {
    throw new SessionExpiredError();
  }
  if (!refreshed.ok) throw new SessionExpiredError();

  const retry = await fetch(path, options);
  if (retry.status === 401) throw new SessionExpiredError();
  return retry;
}

export function fetchAccount(signal?: AbortSignal) {
  return fetchWithRefresh("/api/auth/me", { signal });
}
