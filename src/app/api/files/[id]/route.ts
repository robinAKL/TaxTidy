import { one } from "@/lib/db";
import { verifyFileSig } from "@/lib/crypto";
import { currentUser } from "@/lib/auth";
import { getFile } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await one<{ workspace_id: string; storage_key: string; mime: string; file_name: string }>(
    `select workspace_id, storage_key, mime, file_name from documents where id = $1 and deleted_at is null`, [id]).catch(() => undefined);
  if (!doc) return new Response("Not found", { status: 404 });
  const sig = new URL(req.url).searchParams.get("sig");
  let allowed = Boolean(sig && verifyFileSig(id, sig));
  if (!allowed) {
    const user = await currentUser();
    if (user) allowed = Boolean(await one(`select 1 from memberships where workspace_id = $1 and user_id = $2`, [doc.workspace_id, user.id]));
  }
  if (!allowed) return new Response("Not allowed", { status: 403 });
  const data = await getFile(doc.storage_key);
  const inline = /^(application\/pdf|image\/)/.test(doc.mime);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.file_name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
