import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("home page", () => {
  it("renders only the Todo heading", () => {
    const markup = renderToStaticMarkup(<Home />);
    const text = markup.replace(/<[^>]+>/g, "");

    expect(markup).toMatch(/<h1(?:\s[^>]*)?>Todo<\/h1>/);
    expect(text).toBe("Todo");
  });
});
