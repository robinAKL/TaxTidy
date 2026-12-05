import "server-only";
import { one, q } from "../db";
import { assertWrite, Invalid, log, NotFound, type Ctx } from "../ctx";
import { sha256 } from "../crypto";
import { extractText, putFile } from "../storage";
import { getEntity } from "./entities";

export type DocKind = "invoice" | "receipt" | "credit_note" | "statement" | "return" | "other";
export const DOC_KINDS: DocKind[] = ["invoice", "receipt", "credit_note", "statement", "return", "other"];
export const DOC_KIND_LABEL: Record<DocKind, string> = {
  invoice: "Tax invoice", receipt: "Receipt", credit_note: "Credit note", statement: "Statement", return: "Return or receipt from IRD", other: "Other",
};

export interface Doc {
  id: string; entity_id: string; email_id: string | null; kind: DocKind; file_name: string; mime: string; size: number;
  storage_key: string; sha256: string; status: "inbox" | "processed" | "ignored"; source: string; uploaded_by: string | null;
  created_at: string; extracted_text?: string | null; email_subject?: string | null; email_from?: string | null;
}

const MAX = 15 * 1024 * 1024;
const ALLOWED = /^(application\/pdf|image\/(png|jpeg|webp|heic)|text\/(plain|csv|html)|message\/rfc822)$/;

export async function listDocuments(ctx: Ctx, entityId: string, status?: string): Promise<Doc[]> {
  await getEntity(ctx, entityId);
  return q<Doc>(
    `select d.id, d.entity_id, d.email_id, d.kind, d.file_name, d.mime, d.size, d.storage_key, d.sha256, d.status, d.source, d.uploaded_by,
       d.created_at, e.subject as email_subject, e.from_addr as email_from
     from documents d left join emails e on e.id = d.email_id
     where d.entity_id = $1 and d.workspace_id = $2 and d.deleted_at is null and ($3::text is null or d.status = $3)
     order by d.created_at desc limit 500`, [entityId, ctx.workspaceId, status ?? null]);
}

export async function getDocument(ctx: Ctx, id: string): Promise<Doc> {
  const d = await one<Doc>(
    `select d.*, e.subject as email_subject, e.from_addr as email_from from documents d left join emails e on e.id = d.email_id
     where d.id = $1 and d.workspace_id = $2 and d.deleted_at is null`, [id, ctx.workspaceId]).catch(() => undefined);
  if (!d) throw new NotFound("Document not found.");
  return d;
}

