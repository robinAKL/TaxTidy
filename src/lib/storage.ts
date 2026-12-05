import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Local disk in development. In production set STORAGE_DIR to a mounted volume, or replace these two
// functions with an S3-compatible client (Supabase Storage, Cloudflare R2): the rest of the app only calls them.
const ROOT = process.env.STORAGE_DIR ?? ".data/files";

export async function putFile(key: string, data: Buffer) {
  const p = path.join(ROOT, key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}

export async function getFile(key: string): Promise<Buffer> {
  return readFile(path.join(ROOT, key));
}

export async function extractText(mime: string, data: Buffer): Promise<string | null> {
  try {
    if (mime === "application/pdf") {
      const { extractText: pdf, getDocumentProxy } = await import("unpdf");
      const doc = await getDocumentProxy(new Uint8Array(data));
      const { text } = await pdf(doc, { mergePages: true });
      return (Array.isArray(text) ? text.join("\n") : text).slice(0, 50_000);
    }
    if (mime.startsWith("text/") || mime === "message/rfc822") return data.toString("utf8").slice(0, 50_000);
  } catch (e) {
    console.warn("[taxtidy] text extraction failed", e);
  }
  return null;
}
