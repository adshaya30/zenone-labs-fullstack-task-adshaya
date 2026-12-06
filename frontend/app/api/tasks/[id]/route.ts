import { proxyApiRequest } from "@/lib/api-proxy";

type RouteContext = { params: Promise<{ id: string }> };

async function forward(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id)) {
    return Response.json({ message: "Task not found" }, { status: 404 });
  }
  return proxyApiRequest(request, "/tasks/" + encodeURIComponent(id));
}

export function PUT(request: Request, context: RouteContext) {
  return forward(request, context);
}

export function DELETE(request: Request, context: RouteContext) {
  return forward(request, context);
}