export async function addDocument(ctx: Ctx, entityId: string, file: { name: string; mime: string; data: Buffer; emailId?: string; kind?: DocKind; source?: string }) {
  assertWrite(ctx);
  await getEntity(ctx, entityId);
  if (file.data.length > MAX) throw new Invalid(`${file.name} is larger than 15 MB.`);
  const mime = file.mime || "application/octet-stream";
  if (!ALLOWED.test(mime)) throw new Invalid(`${file.name}: only PDF, images, text, CSV and email files are accepted.`);
  const hash = sha256(file.data);
  const dup = await one<{ id: string }>(`select id from documents where entity_id = $1 and sha256 = $2 and deleted_at is null`, [entityId, hash]);
  if (dup) return { id: dup.id, duplicate: true };
  const key = `${ctx.workspaceId}/${entityId}/${hash.slice(0, 2)}/${hash}`;
  await putFile(key, file.data);
  const text = await extractText(mime, file.data);
  const row = await one<{ id: string }>(
    `insert into documents (workspace_id, entity_id, email_id, kind, file_name, mime, size, storage_key, sha256, extracted_text, source, uploaded_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
    [ctx.workspaceId, entityId, file.emailId ?? null, file.kind ?? "other", file.name.slice(0, 200), mime, file.data.length, key, hash, text,
      file.source ?? (ctx.actor.kind === "agent" ? "agent" : "upload"), ctx.actor.label]);
  await log(ctx, "document.add", { entityId, target: file.name });
  return { id: row!.id, duplicate: false };
}

export async function updateDocument(ctx: Ctx, id: string, patch: { kind?: DocKind; status?: Doc["status"]; file_name?: string }) {
  assertWrite(ctx);
  const d = await getDocument(ctx, id);
  if (patch.kind && !DOC_KINDS.includes(patch.kind)) throw new Invalid("Unknown document kind.");
  await q(`update documents set kind = coalesce($2, kind), status = coalesce($3, status), file_name = coalesce($4, file_name) where id = $1`,
    [id, patch.kind ?? null, patch.status ?? null, patch.file_name ?? null]);
  await log(ctx, "document.update", { entityId: d.entity_id, target: d.file_name, detail: patch });
}

export async function deleteDocument(ctx: Ctx, id: string) {
  assertWrite(ctx);
  const d = await getDocument(ctx, id);
  await q(`update documents set deleted_at = now() where id = $1`, [id]);
  await log(ctx, "document.delete", { entityId: d.entity_id, target: d.file_name });
}

export async function restoreDocument(ctx: Ctx, id: string) {
  assertWrite(ctx);
  const d = await one<{ entity_id: string; file_name: string }>(`select entity_id, file_name from documents where id = $1 and workspace_id = $2`, [id, ctx.workspaceId]);
  if (!d) throw new NotFound("Document not found.");
  await q(`update documents set deleted_at = null where id = $1`, [id]);
  await log(ctx, "document.restore", { entityId: d.entity_id, target: d.file_name });
}

// ---- email ----
export interface EmailRow {
  id: string; entity_id: string; from_addr: string | null; to_addr: string | null; subject: string | null; sent_at: string | null;
  body_text?: string | null; has_attachments: boolean;
}

export async function storeEmail(ctx: Ctx, entityId: string, e: { messageId?: string; from?: string; to?: string; subject?: string; sentAt?: string; text?: string; source: string }) {
  const row = await one<{ id: string }>(
    `insert into emails (workspace_id, entity_id, source, message_id, from_addr, to_addr, subject, sent_at, body_text)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [ctx.workspaceId, entityId, e.source, e.messageId ?? null, e.from ?? null, e.to ?? null, e.subject ?? null, e.sentAt ?? null, (e.text ?? "").slice(0, 100_000)]);
  await log(ctx, "email.receive", { entityId, target: e.subject ?? "(no subject)" });
  return row!.id;
}

export async function searchEmails(ctx: Ctx, f: { entityId?: string; query?: string; from?: string; after?: string; before?: string; hasAttachments?: boolean; limit?: number }) {
  return q<EmailRow & { snippet: string }>(
    `select id, entity_id, from_addr, to_addr, subject, sent_at, has_attachments, left(coalesce(body_text,''), 240) as snippet
     from emails where workspace_id = $1
       and ($2::uuid is null or entity_id = $2)
       and ($3::text is null or subject ilike '%' || $3 || '%' or body_text ilike '%' || $3 || '%')
       and ($4::text is null or from_addr ilike '%' || $4 || '%')
       and ($5::date is null or coalesce(sent_at, created_at) >= $5)
       and ($6::date is null or coalesce(sent_at, created_at) < $6)
       and ($7::boolean is null or has_attachments = $7)
     order by coalesce(sent_at, created_at) desc limit $8`,
    [ctx.workspaceId, f.entityId ?? null, f.query ?? null, f.from ?? null, f.after ?? null, f.before ?? null, f.hasAttachments ?? null, Math.min(f.limit ?? 25, 100)]);
}

export async function getEmail(ctx: Ctx, id: string) {
  const e = await one<EmailRow>(`select id, entity_id, from_addr, to_addr, subject, sent_at, body_text, has_attachments from emails where id = $1 and workspace_id = $2`, [id, ctx.workspaceId]).catch(() => undefined);
  if (!e) throw new NotFound("Email not found.");
  const attachments = await q<{ id: string; file_name: string; mime: string; size: number }>(
    `select id, file_name, mime, size from documents where email_id = $1 and deleted_at is null`, [id]);
  return { ...e, attachments };
}

/** Every document still waiting in an inbox, across the workspace. */
export async function listWorkspaceInbox(ctx: Ctx) {
  return q<Doc & { entity_name: string }>(
    `select d.id, d.entity_id, d.email_id, d.kind, d.file_name, d.mime, d.size, d.status, d.source, d.created_at, en.name as entity_name,
       e.subject as email_subject, e.from_addr as email_from
     from documents d join entities en on en.id = d.entity_id left join emails e on e.id = d.email_id
     where d.workspace_id = $1 and d.status = 'inbox' and d.deleted_at is null and en.deleted_at is null
     order by d.created_at desc limit 500`, [ctx.workspaceId]);
}
