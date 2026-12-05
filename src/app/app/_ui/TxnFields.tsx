import { GST_CLASSES } from "@/lib/tax-core/gst";
import { todayNz } from "@/lib/tax-core/periods";
import type { PaymentMethod, Txn } from "@/lib/services/ledger";

/** The fields of one transaction, shared by the inbox and the transactions page. */
export function TxnFields({ t, cards, idPrefix = "t" }: { t?: Partial<Txn>; cards: PaymentMethod[]; idPrefix?: string }) {
  const f = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="form-grid">
      {t?.id ? <input type="hidden" name="id" value={t.id} /> : null}
      <div className="field"><label htmlFor={f("date")}>Date</label><input id={f("date")} name="date" type="date" required defaultValue={t?.date ?? todayNz()} /></div>
      <div className="field">
        <label htmlFor={f("dir")}>Kind</label>
        <select id={f("dir")} name="direction" defaultValue={t?.direction ?? "purchase"}><option value="purchase">Purchase or expense</option><option value="sale">Sale or income</option></select>
      </div>
      <div className="field"><label htmlFor={f("sup")}>Supplier or customer</label><input id={f("sup")} name="supplier" defaultValue={t?.counterparty ?? ""} autoComplete="off" /></div>
      <div className="field"><label htmlFor={f("inv")}>Invoice number</label><input id={f("inv")} name="invoice_no" defaultValue={t?.invoice_no ?? ""} /></div>
      <div className="field"><label htmlFor={f("amt")}>Amount in NZD, incl. GST</label><input id={f("amt")} name="amount_nzd" inputMode="decimal" required defaultValue={t?.amount_nzd ?? ""} placeholder="0.00" /></div>
      <div className="field">
        <label htmlFor={f("cls")}>GST class</label>
        <select id={f("cls")} name="gst_class" defaultValue={t?.gst_class ?? "unclassified"}>
          {GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={f("card")}>Paid with</label>
        <select id={f("card")} name="payment_method_id" defaultValue={t?.payment_method_id ?? ""}>
          <option value="">Not recorded</option>
          {cards.map((c) => <option key={c.id} value={c.id}>{c.label}{c.last4 ? ` ending ${c.last4}` : ""}{c.owner_kind === "person" ? " (personal)" : ""}</option>)}
        </select>
        <p className="help">A personal card adds the cost to the shareholder account.</p>
      </div>
      <div className="field">
        <label htmlFor={f("st")}>Status</label>
        <select id={f("st")} name="status" defaultValue={t?.status ?? "draft"}><option value="draft">Draft</option><option value="confirmed">Checked</option></select>
      </div>
      <div className="field field--wide"><label htmlFor={f("desc")}>Description</label><input id={f("desc")} name="description" defaultValue={t?.description ?? ""} /></div>
      <details className="disclose field--wide">
        <summary>More: GST amount, private use, foreign currency</summary>
        <div className="form-grid form-grid--3">
          <div className="field"><label htmlFor={f("gst")}>GST amount</label><input id={f("gst")} name="gst_amount" inputMode="decimal" defaultValue={t?.gst_amount ?? ""} placeholder="Worked out" /></div>
          <div className="field"><label htmlFor={f("pp")}>Private use %</label><input id={f("pp")} name="private_pct" inputMode="numeric" defaultValue={t?.private_pct ?? "0"} /></div>
          <div className="field"><label htmlFor={f("cur")}>Currency</label><input id={f("cur")} name="currency" defaultValue={t?.currency ?? "NZD"} maxLength={3} /></div>
          <div className="field"><label htmlFor={f("fx")}>Foreign amount</label><input id={f("fx")} name="amount_foreign" inputMode="decimal" defaultValue={t?.amount_foreign ?? ""} /></div>
          <div className="field field--wide"><label htmlFor={f("notes")}>Notes</label><input id={f("notes")} name="notes" defaultValue={t?.notes ?? ""} /></div>
        </div>
      </details>
    </div>
  );
}
