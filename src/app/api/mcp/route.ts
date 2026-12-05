import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildServer } from "@/lib/mcp/server";
import { tokenCtx } from "@/lib/services/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return new Response(JSON.stringify({ error: "Add an Authorization: Bearer tt_... header. Create one in TaxTidy under Setup, Connect an agent." }), {
    status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": 'Bearer realm="taxtidy"' },
  });
}

async function handle(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const secret = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const ctx = secret ? await tokenCtx(secret) : null;
  if (!ctx) return unauthorized();
  const base = process.env.APP_URL ?? new URL(req.url).origin;
  const server = buildServer(ctx, base);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
