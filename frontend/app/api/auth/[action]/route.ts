import { proxyApiRequest } from "@/lib/api-proxy";

const getActions = new Set(["csrf", "me"]);
const postActions = new Set(["login", "register", "logout", "refresh"]);

async function forward(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const allowed = request.method === "GET" ? getActions : postActions;
  if (!allowed.has(action)) {
    return new Response(null, { status: 404 });
  }
  return proxyApiRequest(request, "/auth/" + action);
}

export { forward as GET, forward as POST };
