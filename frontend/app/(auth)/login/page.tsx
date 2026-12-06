import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "../auth-form";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Log in | Todo" };

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthForm mode="login" />}>
      <LoginForm />
    </Suspense>
  );
}
