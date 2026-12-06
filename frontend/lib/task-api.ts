import { fetchWithRefresh } from "@/lib/auth-client";
import type { Task, TaskInput } from "@/lib/tasks";

export type TaskField = keyof TaskInput;

export class TaskApiError extends Error {
  readonly fieldErrors: Partial<Record<TaskField, string>>;

  constructor(message: string, fieldErrors: Partial<Record<TaskField, string>> = {}) {
    super(message);
    this.name = "TaskApiError";
    this.fieldErrors = fieldErrors;
  }
}

async function csrfToken() {
  const response = await fetch("/api/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new TaskApiError("Unable to verify your session. Please try again.");
  const result = await response.json() as { token?: string };
  if (!result.token) throw new TaskApiError("Unable to verify your session. Please try again.");
  return result.token;
}

async function send(path: string, method: string, data?: TaskInput, signal?: AbortSignal) {
  const headers = new Headers();
  if (data) {
    headers.set("Content-Type", "application/json");
    headers.set("X-XSRF-TOKEN", await csrfToken());
  }

  const response = await fetchWithRefresh(path, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    signal,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as {
      message?: string;
      fieldErrors?: Partial<Record<TaskField, string>>;
    } | null;
    throw new TaskApiError(
      result?.message || "Unable to save your task. Please try again.",
      result?.fieldErrors,
    );
  }
  return response;
}

export async function listTasks(signal?: AbortSignal): Promise<Task[]> {
  const response = await send("/api/tasks", "GET", undefined, signal);
  return response.json() as Promise<Task[]>;
}

export async function createTask(input: TaskInput): Promise<Task> {
  const response = await send("/api/tasks", "POST", input);
  return response.json() as Promise<Task>;
}

export async function updateTask(id: number, input: TaskInput): Promise<Task> {
  const response = await send("/api/tasks/" + id, "PUT", input);
  return response.json() as Promise<Task>;
}

export async function deleteTask(id: number) {
  await send("/api/tasks/" + id, "DELETE");
}
