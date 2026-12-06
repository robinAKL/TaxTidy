import Link from "next/link";
import { Plus } from "lucide-react";
import { session } from "../../../_lib/session";
import { getTransaction, listPaymentMethods, listTransactions } from "@/lib/services/ledger";
import { GST_CLASSES } from "@/lib/tax-core/gst";
import { money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Back, ClassBadge, Empty } from "../../../_ui/bits";
import { Submit } from "../../../_ui/client";
import { TxnFields } from "../../../_ui/TxnFields";
import { bulkTransactionsAction, saveTransactionAction } from "../../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Transactions") };
}
type SP = { q?: string; class?: string; status?: string; from?: string; to?: string; dir?: string; edit?: string; add?: string };

export default async function TransactionsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { ctx } = await session();
  const t = await getT();
  const [rows, cards] = await Promise.all([
    listTransactions(ctx, id, { search: sp.q, gstClass: sp.class, status: sp.status, from: sp.from, to: sp.to, direction: sp.dir }),
    listPaymentMethods(ctx, id),
  ]);
  const editing = sp.edit ? await getTransaction(ctx, sp.edit).catch(() => null) : null;
  const base = `/app/e/${id}/transactions`;
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["edit", "add", "ok", "err", "undo"].includes(k)) as [string, string][]).toString();
  const here = qs ? `${base}?${qs}` : base;
  const filtered = Boolean(sp.q || sp.class || sp.status || sp.from || sp.to || sp.dir);
  const total = rows.reduce((a, x) => a + Number(x.amount_nzd) * (x.direction === "sale" ? 1 : -1), 0);
  const gst = rows.reduce((a, x) => a + Number(x.gst_amount), 0);

  return (
    <>
      {editing || sp.add ? (
        <section className="panel" aria-labelledby="edit-title">
          <div className="panel__head"><h2 id="edit-title">{editing ? t("Edit transaction") : t("Add a transaction")}</h2><Link href={here} className="small">{t("Cancel")}</Link></div>
          <form action={saveTransactionAction} className="form">
            <Back to={here} /><input type="hidden" name="entity_id" value={id} />
            {editing?.document_id ? <input type="hidden" name="document_id" value={editing.document_id} /> : null}
            <TxnFields txn={editing ?? undefined} cards={cards} />
            <div className="actions"><Submit pending={t("Saving")}>{editing ? t("Save changes") : t("Add transaction")}</Submit></div>
          </form>
        </section>
      ) : null}

      <section className="panel panel--flush" aria-labelledby="tx-title">
        <div className="panel__head">
          <h2 id="tx-title">{t("Transactions")}</h2>
          {ctx.canWrite && !sp.add && !editing ? <Link className="btn btn--card btn--sm" href={`${here}${qs ? "&" : "?"}add=1`}><Plus size={14} aria-hidden />{t("Add")}</Link> : null}
        </div>
        <form className="filter panel__pad" method="get" action={base} role="search">
          <label>{t("Search")}<input name="q" defaultValue={sp.q} placeholder={t("Supplier, invoice, note")} /></label>
          <label>{t("GST class")}
            <select name="class" defaultValue={sp.class ?? ""}><option value="">{t("Any")}</option>{GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}</select>
          </label>
          <label>{t("Kind")}<select name="dir" defaultValue={sp.dir ?? ""}><option value="">{t("Both")}</option><option value="purchase">{t("Purchases")}</option><option value="sale">{t("Sales")}</option></select></label>
          <label>{t("From")}<input type="date" name="from" defaultValue={sp.from} /></label>
          <label>{t("To")}<input type="date" name="to" defaultValue={sp.to} /></label>
          <button className="btn btn--quiet btn--sm" type="submit">{t("Apply")}</button>
          {filtered ? <Link href={base} className="small">{t("Clear")}</Link> : null}
        </form>
        {rows.length === 0 ? (
          <Empty title={filtered ? t("No transactions match") : t("No transactions yet")}
            action={ctx.canWrite && !filtered ? <Link className="btn btn--ink" href={`${base}?add=1`}>{t("Add the first one")}</Link> : undefined}>
            {filtered ? t("Try a wider date range or clear the filters.") : t("Sort a document from the inbox, add one by hand, or let an agent read your invoices and record them.")}
          </Empty>
        ) : (
          <form action={bulkTransactionsAction}>
            <Back to={here} /><input type="hidden" name="entity_id" value={id} />
            {ctx.canWrite ? (
              <div className="filter panel__pad bulk">
                <label>{t("For the ticked rows")}
                  <select name="gst_class" defaultValue=""><option value="">{t("Set GST class")}</option>{GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}</select>
                </label>
                <Submit className="btn btn--card btn--sm" name="op" value="classify" pending={t("Applying")}>{t("Apply")}</Submit>
                <Submit className="btn btn--quiet btn--sm" name="op" value="confirm" pending={t("Saving")}>{t("Mark as checked")}</Submit>
                <Submit className="btn btn--quiet btn--sm" name="op" value="delete" pending={t("Removing")}>{t("Remove")}</Submit>
              </div>
            ) : null}
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {ctx.canWrite ? <th scope="col"><span className="visually-hidden">{t("Select")}</span></th> : null}
                    <th scope="col">{t("Date")}</th><th scope="col">{t("Supplier or customer")}</th><th scope="col">{t("GST class")}</th><th scope="col">{t("Paid with")}</th>
                    <th scope="col" className="num">{t("Amount")}</th><th scope="col" className="num">GST</th><th scope="col"><span className="visually-hidden">{t("Actions")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id}>
                      {ctx.canWrite ? <td><input className="row-check" type="checkbox" name="ids" value={x.id} aria-label={t("Select {name} {date}", { name: x.counterparty ?? t("transaction"), date: t.date(x.date) })} /></td> : null}
                      <td className="small nowrap">{t.date(x.date)}</td>
                      <td>
                        <span className="strong">{x.counterparty ?? t("Unknown")}</span>{x.status === "confirmed" ? <span className="badge badge--quiet">{t("checked")}</span> : null}
                        <div className="muted small">{[x.invoice_no, x.description, x.document_name].filter(Boolean).join(t(", ")) || (x.direction === "sale" ? t("Sale") : t("Purchase"))}</div>
                      </td>
                      <td><ClassBadge value={x.gst_class} /></td>
                      <td className="small">{x.payment_label ?? <span className="muted">{t("Not recorded")}</span>}{x.paid_by_person ? <div className="muted small">{t("personal")}</div> : null}</td>
                      <td className="num">{x.direction === "sale" ? "" : "-"}{money(x.amount_nzd)}{x.currency !== "NZD" && x.amount_foreign ? <div className="muted small">{x.currency} {x.amount_foreign}</div> : null}</td>
                      <td className="num">{Number(x.gst_amount) ? money(x.gst_amount) : <span className="muted">0.00</span>}</td>
                      <td>
                        {ctx.canWrite ? (
                          <div className="actions row-actions">
                            <Link className="btn btn--quiet btn--sm" href={`${here}${qs ? "&" : "?"}edit=${x.id}`}>{t("Edit")}</Link>
                            <button className="btn btn--quiet btn--sm" type="submit" name="op" value={`remove:${x.id}`} aria-label={t("Remove {name}", { name: x.counterparty ?? t("transaction") })}>{t("Remove")}</button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    {ctx.canWrite ? <td /> : null}
                    <td colSpan={4}>{filtered ? t.n(rows.length, "{n} matching transaction", "{n} matching transactions") : t.n(rows.length, "{n} transaction", "{n} transactions")}</td>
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
