import { describe, expect, it } from "vitest";
import { filterTasks, pageCountFor, taskStatusLabel, tasksForPage, type Task } from "./tasks";

const sample: Task[] = Array.from({ length: 11 }, (_, index) => ({
  id: index + 1,
  title: `Task ${index + 1}`,
  description: index === 10 ? "Needle in the details" : `Description ${index + 1}`,
  status: index === 10 ? "COMPLETED" : "TODO",
  dueDate: `2026-12-${String(index + 1).padStart(2, "0")}`,
}));

describe("task search and pagination", () => {
  it("filters case-insensitively before slicing pages", () => {
    const filtered = filterTasks(sample, "nEeDlE", "COMPLETED");

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(11);
    expect(pageCountFor(filtered, 10)).toBe(1);
    expect(tasksForPage(filtered, 1, 10)).toEqual(filtered);
  });

  it("paginates eleven tasks consistently for either dashboard view", () => {
    expect(pageCountFor(sample, 10)).toBe(2);
    expect(tasksForPage(sample, 1, 10)).toHaveLength(10);
    expect(tasksForPage(sample, 2, 10).map((task) => task.id)).toEqual([11]);
    expect(taskStatusLabel("TODO")).toBe("To Do");
    expect(taskStatusLabel("IN_PROGRESS")).toBe("In Progress");
    expect(taskStatusLabel("COMPLETED")).toBe("Completed");
  });
});
