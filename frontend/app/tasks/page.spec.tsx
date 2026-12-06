// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TasksPage from "./page";
import { fetchAccount, postAuth } from "@/lib/auth-client";
import { createTask, deleteTask, listTasks, TaskApiError, updateTask } from "@/lib/task-api";
import type { Task, TaskInput } from "@/lib/tasks";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
let queryClient: QueryClient | undefined;

function renderTasksPage(client?: QueryClient) {
  queryClient = client ?? new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <TasksPage />
    </QueryClientProvider>,
  );
}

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
  queryClient?.clear();
  queryClient = undefined;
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
  it("shows task skeletons while the task query is loading", async () => {
    let resolveTasks!: (result: Task[]) => void;
    vi.mocked(listTasks).mockImplementation(() => new Promise((resolve) => {
      resolveTasks = resolve;
    }));
    renderTasksPage();

    expect(await screen.findByRole("status", { name: "Loading tasks" })).toBeTruthy();
    expect(screen.getAllByTestId("task-skeleton")).toHaveLength(6);

    resolveTasks([]);
    expect(await screen.findByText("No tasks yet")).toBeTruthy();
  });

  it("reuses cached task data while it is fresh", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    const firstRender = renderTasksPage(client);
    await screen.findByRole("article", { name: "Task Task 1" });
    firstRender.unmount();

    renderTasksPage(client);
    expect(await screen.findByRole("article", { name: "Task Task 1" })).toBeTruthy();
    expect(fetchAccount).toHaveBeenCalledOnce();
    expect(listTasks).toHaveBeenCalledOnce();
  });

  it("places New Task beside the view toggle and away from Log out", async () => {
    vi.mocked(listTasks).mockResolvedValue([]);
    renderTasksPage();

    await screen.findByText("No tasks yet");
    const newTaskButton = screen.getByRole("button", { name: "+ New Task" });
    const viewToggle = screen.getByRole("group", { name: "Task view" });
    const logoutButton = screen.getByRole("button", { name: "Log out" });

    expect(newTaskButton.parentElement).toBe(viewToggle.parentElement);
    expect(newTaskButton.parentElement).not.toBe(logoutButton.parentElement);
  });

  it("renders a magnifying-glass icon in the task search field", () => {
    renderTasksPage();

    const searchBox = screen.getByRole("searchbox", { name: "Search tasks" });
    expect(searchBox.parentElement?.querySelector("svg")).toBeTruthy();
  });

  it("searches and filters all 11 tasks before pagination in both views", async () => {
    renderTasksPage();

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
    const listTask = screen.getByRole("listitem", { name: "Task Task 11" });
    expect(listTask.querySelector("select")).toBeNull();
    expect(listTask.querySelector("time svg")).toBeTruthy();
    expect(listTask.querySelector("h2")?.parentElement?.querySelector('[aria-label="Delete Task 11"]')).toBeTruthy();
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
    const completedTask = screen.getByRole("article", { name: "Task Task 11" });
    expect(completedTask.textContent).toContain("Completed");
    expect(completedTask.querySelector("select")).toBeNull();
    expect(completedTask.querySelector("time svg")).toBeTruthy();
    expect(
      completedTask.querySelector("h2")?.parentElement?.querySelector('[aria-label="Edit Task 11"]'),
    ).toBeTruthy();
  });

  it.each(["card", "list"] as const)("advances all statuses through the action button in %s view", async (view) => {
    vi.mocked(listTasks).mockResolvedValue([{ ...tasks[0], status: "TODO" }]);
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    if (view === "list") fireEvent.click(screen.getByRole("button", { name: "List view" }));

    const taskContainer = () => view === "card"
      ? screen.getByRole("article", { name: "Task Task 1" })
      : screen.getByRole("listitem", { name: "Task Task 1" });
    const transitions = [
      { action: "Start task", status: "In Progress", success: "Task moved to In Progress.", value: "IN_PROGRESS" },
      { action: "Mark complete", status: "Completed", success: "Task marked as completed.", value: "COMPLETED" },
      { action: "Reopen", status: "To Do", success: "Task reopened.", value: "TODO" },
    ] as const;

    for (const [index, transition] of transitions.entries()) {
      const task = taskContainer();
      fireEvent.click(within(task).getByRole("button", { name: transition.action }));
      expect(await within(task).findByText(transition.status)).toBeTruthy();
      await waitFor(() => expect(screen.getByRole("status").textContent).toContain(transition.success));
      expect(updateTask).toHaveBeenNthCalledWith(index + 1, 1, {
        title: "Task 1",
        description: "Description 1",
        dueDate: "2026-12-01",
        status: transition.value,
      });
    }
  });

  it("removes a task from the active status filter after a successful transition", async () => {
    vi.mocked(listTasks).mockResolvedValue([{ ...tasks[0], status: "TODO" }]);
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "To Do" }));
    fireEvent.click(screen.getByRole("button", { name: "Start task" }));

    expect(await screen.findByText("No matching tasks")).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Task Task 1" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Task moved to In Progress."));
  });

  it("omits a description placeholder when a task has no description", async () => {
    vi.mocked(listTasks).mockResolvedValue([{ ...tasks[0], description: "" }]);
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    expect(screen.queryByText("No description provided.")).toBeNull();
    expect(screen.queryByText("Description 1")).toBeNull();
  });

  it.each(["card", "list"] as const)("keeps the previous status and disables the action while an update is pending in %s view", async (view) => {
    let rejectUpdate!: (error: Error) => void;
    vi.mocked(listTasks).mockResolvedValue([{ ...tasks[0], status: "TODO" }]);
    vi.mocked(updateTask).mockImplementation(() => new Promise<Task>((_, reject) => {
      rejectUpdate = reject;
    }));
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    if (view === "list") fireEvent.click(screen.getByRole("button", { name: "List view" }));
    const task = view === "card"
      ? screen.getByRole("article", { name: "Task Task 1" })
      : screen.getByRole("listitem", { name: "Task Task 1" });
    const startButton = within(task).getByRole("button", { name: "Start task" }) as HTMLButtonElement;
    fireEvent.click(startButton);
    expect(startButton.disabled).toBe(true);

    await waitFor(() => expect(rejectUpdate).toBeTypeOf("function"));
    rejectUpdate(new Error("network error"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Unable to update the task status. Please try again.",
    );
    expect(task.textContent).toContain("To Do");
    await waitFor(() => expect(startButton.disabled).toBe(false));
  });

  it("creates, edits, changes status through the form, confirms, and deletes tasks without reloading", async () => {
    vi.mocked(listTasks).mockResolvedValue([]);
    renderTasksPage();

    await screen.findByText("No tasks yet");
    fireEvent.click(screen.getByRole("button", { name: "+ New Task" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Created task" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Initial details" } });
    fireEvent.change(screen.getByLabelText("Due Date"), { target: { value: "2026-12-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Task" }));

    expect(await screen.findByRole("article", { name: "Task Created task" })).toBeTruthy();
    expect((await screen.findByRole("status")).textContent).toContain("New task created successfully.");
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
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Task updated successfully."));
    expect(updateTask).toHaveBeenCalledWith(20, expect.objectContaining({ title: "Updated task" }));

    fireEvent.click(screen.getByRole("button", { name: "Edit Updated task" }));
    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "IN_PROGRESS" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(
      screen.getByRole("article", { name: "Task Updated task" }).textContent,
    ).toContain("In Progress"));
    expect(updateTask).toHaveBeenLastCalledWith(20, expect.objectContaining({
      title: "Updated task",
      description: "Initial details",
      dueDate: "2026-12-20",
      status: "IN_PROGRESS",
    }));

    fireEvent.click(screen.getByRole("button", { name: "Delete Updated task" }));
    const confirmation = await screen.findByRole("alertdialog", { name: "Delete task?" });
    expect(confirmation.textContent).toContain('Delete "Updated task"? This cannot be undone.');
    fireEvent.click(within(confirmation).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(deleteTask).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete Updated task" }));
    await screen.findByRole("alertdialog", { name: "Delete task?" });
    fireEvent.click(screen.getByRole("button", { name: "Delete task" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Task Updated task" })).toBeNull());
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Task deleted successfully."));
    expect(deleteTask).toHaveBeenCalledWith(20);
  });

  it("keeps the previous status and shows an error when saving a status change fails", async () => {
    vi.mocked(listTasks).mockResolvedValue([tasks[0]]);
    vi.mocked(updateTask).mockRejectedValue(new Error("network error"));
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "Edit Task 1" }));
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "COMPLETED" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Unable to save your task. Please try again.",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    const taskCard = screen.getByRole("article", { name: "Task Task 1" });
    expect(taskCard.textContent).toContain("To Do");
    expect(taskCard.querySelector("select")).toBeNull();
  });

  it("shows task-not-found as a dismissible popup and keeps the task visible", async () => {
    vi.mocked(listTasks).mockResolvedValue([tasks[0]]);
    vi.mocked(deleteTask).mockRejectedValue(new TaskApiError("Task not found"));
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Task 1" }));
    await screen.findByRole("alertdialog", { name: "Delete task?" });
    fireEvent.click(screen.getByRole("button", { name: "Delete task" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Task not found");
    expect(screen.getByRole("article", { name: "Task Task 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("moves back to the last available page when deleting its final task", async () => {
    renderTasksPage();

    await screen.findByRole("article", { name: "Task Task 1" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("article", { name: "Task Task 11" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Task 11" }));
    await screen.findByRole("alertdialog", { name: "Delete task?" });
    fireEvent.click(screen.getByRole("button", { name: "Delete task" }));

    expect(await screen.findByText("Page 1 of 1")).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Task Task 11" })).toBeNull();
    expect(deleteTask).toHaveBeenCalledWith(11);
  });

  it("shows field errors and blocks invalid form submissions", async () => {
    vi.mocked(listTasks).mockResolvedValue([]);
    renderTasksPage();

    await screen.findByText("No tasks yet");
    fireEvent.click(screen.getByRole("button", { name: "+ New Task" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Task" }));

    expect(await screen.findByText("Enter a task title.")).toBeTruthy();
    expect(screen.getByText("Choose a due date.")).toBeTruthy();
    expect(createTask).not.toHaveBeenCalled();
  });
});
