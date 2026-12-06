"use client";

import styles from "./action-toast.module.css";

type Props = {
  message: string;
  onDismiss: () => void;
};

export default function ActionToast({ message, onDismiss }: Props) {
  if (!message) return null;

  return (
    <div className={styles.toast} role="alert">
      <p>{message}</p>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss}>
        ×
      </button>
    </div>
  );
}
