"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import TaskForm from "./TaskForm";
import ActionToast from "@/components/ActionToast";
import { fetchAccount, postAuth, SessionExpiredError } from "@/lib/auth-client";
import { createTask, deleteTask, listTasks, TaskApiError, updateTask } from "@/lib/task-api";
import {
  filterTasks,
  orderTasks,
  pageCountFor,
  taskStatuses,
  tasksForPage,
  type Task,
  type TaskFilter,
  type TaskInput,
  type TaskStatus,
} from "@/lib/tasks";
import styles from "./tasks.module.css";

const pageSize = 10;
const filters: { value: TaskFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  ...taskStatuses,
];

type View = "card" | "list";

function formattedDate(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function TaskStatusSelect({
  task,
  disabled,
  onChange,
}: {
  task: Task;
  disabled: boolean;
  onChange: (status: TaskStatus) => void;
}) {
  return (
    <select
      className={styles.statusSelect}
      aria-label={`Status for ${task.title}`}
      value={task.status}
      disabled={disabled}
      onChange={(event) => {
        const status = taskStatuses.find((item) => item.value === event.target.value)?.value;
        if (status) onChange(status);
      }}
    >
      {taskStatuses.map((status) => (
        <option key={status.value} value={status.value}>{status.label}</option>
      ))}
    </select>
  );
}

function TaskActions({
  task,
  busy,
  onEdit,
  onDelete,
}: {
  task: Task;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className={styles.cardActions}>
      <button type="button" className={styles.editButton} disabled={busy}
        aria-label={`Edit ${task.title}`} onClick={onEdit}>
        Edit
      </button>
      <button type="button" className={styles.deleteButton} disabled={busy}
        aria-label={`Delete ${task.title}`} onClick={onDelete}>
        Delete
      </button>
    </div>
  );
}

function TaskCard({
  task,
  busy,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  task: Task;
  busy: boolean;
  onStatusChange: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className={styles.card} aria-label={`Task ${task.title}`}>
      <h2 className={styles.taskTitle}>{task.title}</h2>
      <p className={styles.description}>{task.description || "No description provided."}</p>
      <div className={styles.cardBottom}>
        <div className={styles.taskMeta}>
          <TaskStatusSelect task={task} disabled={busy} onChange={onStatusChange} />
          <time dateTime={task.dueDate}>Due {formattedDate(task.dueDate)}</time>
        </div>
        <TaskActions task={task} busy={busy} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </article>
  );
}

function TaskRow({
  task,
  busy,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  task: Task;
  busy: boolean;
  onStatusChange: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className={styles.listRow} role="listitem" aria-label={`Task ${task.title}`}>
      <div className={styles.listMain}>
        <h2 className={styles.taskTitle}>{task.title}</h2>
        <p className={styles.description}>{task.description || "No description provided."}</p>
      </div>
      <div className={styles.listStatus}>
        <TaskStatusSelect task={task} disabled={busy} onChange={onStatusChange} />
      </div>
      <time className={styles.listDue} dateTime={task.dueDate}>Due {formattedDate(task.dueDate)}</time>
      <div className={styles.rowActions}>
        <TaskActions task={task} busy={busy} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </div>
  );
}

export default function TasksPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [accountName, setAccountName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadErrorDismissed, setLoadErrorDismissed] = useState(false);
  const [actionError, setActionError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [view, setView] = useState<View>("card");
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<number>>(new Set());

  const filteredTasks = useMemo(
    () => filterTasks(tasks, search, statusFilter),
    [tasks, search, statusFilter],
  );
  const pageCount = pageCountFor(filteredTasks, pageSize);
  const page = Math.min(currentPage, pageCount);
  const visibleTasks = tasksForPage(filteredTasks, page, pageSize);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setIsLoading(true);
      setLoadError("");
      try {
        const accountResponse = await fetchAccount(controller.signal);
        if (accountResponse.status === 401 || accountResponse.status === 403) {
          router.replace("/login");
          return;
        }
        if (!accountResponse.ok) throw new Error("Unable to load your account.");
        const account = await accountResponse.json() as { name: string };
        const result = await listTasks(controller.signal);
        if (controller.signal.aborted) return;
        setAccountName(account.name);
        setTasks(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof SessionExpiredError) {
          router.replace("/login");
          return;
        }
        setLoadError(error instanceof TaskApiError
          ? error.message
          : "Unable to load your tasks. Please try again.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retryCount, router]);

  function redirectIfSessionExpired(error: unknown) {
    if (!(error instanceof SessionExpiredError)) return false;
    router.replace("/login");
    return true;
  }

  function setTaskPending(id: number, pending: boolean) {
    setPendingTaskIds((current) => {
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function saveTask(input: TaskInput) {
    const saved = editingTask
      ? await updateTask(editingTask.id, input)
      : await createTask(input);
    setTasks((current) => orderTasks(editingTask
      ? current.map((task) => task.id === saved.id ? saved : task)
      : [...current, saved]));
    setActionError("");
  }

  async function changeStatus(task: Task, status: TaskStatus) {
    setActionError("");
    setTaskPending(task.id, true);
    try {
      const updated = await updateTask(task.id, {
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        status,
      });
      setTasks((current) => orderTasks(current.map((item) => item.id === task.id ? updated : item)));
    } catch (error) {
      if (!redirectIfSessionExpired(error)) {
        setActionError(error instanceof TaskApiError
          ? error.message
          : "Unable to update the task status. Please try again.");
      }
    } finally {
      setTaskPending(task.id, false);
    }
  }

  async function removeTask(task: Task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setActionError("");
    setTaskPending(task.id, true);
    try {
      await deleteTask(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (error) {
      if (!redirectIfSessionExpired(error)) {
        setActionError(error instanceof TaskApiError
          ? error.message
          : "Unable to delete the task. Please try again.");
      }
    } finally {
      setTaskPending(task.id, false);
    }
  }

  async function logout() {
    setActionError("");
    try {
      const response = await postAuth("logout");
      if (!response.ok) throw new Error("Unable to log out. Please try again.");
      router.replace("/login");
    } catch {
      setActionError("Unable to log out. Please try again.");
    }
  }

  function openForm(task: Task | null) {
    setEditingTask(task);
    setFormOpen(true);
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/tasks" aria-label="Todo home">
            <span className={styles.brandMark} aria-hidden="true">✓</span>
            Todo
          </Link>
          <div className={styles.filterGroup} role="group" aria-label="Task status filter">
            {filters.map((filter) => (
              <button
                type="button"
                key={filter.value}
                className={`${styles.filterButton} ${statusFilter === filter.value ? styles.filterActive : ""}`}
                aria-pressed={statusFilter === filter.value}
                onClick={() => {
                  setStatusFilter(filter.value);
                  setCurrentPage(1);
                }}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </header>

        <section className={styles.titleRow} aria-labelledby="tasks-heading">
          <div>
            <h1 className={styles.title} id="tasks-heading">My Tasks</h1>
            {accountName && <p className={styles.welcome}>Welcome, {accountName}.</p>}
          </div>
          <div className={styles.headerActions}>
            <button type="button" className={styles.newButton} onClick={() => openForm(null)}>
              + New Task
            </button>
            <button type="button" className={styles.logoutButton} onClick={() => void logout()}>
              Log out
            </button>
          </div>
        </section>

        <div className={styles.toolbar}>
          <label className={styles.searchWrap}>
            <span className={styles.searchIcon} aria-hidden="true">⌕</span>
            <span className="sr-only">Search tasks</span>
            <input
              className={styles.searchInput}
              type="search"
              placeholder="Search tasks"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
            />
          </label>
          <div className={styles.viewToggle} role="group" aria-label="Task view">
            <button
              type="button"
              className={`${styles.viewButton} ${view === "card" ? styles.viewActive : ""}`}
              aria-pressed={view === "card"}
              aria-label="Card view"
              onClick={() => setView("card")}
            >
              Card
            </button>
            <button
              type="button"
              className={`${styles.viewButton} ${view === "list" ? styles.viewActive : ""}`}
              aria-pressed={view === "list"}
              aria-label="List view"
              onClick={() => setView("list")}
            >
              List
            </button>
          </div>
        </div>

        <ActionToast
          message={actionError || (loadErrorDismissed ? "" : loadError)}
          onDismiss={() => {
            if (actionError) setActionError("");
            else setLoadErrorDismissed(true);
          }}
        />

        {isLoading ? (
          <div className={styles.loadingState} role="status"><p>Loading tasks…</p></div>
        ) : loadError ? (
          <div className={styles.errorState}>
            <p>Tasks are unavailable. Use Try again to reload them.</p>
            <button type="button" className={styles.newButton} onClick={() => {
              setLoadErrorDismissed(false);
              setRetryCount((count) => count + 1);
            }}>
              Try again
            </button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className={styles.emptyState}>
            <h2>{tasks.length === 0 ? "No tasks yet" : "No matching tasks"}</h2>
            <p>{tasks.length === 0
              ? "Create your first task to get started."
              : "Try another search or status filter."}</p>
          </div>
        ) : view === "card" ? (
          <div className={styles.cardGrid}>
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                busy={pendingTaskIds.has(task.id)}
                onStatusChange={(status) => void changeStatus(task, status)}
                onEdit={() => openForm(task)}
                onDelete={() => void removeTask(task)}
              />
            ))}
          </div>
        ) : (
          <div className={styles.listSurface} role="list" aria-label="Tasks in list view">
            {visibleTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                busy={pendingTaskIds.has(task.id)}
                onStatusChange={(status) => void changeStatus(task, status)}
                onEdit={() => openForm(task)}
                onDelete={() => void removeTask(task)}
              />
            ))}
          </div>
        )}

        {!isLoading && !loadError && (
          <nav className={styles.pagination} aria-label="Task pages">
            <button
              type="button"
              className={styles.pageButton}
              disabled={page <= 1}
              onClick={() => setCurrentPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span className={styles.pageNumber} aria-live="polite">Page {page} of {pageCount}</span>
            <button
              type="button"
              className={styles.pageButton}
              disabled={page >= pageCount}
              onClick={() => setCurrentPage((current) => Math.min(pageCount, current + 1))}
            >
              Next
            </button>
          </nav>
        )}
      </div>

      {formOpen && (
        <TaskForm
          key={editingTask?.id ?? "new-task"}
          task={editingTask}
          onClose={() => setFormOpen(false)}
          onSave={saveTask}
        />
      )}
    </main>
  );
}
