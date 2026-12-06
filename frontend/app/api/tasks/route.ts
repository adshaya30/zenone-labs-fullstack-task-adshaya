import { proxyApiRequest } from "@/lib/api-proxy";

export function GET(request: Request) {
  return proxyApiRequest(request, "/tasks");
}

export function POST(request: Request) {
  return proxyApiRequest(request, "/tasks");
}
