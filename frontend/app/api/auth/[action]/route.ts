const getActions = new Set(["csrf", "me"]);
const postActions = new Set(["login", "register", "logout", "refresh"]);

async function forward(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const allowed = request.method === "GET" ? getActions : postActions;
  if (!allowed.has(action)) {
    return new Response(null, { status: 404 });
  }

  const headers = new Headers();
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .filter((part) => ["todo_session", "todo_refresh", "XSRF-TOKEN"].includes(part.split("=")[0])).join("; ");
  if (cookie) headers.set("cookie", cookie);

  for (const name of ["content-type", "x-xsrf-token"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const base = process.env.TODO_API_URL || "http://localhost:8080";
    const response = await fetch(new URL("/auth/" + action, base), {
      method: request.method,
      headers,
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    const resultHeaders = new Headers({ "Cache-Control": "no-store" });
    const contentType = response.headers.get("content-type");
    if (contentType) resultHeaders.set("content-type", contentType);
    for (const value of response.headers.getSetCookie()) {
      resultHeaders.append("set-cookie", value);
    }
    return new Response(response.body, { status: response.status, headers: resultHeaders });
  } catch {
    return Response.json({ message: "Unable to connect. Please try again." }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
