"use client";

import { useEffect, useRef } from "react";
import styles from "./action-toast.module.css";

type Props = {
  message: string;
  onDismiss: () => void;
  type?: "error" | "success";
};

export default function ActionToast({ message, onDismiss, type = "error" }: Props) {
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => dismissRef.current(), 4000);
    return () => window.clearTimeout(timeout);
  }, [message, type]);

  if (!message) return null;

  return (
    <div
      className={`${styles.toast} ${type === "success" ? styles.success : ""}`}
      role={type === "success" ? "status" : "alert"}
    >
      <p>{message}</p>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss}>
        ×
      </button>
    </div>
  );
}
