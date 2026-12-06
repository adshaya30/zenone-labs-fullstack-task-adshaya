"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import ActionToast from "@/components/ActionToast";
import { SessionExpiredError } from "@/lib/auth-client";
import { TaskApiError } from "@/lib/task-api";
import { taskStatuses, type Task, type TaskInput } from "@/lib/tasks";
import styles from "./tasks.module.css";

type Props = {
  task: Task | null;
  onClose: () => void;
  onSave: (input: TaskInput) => Promise<void>;
};

type FieldErrors = Partial<Record<keyof TaskInput, string>>;

export default function TaskForm({ task, onClose, onSave }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<TaskInput>(() => ({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? "TODO",
    dueDate: task?.dueDate ?? "",
  }));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField<K extends keyof TaskInput>(field: K, value: TaskInput[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setActionError("");
    const errors: FieldErrors = {};
    if (!values.title.trim()) errors.title = "Enter a task title.";
    if (values.title.length > 200) errors.title = "Use 200 characters or fewer.";
    if (values.description.length > 5000) errors.description = "Use 5000 characters or fewer.";
    if (!values.dueDate) errors.dueDate = "Choose a due date.";
    if (!taskStatuses.some((item) => item.value === values.status)) {
      errors.status = "Choose a task status.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      await onSave({ ...values, title: values.title.trim() });
      onClose();
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        router.replace("/login");
        return;
      }
      if (error instanceof TaskApiError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setActionError(error.message);
      } else {
        setActionError("Unable to save your task. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
      >
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle} id="task-form-title">
            {task ? "Edit Task" : "New Task"}
          </h2>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close task form"
            disabled={saving}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.field}>
            <label htmlFor="task-title">Title</label>
            <input
              id="task-title"
              maxLength={200}
              value={values.title}
              aria-invalid={!!fieldErrors.title}
              aria-describedby={fieldErrors.title ? "task-title-error" : undefined}
              onChange={(event) => updateField("title", event.target.value)}
            />
            {fieldErrors.title && <p className={styles.fieldError} id="task-title-error" role="alert">{fieldErrors.title}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor="task-description">Description</label>
            <textarea
              id="task-description"
              maxLength={5000}
              value={values.description}
              aria-invalid={!!fieldErrors.description}
              aria-describedby={fieldErrors.description ? "task-description-error" : undefined}
              onChange={(event) => updateField("description", event.target.value)}
            />
            {fieldErrors.description && <p className={styles.fieldError} id="task-description-error" role="alert">{fieldErrors.description}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor="task-status">Status</label>
            <select
              id="task-status"
              value={values.status}
              aria-invalid={!!fieldErrors.status}
              aria-describedby={fieldErrors.status ? "task-status-error" : undefined}
              onChange={(event) => {
                const status = taskStatuses.find((item) => item.value === event.target.value)?.value;
                if (status) updateField("status", status);
              }}
            >
              {taskStatuses.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            {fieldErrors.status && <p className={styles.fieldError} id="task-status-error" role="alert">{fieldErrors.status}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor="task-due-date">Due Date</label>
            <input
              id="task-due-date"
              type="date"
              value={values.dueDate}
              aria-invalid={!!fieldErrors.dueDate}
              aria-describedby={fieldErrors.dueDate ? "task-due-date-error" : undefined}
              onChange={(event) => updateField("dueDate", event.target.value)}
            />
            {fieldErrors.dueDate && <p className={styles.fieldError} id="task-due-date-error" role="alert">{fieldErrors.dueDate}</p>}
          </div>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.cancelButton} disabled={saving} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.saveButton} disabled={saving}>
              {saving ? "Saving…" : task ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </section>
      <ActionToast message={actionError} onDismiss={() => setActionError("")} />
    </div>
  );
}
