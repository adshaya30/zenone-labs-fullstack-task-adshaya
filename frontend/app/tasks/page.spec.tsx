// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TasksPage from "./page";
import { fetchAccount, postAuth } from "@/lib/auth-client";
import { createTask, deleteTask, listTasks, TaskApiError, updateTask } from "@/lib/task-api";
import type { Task, TaskInput } from "@/lib/tasks";

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

vi.mock("@/lib/auth-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-client")>();
  return {
    ...actual,
    fetchAccount: vi.fn(),
    postAuth: vi.fn(),
  };
});

vi.mock("@/lib/task-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/task-api")>();
  return {
    ...actual,
    createTask: vi.fn(),
    deleteTask: vi.fn(),
    listTasks: vi.fn(),
    updateTask: vi.fn(),
  };
});

const tasks: Task[] = Array.from({ length: 11 }, (_, index) => ({
  id: index + 1,
  title: `Task ${index + 1}`,
  description: `Description ${index + 1}`,
  status: index === 10 ? "COMPLETED" : index % 2 === 0 ? "TODO" : "IN_PROGRESS",
  dueDate: `2026-12-${String(index + 1).padStart(2, "0")}`,
}));

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchAccount).mockResolvedValue(jsonResponse({ name: "Ada" }));
  vi.mocked(postAuth).mockResolvedValue(new Response(null, { status: 204 }));
  vi.mocked(listTasks).mockResolvedValue(tasks);
  vi.mocked(createTask).mockImplementation(async (input: TaskInput) => ({
    ...input,
    id: 20,
  }));
  vi.mocked(updateTask).mockImplementation(async (id: number, input: TaskInput) => ({
    ...input,
    id,
  }));
  vi.mocked(deleteTask).mockResolvedValue(undefined);
});

describe("My Tasks dashboard", () => {
  it("searches and filters all 11 tasks before pagination in both views", async () => {
    render(<TasksPage />);

    await screen.findByRole("article", { name: "Task Task 1" });
    expect(screen.getAllByRole("article")).toHaveLength(10);
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("article", { name: "Task Task 11" });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("Page 2 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(await screen.findByRole("listitem", { name: "Task Task 11" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Page 2 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Card view" }));
    expect(screen.getAllByRole("article")).toHaveLength(10);
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("Search tasks"), { target: { value: "dEsCrIpTiOn 11" } });
    expect(await screen.findByRole("article", { name: "Task Task 11" })).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Completed" }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect((screen.getByLabelText("Status for Task 11") as HTMLSelectElement).value).toBe("COMPLETED");
  });

  it("creates, edits, changes status, confirms, and deletes tasks without reloading", async () => {
    vi.mocked(listTasks).mockResolvedValue([]);
    render(<TasksPage />);

    await screen.findByText("No tasks yet");
    fireEvent.click(screen.getByRole("button", { name: "+ New Task" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Created task" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Initial details" } });
    fireEvent.change(screen.getByLabelText("Due Date"), { target: { value: "2026-12-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Task" }));

    expect(await screen.findByRole("article", { name: "Task Created task" })).toBeTruthy();
    expect(createTask).toHaveBeenCalledWith({
      title: "Created task",
      description: "Initial details",
      status: "TODO",
      dueDate: "2026-12-20",
    });

    fireEvent.click(screen.getByRole("button", { name: "Edit Created task" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Created task");
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated task" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByRole("article", { name: "Task Updated task" })).toBeTruthy();
    expect(updateTask).toHaveBeenCalledWith(20, expect.objectContaining({ title: "Updated task" }));

    fireEvent.change(screen.getByLabelText("Status for Updated task"), {
      target: { value: "IN_PROGRESS" },
    });
    await waitFor(() => {
      expect((screen.getByLabelText("Status for Updated task") as HTMLSelectElement).value).toBe("IN_PROGRESS");
    });
    expect(updateTask).toHaveBeenLastCalledWith(20, expect.objectContaining({
      title: "Updated task",
      description: "Initial details",
      dueDate: "2026-12-20",
      status: "IN_PROGRESS",
    }));

    const confirmation = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete Updated task" }));
    expect(confirmation).toHaveBeenCalledOnce();
    expect(deleteTask).not.toHaveBeenCalled();

    confirmation.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete Updated task" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Task Updated task" })).toBeNull());
    expect(deleteTask).toHaveBeenCalledWith(20);
  });

  it("keeps the previous status and shows an error when a status update fails", async () => {
    vi.mocked(listTasks).mockResolvedValue([tasks[0]]);
    vi.mocked(updateTask).mockRejectedValue(new Error("network error"));
    render(<TasksPage />);

    await screen.findByRole("article", { name: "Task Task 1" });
    const status = screen.getByLabelText("Status for Task 1");
    fireEvent.change(status, { target: { value: "COMPLETED" } });

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Unable to update the task status. Please try again.",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect((status as HTMLSelectElement).value).toBe("TODO");
  });

  it("shows task-not-found as a dismissible popup and keeps the task visible", async () => {
    vi.mocked(listTasks).mockResolvedValue([tasks[0]]);
    vi.mocked(deleteTask).mockRejectedValue(new TaskApiError("Task not found"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<TasksPage />);

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Task 1" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Task not found");
    expect(screen.getByRole("article", { name: "Task Task 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("moves back to the last available page when deleting its final task", async () => {
    const confirmation = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<TasksPage />);

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("article", { name: "Task Task 11" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Task 11" }));

    expect(await screen.findByText("Page 1 of 1")).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Task Task 11" })).toBeNull();
    expect(confirmation).toHaveBeenCalledOnce();
    expect(deleteTask).toHaveBeenCalledWith(11);
  });

  it("shows field errors and blocks invalid form submissions", async () => {
    vi.mocked(listTasks).mockResolvedValue([]);
    render(<TasksPage />);

    await screen.findByText("No tasks yet");
    fireEvent.click(screen.getByRole("button", { name: "+ New Task" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Task" }));

    expect(await screen.findByText("Enter a task title.")).toBeTruthy();
    expect(screen.getByText("Choose a due date.")).toBeTruthy();
    expect(createTask).not.toHaveBeenCalled();
  });
});
