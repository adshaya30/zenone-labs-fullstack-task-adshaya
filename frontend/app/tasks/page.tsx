"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
type TaskQueryData = { accountName: string; tasks: Task[] };

const taskQueryKey = ["tasks"] as const;
const emptyTasks: Task[] = [];
const statusActions: Record<TaskStatus, {
  label: string;
  next: TaskStatus;
  successMessage: string;
}> = {
  TODO: {
    label: "Start task",
    next: "IN_PROGRESS",
    successMessage: "Task moved to In Progress.",
  },
  IN_PROGRESS: {
    label: "Mark complete",
    next: "COMPLETED",
    successMessage: "Task marked as completed.",
  },
  COMPLETED: {
    label: "Reopen",
    next: "TODO",
    successMessage: "Task reopened.",
  },
};

function formattedDate(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function EditIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m15 5 4 4M4 20l4.5-1 10-10a2.12 2.12 0 0 0-3-3l-10 10L4 20Z" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 6h18M8 6V4h8v2m2 0-1 14H7L6 6m4 4v6m4-6v6" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 6h12M9 12h12M9 18h12" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" strokeWidth="3" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg className={styles.metaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className={styles.searchIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  );
}

function TaskMeta({
  task,
  busy,
  onStatusChange,
}: {
  task: Task;
  busy: boolean;
  onStatusChange: (status: TaskStatus) => void;
}) {
  const statusLabel = taskStatuses.find((status) => status.value === task.status)?.label ?? task.status;
  const action = statusActions[task.status];

  return (
    <div className={styles.taskMeta}>
      <div className={styles.taskStatusLine}>
        <span className={styles.statusLabel}>{statusLabel}</span>
        <button
          type="button"
          className={styles.statusActionButton}
          disabled={busy}
          onClick={() => onStatusChange(action.next)}
        >
          {action.label}
        </button>
      </div>
      <time className={styles.dueDate} dateTime={task.dueDate}>
        <CalendarIcon />
        <span>Due {formattedDate(task.dueDate)}</span>
      </time>
    </div>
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
      <button type="button" className={`${styles.editButton} ${styles.iconButton}`} disabled={busy}
        aria-label={`Edit ${task.title}`} title={`Edit ${task.title}`} onClick={onEdit}>
        <EditIcon />
      </button>
      <button type="button" className={`${styles.deleteButton} ${styles.iconButton}`} disabled={busy}
        aria-label={`Delete ${task.title}`} title={`Delete ${task.title}`} onClick={onDelete}>
        <DeleteIcon />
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
      <div className={styles.cardHeader}>
        <h2 className={styles.taskTitle}>{task.title}</h2>
        <TaskActions task={task} busy={busy} onEdit={onEdit} onDelete={onDelete} />
      </div>
      {task.description && <p className={styles.description}>{task.description}</p>}
      <div className={styles.cardBottom}>
        <TaskMeta task={task} busy={busy} onStatusChange={onStatusChange} />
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
        <div className={styles.listHeader}>
          <h2 className={styles.taskTitle}>{task.title}</h2>
          <TaskActions task={task} busy={busy} onEdit={onEdit} onDelete={onDelete} />
        </div>
        {task.description && <p className={styles.description}>{task.description}</p>}
        <TaskMeta task={task} busy={busy} onStatusChange={onStatusChange} />
      </div>
    </div>
  );
}

function TaskSkeletons({ view }: { view: View }) {
  if (view === "list") {
    return (
      <div className={styles.listSurface} aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div className={`${styles.listRow} ${styles.skeletonRow}`} key={index} data-testid="task-skeleton">
            <div className={styles.listMain}>
              <div className={styles.listHeader}>
                <span className={`${styles.skeleton} ${styles.skeletonTitle}`} />
                <span className={`${styles.skeleton} ${styles.skeletonActions}`} />
              </div>
              <span className={`${styles.skeleton} ${styles.skeletonLine}`} />
              <div className={styles.skeletonMeta}>
                <div className={styles.skeletonStatusLine}>
                  <span className={`${styles.skeleton} ${styles.skeletonStatus}`} />
                  <span className={`${styles.skeleton} ${styles.skeletonStatusAction}`} />
                </div>
                <span className={`${styles.skeleton} ${styles.skeletonDate}`} />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.cardGrid} aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div className={`${styles.card} ${styles.skeletonCard}`} key={index} data-testid="task-skeleton">
          <div className={styles.cardHeader}>
            <span className={`${styles.skeleton} ${styles.skeletonTitle}`} />
            <span className={`${styles.skeleton} ${styles.skeletonActions}`} />
          </div>
          <span className={`${styles.skeleton} ${styles.skeletonLine}`} />
          <span className={`${styles.skeleton} ${styles.skeletonLineShort}`} />
          <div className={styles.skeletonMeta}>
            <div className={styles.skeletonStatusLine}>
              <span className={`${styles.skeleton} ${styles.skeletonStatus}`} />
              <span className={`${styles.skeleton} ${styles.skeletonStatusAction}`} />
            </div>
            <span className={`${styles.skeleton} ${styles.skeletonDate}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TasksPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [loadErrorDismissed, setLoadErrorDismissed] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [view, setView] = useState<View>("card");
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<number>>(new Set());

  const tasksQuery = useQuery<TaskQueryData>({
    queryKey: taskQueryKey,
    queryFn: async ({ signal }) => {
      const accountResponse = await fetchAccount(signal);
      if (accountResponse.status === 401 || accountResponse.status === 403) {
        throw new SessionExpiredError();
      }
      if (!accountResponse.ok) throw new Error("Unable to load your account.");
      const account = await accountResponse.json() as { name: string };
      return {
        accountName: account.name,
        tasks: await listTasks(signal),
      };
    },
  });
  const tasks = tasksQuery.data?.tasks ?? emptyTasks;
  const accountName = tasksQuery.data?.accountName ?? "";
  const isLoading = !tasksQuery.data && tasksQuery.isFetching;
  const sessionExpired = tasksQuery.error instanceof SessionExpiredError;
  const loadError = tasksQuery.isError && !sessionExpired
    ? tasksQuery.error instanceof TaskApiError
      ? tasksQuery.error.message
      : "Unable to load your tasks. Please try again."
    : "";

  useEffect(() => {
    if (!sessionExpired) return;
    queryClient.removeQueries({ queryKey: taskQueryKey });
    router.replace("/login");
  }, [queryClient, router, sessionExpired]);

  function updateCachedTasks(update: (current: Task[]) => Task[]) {
    if (!queryClient.getQueryData<TaskQueryData>(taskQueryKey)) {
      void queryClient.invalidateQueries({ queryKey: taskQueryKey });
      return;
    }
    queryClient.setQueryData<TaskQueryData>(taskQueryKey, (current) => current
      ? { ...current, tasks: orderTasks(update(current.tasks)) }
      : current);
  }

  const saveMutation = useMutation({
    mutationFn: ({ task, input }: { task: Task | null; input: TaskInput }) => (
      task ? updateTask(task.id, input) : createTask(input)
    ),
    onSuccess: (saved, { task }) => {
      updateCachedTasks((current) => task
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [...current, saved]);
      setActionError("");
      setActionSuccess(task ? "Task updated successfully." : "New task created successfully.");
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ task, status }: { task: Task; status: TaskStatus }) => updateTask(task.id, {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      status,
    }),
    onSuccess: (updated) => {
      updateCachedTasks((current) => current.map((item) => item.id === updated.id ? updated : item));
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (task: Task) => {
      await deleteTask(task.id);
      return task.id;
    },
    onSuccess: (id) => {
      updateCachedTasks((current) => current.filter((item) => item.id !== id));
      setActionSuccess("Task deleted successfully.");
    },
  });

  const filteredTasks = useMemo(
    () => filterTasks(tasks, search, statusFilter),
    [tasks, search, statusFilter],
  );
  const pageCount = pageCountFor(filteredTasks, pageSize);
  const page = Math.min(currentPage, pageCount);
  const visibleTasks = tasksForPage(filteredTasks, page, pageSize);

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
    setActionError("");
    setActionSuccess("");
    await saveMutation.mutateAsync({ task: editingTask, input });
  }

  async function changeStatus(task: Task, status: TaskStatus) {
    setActionError("");
    setActionSuccess("");
    setTaskPending(task.id, true);
    try {
      await statusMutation.mutateAsync({ task, status });
      setActionSuccess(statusActions[task.status].successMessage);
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

  function requestDelete(task: Task) {
    setTaskToDelete(task);
  }

  async function confirmDelete() {
    const task = taskToDelete;
    if (!task) return;
    setTaskToDelete(null);
    setActionError("");
    setActionSuccess("");
    setTaskPending(task.id, true);
    try {
      await deleteMutation.mutateAsync(task);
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
    setActionSuccess("");
    try {
      const response = await postAuth("logout");
      if (!response.ok) throw new Error("Unable to log out. Please try again.");
      queryClient.clear();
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
      <div className={styles.headerBand}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/tasks" aria-label="Todo home">
            <span className={styles.brandMark} aria-hidden="true">✓</span>
            Todo
          </Link>
          <div className={styles.topbarControls}>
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
            <div className={styles.headerActions}>
              <button type="button" className={styles.logoutButton} onClick={() => void logout()}>
                Log out
              </button>
            </div>
          </div>
        </header>
      </div>

      <div className={styles.shell}>
        <section className={styles.titleRow} aria-labelledby="tasks-heading">
          <div>
            <h1 className={styles.title} id="tasks-heading">My Tasks</h1>
            {accountName && <p className={styles.welcome}>Welcome, {accountName}.</p>}
          </div>
        </section>

        <div className={styles.toolbar}>
          <label className={styles.searchWrap}>
            <SearchIcon />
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
          <div className={styles.toolbarActions}>
            <button type="button" className={styles.newButton} onClick={() => openForm(null)}>
              + New Task
            </button>
            <div className={styles.viewToggle} role="group" aria-label="Task view">
              <button
                type="button"
                className={`${styles.viewButton} ${view === "card" ? styles.viewActive : ""}`}
                aria-pressed={view === "card"}
                aria-label="Card view"
                title="Card view"
                onClick={() => setView("card")}
              >
                <GridIcon />
              </button>
              <button
                type="button"
                className={`${styles.viewButton} ${view === "list" ? styles.viewActive : ""}`}
                aria-pressed={view === "list"}
                aria-label="List view"
                title="List view"
                onClick={() => setView("list")}
              >
                <ListIcon />
              </button>
            </div>
          </div>
        </div>

        <ActionToast
          message={actionError || actionSuccess || (loadErrorDismissed ? "" : loadError)}
          type={actionError || (!actionSuccess && !loadErrorDismissed && loadError) ? "error" : "success"}
          onDismiss={() => {
            if (actionError) setActionError("");
            else if (actionSuccess) setActionSuccess("");
            else setLoadErrorDismissed(true);
          }}
        />

        {isLoading ? (
          <div className={styles.loadingState} role="status" aria-label="Loading tasks">
            <span className="sr-only">Loading tasks</span>
            <TaskSkeletons view={view} />
          </div>
        ) : loadError ? (
          <div className={styles.errorState}>
            <p>Tasks are unavailable. Use Try again to reload them.</p>
            <button type="button" className={styles.newButton} onClick={() => {
              setLoadErrorDismissed(false);
              void tasksQuery.refetch();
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
                onDelete={() => requestDelete(task)}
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
                onDelete={() => requestDelete(task)}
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
      {taskToDelete && (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTaskToDelete(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setTaskToDelete(null);
          }}
        >
          <section
            className={`${styles.dialog} ${styles.confirmDialog}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            aria-describedby="delete-task-description"
            tabIndex={-1}
          >
            <div className={styles.dialogHeader}>
              <h2 className={styles.dialogTitle} id="delete-task-title">Delete task?</h2>
            </div>
            <p className={styles.confirmMessage} id="delete-task-description">
              Delete &quot;{taskToDelete.title}&quot;? This cannot be undone.
            </p>
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.cancelButton}
                autoFocus
                onClick={() => setTaskToDelete(null)}
              >
                Cancel
              </button>
              <button type="button" className={styles.deleteConfirmButton} onClick={() => void confirmDelete()}>
                Delete task
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
