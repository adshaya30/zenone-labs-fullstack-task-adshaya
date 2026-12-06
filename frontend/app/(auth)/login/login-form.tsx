"use client";

import { useSearchParams } from "next/navigation";
import AuthForm from "../auth-form";

export default function LoginForm() {
  const searchParams = useSearchParams();
  return <AuthForm mode="login" showRegistrationSuccess={searchParams.get("registered") === "true"} />;
}
