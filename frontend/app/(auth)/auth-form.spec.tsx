// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthForm from "./auth-form";
import LoginForm from "./login/login-form";
import { postAuth } from "@/lib/auth-client";

const router = vi.hoisted(() => ({ replace: vi.fn(), search: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(router.search),
}));

vi.mock("@/lib/auth-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-client")>();
  return { ...actual, postAuth: vi.fn() };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  router.search = "";
  vi.mocked(postAuth).mockResolvedValue(new Response(null, { status: 204 }));
});

function response(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("authentication form errors", () => {
  it("removes the obsolete Coming soon text while keeping the login options", () => {
    render(<AuthForm mode="login" />);

    expect(screen.queryByText("Coming soon")).toBeNull();
    expect(screen.getByText("Remember me")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Forgot password?" })).toBeTruthy();
  });

  it("shows required registration errors inline", async () => {
    render(<AuthForm mode="register" />);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Full name is required")).toBeTruthy();
    expect(await screen.findByText("Email is required")).toBeTruthy();
    expect(screen.getByText("Password is required")).toBeTruthy();
    expect(screen.getByText("Confirm password is required")).toBeTruthy();
  });

  it("shows only unmet password rules and reports invalid email and mismatch inline", async () => {
    render(<AuthForm mode="register" />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "invalid" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "abcdefgh" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "different" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Invalid email format")).toBeTruthy();
    expect(screen.getByText("Passwords do not match")).toBeTruthy();
    expect(screen.getByText("Password must contain at least 1 number")).toBeTruthy();
    expect(screen.getByText("Password must contain at least 1 uppercase letter")).toBeTruthy();
    expect(screen.getByText("Password must contain at least 1 special character")).toBeTruthy();
    expect(screen.queryByText("Password must be at least 8 characters")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 lowercase letter")).toBeNull();
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("abcdefgh");
  });

  it("reports only the length or lowercase rule when that is the sole password failure", async () => {
    render(<AuthForm mode="register" />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Ab1!" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "Ab1!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Password must be at least 8 characters")).toBeTruthy();
    expect(screen.queryByText("Password must contain at least 1 number")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 uppercase letter")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 special character")).toBeNull();

    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ABCDEFG1!" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "ABCDEFG1!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Password must contain at least 1 lowercase letter")).toBeTruthy();
    expect(screen.queryByText("Password must be at least 8 characters")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 number")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 uppercase letter")).toBeNull();
    expect(screen.queryByText("Password must contain at least 1 special character")).toBeNull();
  });

  it("shows login failure in one dismissible alert popup", async () => {
    vi.mocked(postAuth).mockResolvedValue(response({
      message: "Invalid email or password. Please try again.",
    }, 401));
    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Invalid email or password. Please try again.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("shows duplicate registration in a popup", async () => {
    vi.mocked(postAuth).mockResolvedValue(response({ message: "Email already registered" }, 409));
    render(<AuthForm mode="register" />);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Valid-pass1" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "Valid-pass1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Email already registered");
  });

  it("shows registration success on the login page after redirect", async () => {
    render(<AuthForm mode="register" />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Valid-pass1" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "Valid-pass1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login?registered=true"));
    cleanup();
    router.search = "registered=true";
    render(<LoginForm />);

    expect((await screen.findByRole("status")).textContent).toContain(
      "Account registered successfully. Please log in.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(router.replace).toHaveBeenLastCalledWith("/login");
  });
});
