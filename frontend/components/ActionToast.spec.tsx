// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActionToast from "./ActionToast";

function ToastHarness() {
  const [message, setMessage] = useState("Task saved successfully.");
  return <ActionToast message={message} onDismiss={() => setMessage("")} />;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("action toast", () => {
  it("dismisses automatically after four seconds", () => {
    vi.useFakeTimers();
    render(<ToastHarness />);

    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => vi.advanceTimersByTime(3999));
    expect(screen.getByRole("alert")).toBeTruthy();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
