export const taskStatuses = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
] as const;

export type TaskStatus = (typeof taskStatuses)[number]["value"];
export type TaskFilter = "ALL" | TaskStatus;

export type Task = {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  dueDate: string;
};

export type TaskInput = Omit<Task, "id">;

export function filterTasks(tasks: Task[], search: string, status: TaskFilter) {
  const query = search.trim().toLowerCase();
  return tasks.filter((task) => {
    const matchesStatus = status === "ALL" || task.status === status;
    const matchesSearch = !query
      || task.title.toLowerCase().includes(query)
      || task.description.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });
}

export function pageCountFor(tasks: Task[], pageSize: number) {
  return Math.max(1, Math.ceil(tasks.length / pageSize));
}

export function tasksForPage(tasks: Task[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return tasks.slice(start, start + pageSize);
}

export function orderTasks(tasks: Task[]) {
  return [...tasks].sort((first, second) =>
    first.dueDate.localeCompare(second.dueDate) || first.id - second.id,
  );
}

export function taskStatusLabel(status: TaskStatus) {
  return taskStatuses.find((item) => item.value === status)?.label ?? status;
}
