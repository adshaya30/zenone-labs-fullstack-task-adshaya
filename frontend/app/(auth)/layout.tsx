import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.layout}>
      <section className={styles.formSide}>
        <Link className={styles.wordmark} href="/">✓ Todo</Link>
        <div className={styles.formWrap}>{children}</div>
      </section>
      <div className={styles.imageSide} aria-hidden="true" />
    </main>
  );
}
