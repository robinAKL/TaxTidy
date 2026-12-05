// Inbound email webhook (Postmark Inbound JSON format). Each entity has an address <alias>@INBOUND_DOMAIN;
// users forward invoices there. Protect with INBOUND_SECRET as basic-auth password or ?secret=.
import { one, q } from "@/lib/db";
import { safeEqual } from "@/lib/crypto";
import type { Ctx } from "@/lib/ctx";
import { addDocument, storeEmail } from "@/lib/services/documents";

export const runtime = "nodejs";

interface PostmarkInbound {
  From?: string; To?: string; OriginalRecipient?: string; Subject?: string; Date?: string; MessageID?: string; TextBody?: string; HtmlBody?: string;
  ToFull?: { Email: string }[];
  Attachments?: { Name: string; Content: string; ContentType: string; ContentLength: number }[];
}

function authorised(req: Request) {
  const secret = process.env.INBOUND_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const url = new URL(req.url);
  const given = url.searchParams.get("secret") ?? (() => {
    const h = req.headers.get("authorization") ?? "";
    if (!h.startsWith("Basic ")) return "";
    return Buffer.from(h.slice(6), "base64").toString().split(":").slice(1).join(":");
  })();
  return safeEqual(given, secret);
}

export async function POST(req: Request) {
  if (!authorised(req)) return new Response("Not allowed", { status: 401 });
  const m = (await req.json()) as PostmarkInbound;
  const recipients = [m.OriginalRecipient, ...(m.ToFull ?? []).map((t) => t.Email), m.To].filter(Boolean).join(",").toLowerCase();
  const aliases = [...recipients.matchAll(/([a-z0-9-]+)@/g)].map((x) => x[1]);
  let entity: { id: string; workspace_id: string } | undefined;
  for (const a of aliases) {
    entity = await one(`select id, workspace_id from entities where inbound_alias = $1 and deleted_at is null`, [a]);
    if (entity) break;
  }
  if (!entity) return Response.json({ ok: false, error: "No entity for this address" }, { status: 200 });
  const ctx: Ctx = { workspaceId: entity.workspace_id, role: "editor", canWrite: true, actor: { kind: "system", label: "Email forwarding" } };
  const text = m.TextBody || (m.HtmlBody ?? "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const emailId = await storeEmail(ctx, entity.id, {
    source: "forward", messageId: m.MessageID, from: m.From, to: m.To, subject: m.Subject, sentAt: m.Date ? new Date(m.Date).toISOString() : undefined, text,
  });
  let added = 0;
  for (const a of m.Attachments ?? []) {
    try {
      const r = await addDocument(ctx, entity.id, { name: a.Name, mime: a.ContentType, data: Buffer.from(a.Content, "base64"), emailId, source: "email", kind: /invoice/i.test(a.Name) ? "invoice" : /receipt/i.test(a.Name) ? "receipt" : "other" });
      if (!r.duplicate) added++;
    } catch (e) {
      console.warn("[taxtidy] attachment skipped", a.Name, (e as Error).message);
    }
  }
  if (added) await q(`update emails set has_attachments = true where id = $1`, [emailId]);
  // An email with no attachment is still useful (receipts in the body): keep it as a text document.
  if (!(m.Attachments ?? []).length && text.trim()) {
    await addDocument(ctx, entity.id, { name: `${(m.Subject ?? "email").slice(0, 80)}.txt`, mime: "text/plain", data: Buffer.from(`From: ${m.From}\nSubject: ${m.Subject}\nDate: ${m.Date}\n\n${text}`), emailId, source: "email" });
  }
  return Response.json({ ok: true, attachments: added });
}
