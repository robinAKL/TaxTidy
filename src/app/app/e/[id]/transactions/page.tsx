import Link from "next/link";
import { Plus } from "lucide-react";
import { session } from "../../../_lib/session";
import { getTransaction, listPaymentMethods, listTransactions } from "@/lib/services/ledger";
import { GST_CLASSES } from "@/lib/tax-core/gst";
import { fmtDate, money } from "@/lib/format";
import { Back, ClassBadge, Empty } from "../../../_ui/bits";
import { Submit } from "../../../_ui/client";
import { TxnFields } from "../../../_ui/TxnFields";
import { bulkTransactionsAction, saveTransactionAction } from "../../../actions";

export const metadata = { title: "Transactions" };
type SP = { q?: string; class?: string; status?: string; from?: string; to?: string; dir?: string; edit?: string; add?: string };

export default async function TransactionsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { ctx } = await session();
  const [rows, cards] = await Promise.all([
    listTransactions(ctx, id, { search: sp.q, gstClass: sp.class, status: sp.status, from: sp.from, to: sp.to, direction: sp.dir }),
    listPaymentMethods(ctx, id),
  ]);
  const editing = sp.edit ? await getTransaction(ctx, sp.edit).catch(() => null) : null;
  const base = `/app/e/${id}/transactions`;
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["edit", "add", "ok", "err", "undo"].includes(k)) as [string, string][]).toString();
  const here = qs ? `${base}?${qs}` : base;
  const filtered = Boolean(sp.q || sp.class || sp.status || sp.from || sp.to || sp.dir);
  const total = rows.reduce((a, t) => a + Number(t.amount_nzd) * (t.direction === "sale" ? 1 : -1), 0);
  const gst = rows.reduce((a, t) => a + Number(t.gst_amount), 0);

  return (
    <>
      {editing || sp.add ? (
        <section className="panel" aria-labelledby="edit-title">
          <div className="panel__head"><h2 id="edit-title">{editing ? "Edit transaction" : "Add a transaction"}</h2><Link href={here} className="small">Cancel</Link></div>
          <form action={saveTransactionAction} className="form">
            <Back to={here} /><input type="hidden" name="entity_id" value={id} />
            {editing?.document_id ? <input type="hidden" name="document_id" value={editing.document_id} /> : null}
            <TxnFields t={editing ?? undefined} cards={cards} />
            <div className="actions"><Submit>{editing ? "Save changes" : "Add transaction"}</Submit></div>
          </form>
        </section>
      ) : null}

      <section className="panel panel--flush" aria-labelledby="tx-title">
        <div className="panel__head">
          <h2 id="tx-title">Transactions</h2>
          {ctx.canWrite && !sp.add && !editing ? <Link className="btn btn--card btn--sm" href={`${here}${qs ? "&" : "?"}add=1`}><Plus size={14} aria-hidden />Add</Link> : null}
        </div>
        <form className="filter panel__pad" method="get" action={base} role="search">
          <label>Search<input name="q" defaultValue={sp.q} placeholder="Supplier, invoice, note" /></label>
          <label>GST class
            <select name="class" defaultValue={sp.class ?? ""}><option value="">Any</option>{GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
          </label>
          <label>Kind<select name="dir" defaultValue={sp.dir ?? ""}><option value="">Both</option><option value="purchase">Purchases</option><option value="sale">Sales</option></select></label>
          <label>From<input type="date" name="from" defaultValue={sp.from} /></label>
          <label>To<input type="date" name="to" defaultValue={sp.to} /></label>
          <button className="btn btn--quiet btn--sm" type="submit">Apply</button>
          {filtered ? <Link href={base} className="small">Clear</Link> : null}
        </form>
        {rows.length === 0 ? (
          <Empty title={filtered ? "No transactions match" : "No transactions yet"}
            action={ctx.canWrite && !filtered ? <Link className="btn btn--ink" href={`${base}?add=1`}>Add the first one</Link> : undefined}>
            {filtered ? "Try a wider date range or clear the filters." : "Sort a document from the inbox, add one by hand, or let an agent read your invoices and record them."}
          </Empty>
        ) : (
          <form action={bulkTransactionsAction}>
            <Back to={here} /><input type="hidden" name="entity_id" value={id} />
            {ctx.canWrite ? (
              <div className="filter panel__pad bulk">
                <label>For the ticked rows
                  <select name="gst_class" defaultValue=""><option value="">Set GST class</option>{GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
                </label>
                <Submit className="btn btn--card btn--sm" name="op" value="classify" pending="Applying">Apply</Submit>
                <Submit className="btn btn--quiet btn--sm" name="op" value="confirm" pending="Saving">Mark as checked</Submit>
                <Submit className="btn btn--quiet btn--sm" name="op" value="delete" pending="Removing">Remove</Submit>
              </div>
            ) : null}
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {ctx.canWrite ? <th scope="col"><span className="visually-hidden">Select</span></th> : null}
                    <th scope="col">Date</th><th scope="col">Supplier or customer</th><th scope="col">GST class</th><th scope="col">Paid with</th>
                    <th scope="col" className="num">Amount</th><th scope="col" className="num">GST</th><th scope="col"><span className="visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id}>
                      {ctx.canWrite ? <td><input className="row-check" type="checkbox" name="ids" value={t.id} aria-label={`Select ${t.counterparty ?? "transaction"} ${t.date}`} /></td> : null}
                      <td className="small nowrap">{fmtDate(t.date)}</td>
                      <td>
                        <span className="strong">{t.counterparty ?? "Unknown"}</span>{t.status === "confirmed" ? <span className="badge badge--quiet">checked</span> : null}
                        <div className="muted small">{[t.invoice_no, t.description, t.document_name].filter(Boolean).join(", ") || (t.direction === "sale" ? "Sale" : "Purchase")}</div>
                      </td>
                      <td><ClassBadge value={t.gst_class} /></td>
                      <td className="small">{t.payment_label ?? <span className="muted">Not recorded</span>}{t.paid_by_person ? <div className="muted small">personal</div> : null}</td>
                      <td className="num">{t.direction === "sale" ? "" : "-"}{money(t.amount_nzd)}{t.currency !== "NZD" && t.amount_foreign ? <div className="muted small">{t.currency} {t.amount_foreign}</div> : null}</td>
                      <td className="num">{Number(t.gst_amount) ? money(t.gst_amount) : <span className="muted">0.00</span>}</td>
                      <td>
                        {ctx.canWrite ? (
                          <div className="actions row-actions">
                            <Link className="btn btn--quiet btn--sm" href={`${here}${qs ? "&" : "?"}edit=${t.id}`}>Edit</Link>
                            <button className="btn btn--quiet btn--sm" type="submit" name="op" value={`remove:${t.id}`} aria-label={`Remove ${t.counterparty ?? "transaction"}`}>Remove</button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    {ctx.canWrite ? <td /> : null}
                    <td colSpan={4}>{rows.length} transaction{rows.length === 1 ? "" : "s"}{filtered ? " matching" : ""}</td>
                    <td className="num">{money(total)}</td><td className="num">{money(gst)}</td><td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
