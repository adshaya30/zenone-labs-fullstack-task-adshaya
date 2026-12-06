import type { ReactNode } from "react";
import TaskQueryProvider from "./TaskQueryProvider";

export default function TasksLayout({ children }: { children: ReactNode }) {
  return <TaskQueryProvider>{children}</TaskQueryProvider>;
}
