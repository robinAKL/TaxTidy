// Display helpers shared by the app screens. Dates are ISO strings; NZ formatting.
export { money } from "./tax-core/money";
import { daysUntil } from "./tax-core/periods";

const d = new Intl.DateTimeFormat("en-NZ", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dt = new Intl.DateTimeFormat("en-NZ", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Pacific/Auckland" });

export function fmtDate(iso: string | null | undefined) {
  if (!iso) return "";
  const v = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(v.getTime()) ? iso : d.format(v);
}

export function fmtDateTime(iso: string | Date | null | undefined) {
  if (!iso) return "";
  const v = new Date(iso);
  return Number.isNaN(v.getTime()) ? String(iso) : dt.format(v);
}

export function dueText(iso: string) {
  const n = daysUntil(iso);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  if (n > 1) return `Due in ${n} days`;
  return `${-n} day${n === -1 ? "" : "s"} overdue`;
}

export function periodText(start: string, end: string) {
  return `${fmtDate(start)} to ${fmtDate(end)}`;
}

export function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const KIND_LABEL: Record<string, string> = { company: "Company", individual: "Individual", sole_trader: "Sole trader", partnership: "Partnership", trust: "Trust" };
export const FREQ_LABEL: Record<string, string> = { monthly: "Monthly", two_monthly: "Every two months", six_monthly: "Every six months" };

const ACTIONS: Record<string, string> = {
  "entity.create": "added the entity", "entity.update": "updated the entity details", "entity.delete": "removed the entity",
  "document.add": "added a document", "document.update": "updated a document", "document.delete": "removed a document", "document.restore": "restored a document",
  "email.receive": "received an email", "transactions.upsert": "saved transactions", "transaction.delete": "removed a transaction",
  "transaction.restore": "restored a transaction", "transactions.bulk_update": "updated transactions in bulk",
  "supplier.create": "added a supplier", "supplier.update": "updated a supplier", "payment_method.save": "saved a payment method",
  "payment_method.delete": "removed a payment method", "ledger.add": "added a shareholder account entry", "ledger.delete": "removed a shareholder account entry",
  "filing.draft_saved": "worked out the return", "filing.approval_requested": "asked for approval", "filing.approved": "approved the return",
  "filing.sent_back": "sent the return back", "filing.approval_revoked": "approval was withdrawn because the figures changed",
  "filing.submitted": "recorded the filing with IRD", "filing.settled": "recorded the payment or refund",
  "question.ask": "asked a question", "question.answer": "answered a question", "progress.note": "left a progress note",
  "workspace.rename": "renamed the workspace", "member.invite": "invited someone", "member.role": "changed a role", "member.remove": "removed a member",
  "token.create": "connected an agent", "mailbox.add": "listed a mailbox", "mailbox.update": "changed a mailbox", "mailbox.remove": "removed a mailbox",
  "mailbox.checked": "searched a mailbox", "token.revoke": "disconnected an agent",
};
export const actionText = (a: string) => ACTIONS[a] ?? a.replace(/[._]/g, " ");
