import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("home page", () => {
  it("renders the Todo heading with links to both auth screens", () => {
    const markup = renderToStaticMarkup(<Home />);

    expect(markup).toMatch(/<h1(?:\s[^>]*)?>Todo<\/h1>/);
    expect(markup).toContain('href="/login"');
    expect(markup).toContain('href="/register"');
  });
});
