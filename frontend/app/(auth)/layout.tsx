import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.layout}>
      <section className={styles.formSide}>
        <Link className={styles.wordmark} href="/">
          <span className={styles.wordmarkMark} aria-hidden="true">✓</span>
          <span>Todo</span>
        </Link>
        <div className={styles.formWrap}>{children}</div>
      </section>
    </main>
  );
}
