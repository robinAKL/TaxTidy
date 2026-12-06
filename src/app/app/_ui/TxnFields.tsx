import { GST_CLASSES } from "@/lib/tax-core/gst";
import { todayNz } from "@/lib/tax-core/periods";
import type { PaymentMethod, Txn } from "@/lib/services/ledger";
import { getT } from "@/lib/i18n/server";

/** The fields of one transaction, shared by the inbox and the transactions page. */
export async function TxnFields({ txn, cards, idPrefix = "t" }: { txn?: Partial<Txn>; cards: PaymentMethod[]; idPrefix?: string }) {
  const t = await getT();
  const f = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="form-grid">
      {txn?.id ? <input type="hidden" name="id" value={txn.id} /> : null}
      <div className="field"><label htmlFor={f("date")}>{t("Date")}</label><input id={f("date")} name="date" type="date" required defaultValue={txn?.date ?? todayNz()} /></div>
      <div className="field">
        <label htmlFor={f("dir")}>{t("Kind")}</label>
        <select id={f("dir")} name="direction" defaultValue={txn?.direction ?? "purchase"}><option value="purchase">{t("Purchase or expense")}</option><option value="sale">{t("Sale or income")}</option></select>
      </div>
      <div className="field"><label htmlFor={f("sup")}>{t("Supplier or customer")}</label><input id={f("sup")} name="supplier" defaultValue={txn?.counterparty ?? ""} autoComplete="off" /></div>
      <div className="field"><label htmlFor={f("inv")}>{t("Invoice number")}</label><input id={f("inv")} name="invoice_no" defaultValue={txn?.invoice_no ?? ""} /></div>
      <div className="field"><label htmlFor={f("amt")}>{t("Amount in NZD, incl. GST")}</label><input id={f("amt")} name="amount_nzd" inputMode="decimal" required defaultValue={txn?.amount_nzd ?? ""} placeholder="0.00" /></div>
      <div className="field">
        <label htmlFor={f("cls")}>{t("GST class")}</label>
        <select id={f("cls")} name="gst_class" defaultValue={txn?.gst_class ?? "unclassified"}>
          {GST_CLASSES.map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={f("card")}>{t("Paid with")}</label>
        <select id={f("card")} name="payment_method_id" defaultValue={txn?.payment_method_id ?? ""}>
          <option value="">{t("Not recorded")}</option>
          {cards.map((c) => <option key={c.id} value={c.id}>{c.label}{c.last4 ? ` ${t("ending {last4}", { last4: c.last4 })}` : ""}{c.owner_kind === "person" ? ` ${t("(personal)")}` : ""}</option>)}
        </select>
        <p className="help">{t("A personal card adds the cost to the shareholder account.")}</p>
      </div>
      <div className="field">
        <label htmlFor={f("st")}>{t("Status")}</label>
        <select id={f("st")} name="status" defaultValue={txn?.status ?? "draft"}><option value="draft">{t("Draft")}</option><option value="confirmed">{t("Checked")}</option></select>
      </div>
      <div className="field field--wide"><label htmlFor={f("desc")}>{t("Description")}</label><input id={f("desc")} name="description" defaultValue={txn?.description ?? ""} /></div>
      <details className="disclose field--wide">
        <summary>{t("More: GST amount, private use, foreign currency")}</summary>
        <div className="form-grid form-grid--3">
          <div className="field"><label htmlFor={f("gst")}>{t("GST amount")}</label><input id={f("gst")} name="gst_amount" inputMode="decimal" defaultValue={txn?.gst_amount ?? ""} placeholder={t("Worked out")} /></div>
          <div className="field"><label htmlFor={f("pp")}>{t("Private use %")}</label><input id={f("pp")} name="private_pct" inputMode="numeric" defaultValue={txn?.private_pct ?? "0"} /></div>
          <div className="field"><label htmlFor={f("cur")}>{t("Currency")}</label><input id={f("cur")} name="currency" defaultValue={txn?.currency ?? "NZD"} maxLength={3} /></div>
          <div className="field"><label htmlFor={f("fx")}>{t("Foreign amount")}</label><input id={f("fx")} name="amount_foreign" inputMode="decimal" defaultValue={txn?.amount_foreign ?? ""} /></div>
          <div className="field field--wide"><label htmlFor={f("notes")}>{t("Notes")}</label><input id={f("notes")} name="notes" defaultValue={txn?.notes ?? ""} /></div>
        </div>
      </details>
    </div>
  );
}
