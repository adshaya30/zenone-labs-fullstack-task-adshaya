import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("home page", () => {
  it("renders matching header actions, a centered CTA, and the animated Todo mark", () => {
    const markup = renderToStaticMarkup(<Home />);
    const text = markup.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    const header = markup.slice(markup.indexOf("<header"), markup.indexOf("</header>"));
    const accountLinkClasses = Array.from(
      header.matchAll(/<a class="([^"]*)" href="\/(?:register|login)">/g),
      (match) => match[1],
    );

    expect(text).toContain("Organize your tasks.");
    expect(text).toContain("Create tasks, set due dates, and track your progress.");
    expect(markup).toContain('href="/login"');
    expect(markup).toContain('href="/register"');
    expect(markup.indexOf('href="/register"')).toBeLessThan(markup.indexOf('href="/login"'));
    expect(markup.match(/href="\/register"/g)).toHaveLength(2);
    expect(accountLinkClasses).toHaveLength(2);
    expect(accountLinkClasses[0]).toBe(accountLinkClasses[1]);
    expect(markup).toContain('aria-label="Todo home"');
    expect(markup).toContain('viewBox="0 0 24 24"');
    expect(markup).toContain('d="m5 12.5 4.2 4.2L19 6.8" pathLength="1"');
    expect(markup).toContain('src="/images/todo-landing-hero.png"');
    expect(markup).toContain('alt="Todo task dashboard displayed on a laptop"');
  });
});
