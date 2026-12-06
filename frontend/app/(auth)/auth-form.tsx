"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { postAuth } from "@/lib/auth-client";
import styles from "./auth.module.css";

const passwordRules = [
  { label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { label: "One uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { label: "One lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { label: "One number", test: (value: string) => /[0-9]/.test(value) },
  { label: "One special character", test: (value: string) => /[\p{P}\p{S}]/u.test(value) },
];

type Field = "name" | "email" | "password" | "confirmPassword";
type FieldErrors = Partial<Record<Field, string>>;

function FieldError({ field, message }: { field: Field; message?: string }) {
  return message ? <p id={field + "-error"} className={styles.fieldError} role="alert">{message}</p> : null;
}

function PasswordField({ id, label, autoComplete, onChange, describedBy, invalid }: {
  id: string; label: string; autoComplete: string;
  onChange?: (value: string) => void; describedBy?: string; invalid?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.passwordInput}>
        <input id={id} name={id} required maxLength={128} autoComplete={autoComplete}
          type={visible ? "text" : "password"} aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={(event) => onChange?.(event.target.value)} />
        <button type="button" className={styles.eye} aria-pressed={visible}
          aria-label={visible ? "Hide " + label.toLowerCase() : "Show " + label.toLowerCase()}
          onClick={() => setVisible(!visible)}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.5" />
            {visible && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const registering = mode === "register";
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const missingRules = passwordRules.filter((rule) => !rule.test(password));
  const level = missingRules.length === 0 ? "Strong" : missingRules.length <= 2 ? "Medium" : "Weak";
  const filledSegments = { Weak: 1, Medium: 2, Strong: 3 }[level];
  const showFeedback = registering && password.length > 0;
  function clearField(field: Field) {
    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "password" && current.confirmPassword === "Passwords do not match."
        ? { confirmPassword: undefined } : {}),
    }));
  }

  function showFieldErrors(errors: FieldErrors, form: HTMLFormElement) {
    setFieldErrors(errors);
    const first = (["name", "email", "password", "confirmPassword"] as const)
      .find((field) => errors[field]);
    if (first) form.querySelector<HTMLInputElement>("#" + first)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const data = {
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
      ...(registering ? {
        name: String(form.get("name")).trim(),
        confirmPassword: String(form.get("confirmPassword")),
      } : {}),
    };

    const errors: FieldErrors = {};
    if (!data.email) {
      errors.email = "Enter your email address.";
    } else if (!/^[^\s@]+@[^\s@]+$/.test(data.email)) {
      errors.email = "Enter a valid email address including @, such as name@example.com.";
    }
    if (!data.password.trim()) errors.password = "Enter your password.";

    if (registering) {
      setPassword(data.password);
      if (!data.name) errors.name = "Enter your name.";
      if (!errors.password) {
        const missing = passwordRules.filter((rule) => !rule.test(data.password));
        if (missing.length > 0) {
          errors.password = "Still needed: " + missing.map((rule) => rule.label.toLowerCase()).join(", ") + ".";
        }
      }
      if (!data.confirmPassword?.trim()) {
        errors.confirmPassword = "Confirm your password.";
      } else if (data.password !== data.confirmPassword) {
        errors.confirmPassword = "Passwords do not match.";
      }
    }
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, formElement);
      return;
    }

    setPending(true);
    try {
      const response = await postAuth(mode, data);
      if (response.ok) {
        router.replace(registering ? "/login" : "/account");
        return;
      }
      const result = await response.json().catch(() => null) as { message?: string; fieldErrors?: FieldErrors } | null;
      if (result?.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
        showFieldErrors(result.fieldErrors, formElement);
        return;
      }
      setError(result?.message || (registering
        ? "Unable to create an account. Check your details and try again."
        : "Unable to log in. Check your credentials or try again later."));
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1 className={styles.title}>{registering ? "Create account" : "Log in"}</h1>
      <form onSubmit={submit} className={styles.form} noValidate>
        {registering && (
          <div className={styles.field}>
            <label htmlFor="name">Name</label>
            <input id="name" name="name" autoComplete="name" maxLength={100} required
              aria-invalid={!!fieldErrors.name}
              aria-describedby={fieldErrors.name ? "name-error" : undefined}
              onChange={() => clearField("name")} />
            <FieldError field="name" message={fieldErrors.name} />
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            onChange={() => clearField("email")} />
          <FieldError field="email" message={fieldErrors.email} />
        </div>
        <PasswordField id="password" label="Password"
          autoComplete={registering ? "new-password" : "current-password"}
          onChange={(value) => {
            if (registering) setPassword(value);
            clearField("password");
          }}
          invalid={!!fieldErrors.password}
          describedBy={[
            showFeedback ? "password-requirements" : "",
            fieldErrors.password ? "password-error" : "",
          ].filter(Boolean).join(" ") || undefined} />
        <FieldError field="password" message={fieldErrors.password} />
        {registering ? (
          <>
            {showFeedback && (
              <div className={styles.passwordFeedback} data-level={level.toLowerCase()}>
                <p className={styles.strength} role="status">Password strength <strong>{level}</strong></p>
                <div className={styles.strengthBar} aria-hidden="true">
                  {[1, 2, 3].map((segment) => (
                    <span key={segment} data-filled={segment <= filledSegments} />
                  ))}
                </div>
                <ul className={styles.rules} id="password-requirements" aria-label="Password requirements">
                  {passwordRules.map((rule) => {
                    const met = !missingRules.includes(rule);
                    return (
                      <li key={rule.label} className={met ? styles.met : undefined}>
                        <span aria-hidden="true">{met ? "✓" : "○"}</span>
                        {rule.label}<span className="sr-only">{met ? " met" : " pending"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <PasswordField id="confirmPassword" label="Confirm password" autoComplete="new-password"
              invalid={!!fieldErrors.confirmPassword}
              describedBy={fieldErrors.confirmPassword ? "confirmPassword-error" : undefined}
              onChange={() => clearField("confirmPassword")} />
            <FieldError field="confirmPassword" message={fieldErrors.confirmPassword} />
          </>
        ) : (
          <div className={styles.options} aria-describedby="upcoming-auth">
            <label><input type="checkbox" disabled /> Remember me</label>
            <button type="button" disabled>Forgot password?</button>
            <small id="upcoming-auth">Coming soon</small>
          </div>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} type="submit" disabled={pending}>
          {pending ? "Please wait…" : registering ? "Create account" : "Log in"}
        </button>
      </form>
      <p className={styles.alternate}>
        {registering ? "Already have an account? " : "Don’t have an account? "}
        <Link href={registering ? "/login" : "/register"}>{registering ? "Log in" : "Sign up"}</Link>
      </p>
    </>
  );
}
