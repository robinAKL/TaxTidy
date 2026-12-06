import { session } from "../../../_lib/session";
import { listLedger } from "@/lib/services/ledger";
import { todayNz } from "@/lib/tax-core/periods";
import { money } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Back, Empty } from "../../../_ui/bits";
import { ConfirmButton, Submit } from "../../../_ui/client";
import { addLedgerAction, deleteLedgerAction } from "../../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Shareholder account") };
}
const KIND: Record<string, string> = {
  shareholder_paid: "Paid by shareholder", reimbursement: "Reimbursed", salary: "Salary", dividend: "Dividend", loan: "Loan to company", other: "Other",
};

export default async function LedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const t = await getT();
  const { rows, balance } = await listLedger(ctx, id);
  const back = `/app/e/${id}/ledger`;
  const people = [...new Set(rows.map((r) => r.person_label))];

  return (
    <div className="grid-2">
      <section className="panel panel--flush" aria-labelledby="l-title">
        <div className="panel__head"><h2 id="l-title">{t("Shareholder current account")}</h2></div>
        <div className="panel__pad">
          <div className="sheet-total">
            <span>{balance >= 0 ? t("The company owes the shareholder") : t("The shareholder owes the company")}</span>
            <strong>{money(Math.abs(balance))}</strong>
          </div>
        </div>
        {rows.length === 0 ? (
          <Empty title={t("No entries yet")}>
            {t("Costs paid with a personal card land here by themselves once the card is marked personal under Details. Record reimbursements as you pay them.")}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("Date")}</th><th scope="col">{t("Entry")}</th><th scope="col" className="num">{t("Amount")}</th><th scope="col" className="num">{t("Balance")}</th><th scope="col"><span className="visually-hidden">{t("Actions")}</span></th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const plus = r.kind === "shareholder_paid" || r.kind === "loan";
                  return (
                    <tr key={r.id}>
                      <td className="small nowrap">{t.date(r.date)}</td>
                      <td>{KIND[r.kind] ? t(KIND[r.kind]) : r.kind}<div className="muted small">{[r.person_label, r.description].filter(Boolean).join(t(", "))}</div></td>
                      <td className="num">{plus ? "" : "-"}{money(r.amount)}</td>
                      <td className="num">{money(r.balance)}</td>
                      <td>
                        {ctx.canWrite && !r.transaction_id ? (
                          <form action={deleteLedgerAction}><Back to={back} /><input type="hidden" name="id" value={r.id} />
                            <ConfirmButton className="btn btn--quiet btn--sm" message={t("Remove this entry from the shareholder account?")}>{t("Remove")}</ConfirmButton>
                          </form>
                        ) : r.transaction_id ? <span className="muted small">{t("from a transaction")}</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {ctx.canWrite ? (
        <section className="panel" aria-labelledby="add-title">
          <h2 id="add-title">{t("Record an entry")}</h2>
          <p className="muted small">{t("A reimbursement lowers what the company owes. A loan or a cost the shareholder paid raises it.")}</p>
          <form action={addLedgerAction} className="form">
            <Back to={back} /><input type="hidden" name="entity_id" value={id} />
            <div className="field">
              <label htmlFor="lk">{t("Kind")}</label>
              <select id="lk" name="kind" defaultValue="reimbursement">{Object.entries(KIND).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
            </div>
            <div className="form-grid">
              <div className="field"><label htmlFor="ld">{t("Date")}</label><input id="ld" name="date" type="date" required defaultValue={todayNz()} /></div>
              <div className="field"><label htmlFor="la">{t("Amount")}</label><input id="la" name="amount" inputMode="decimal" required placeholder="0.00" /></div>
            </div>
            <div className="field">
              <label htmlFor="lp">{t("Shareholder")}</label>
              <input id="lp" name="person_label" required list="people" defaultValue={people[0] ?? ""} />
              <datalist id="people">{people.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div className="field"><label htmlFor="lx">{t("Description")}</label><input id="lx" name="description" placeholder={t("Transfer from the GST refund")} /></div>
            <div className="actions"><Submit pending={t("Saving")}>{t("Add entry")}</Submit></div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
