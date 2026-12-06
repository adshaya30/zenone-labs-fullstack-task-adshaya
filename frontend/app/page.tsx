import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.hero}>
      <header className={styles.header}>
        <Link className={styles.logo} href="/" aria-label="Todo home">
          <span className={styles.logoMark} aria-hidden="true">
            <svg className={styles.logoCheck} viewBox="0 0 24 24" fill="none" focusable="false">
              <path d="m5 12.5 4.2 4.2L19 6.8" pathLength={1} />
            </svg>
          </span>
          <span className={styles.logoWordmark}>Todo</span>
        </Link>
        <nav className={styles.accountLinks} aria-label="Account">
          <Link className={styles.accountLink} href="/register">Get started</Link>
          <Link className={styles.accountLink} href="/login">Log in</Link>
        </nav>
      </header>

      <section className={styles.copy} aria-labelledby="hero-heading">
        <h1 className={styles.heading} id="hero-heading">
          Organize your <span className={styles.headingLastLine}>tasks.</span>
        </h1>
        <p className={styles.description}>
          Create tasks, set due dates, and track your progress.
        </p>
        <Link className={styles.primaryButton} href="/register">Get started</Link>
      </section>

      <Image
        className={styles.heroImage}
        src="/images/todo-landing-hero.png"
        alt="Todo task dashboard displayed on a laptop"
        width={1672}
        height={941}
        priority
        unoptimized
        sizes="100vw"
      />
    </main>
  );
}
