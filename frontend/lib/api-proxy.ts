const forwardedCookies = new Set(["todo_session", "todo_refresh", "XSRF-TOKEN"]);

export async function proxyApiRequest(request: Request, path: string) {
  const headers = new Headers();
  const cookie = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .filter((part) => forwardedCookies.has(part.split("=")[0]))
    .join("; ");
  if (cookie) headers.set("cookie", cookie);

  for (const name of ["content-type", "x-xsrf-token"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const base = process.env.TODO_API_URL || "http://localhost:8080";
    const response = await fetch(new URL(path, base), {
      method: request.method,
      headers,
      body: ["POST", "PUT", "PATCH"].includes(request.method) ? await request.text() : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    const contentType = response.headers.get("content-type");
    if (contentType) responseHeaders.set("content-type", contentType);
    for (const value of response.headers.getSetCookie()) {
      responseHeaders.append("set-cookie", value);
    }
    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json({ message: "Unable to connect. Please try again." }, { status: 502 });
  }
}
