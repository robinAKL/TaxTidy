import { session } from "../../../_lib/session";
import { listLedger } from "@/lib/services/ledger";
import { todayNz } from "@/lib/tax-core/periods";
import { fmtDate, money } from "@/lib/format";
import { Back, Empty } from "../../../_ui/bits";
import { ConfirmButton, Submit } from "../../../_ui/client";
import { addLedgerAction, deleteLedgerAction } from "../../../actions";

export const metadata = { title: "Shareholder account" };
const KIND: Record<string, string> = {
  shareholder_paid: "Paid by shareholder", reimbursement: "Reimbursed", salary: "Salary", dividend: "Dividend", loan: "Loan to company", other: "Other",
};

export default async function LedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const { rows, balance } = await listLedger(ctx, id);
  const back = `/app/e/${id}/ledger`;
  const people = [...new Set(rows.map((r) => r.person_label))];

  return (
    <div className="grid-2">
      <section className="panel panel--flush" aria-labelledby="l-title">
        <div className="panel__head"><h2 id="l-title">Shareholder current account</h2></div>
        <div className="panel__pad">
          <div className="sheet-total">
            <span>{balance >= 0 ? "The company owes the shareholder" : "The shareholder owes the company"}</span>
            <strong>{money(Math.abs(balance))}</strong>
          </div>
        </div>
        {rows.length === 0 ? (
          <Empty title="No entries yet">
            Costs paid with a personal card land here by themselves once the card is marked personal under Details. Record reimbursements as you pay them.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Date</th><th scope="col">Entry</th><th scope="col" className="num">Amount</th><th scope="col" className="num">Balance</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const plus = r.kind === "shareholder_paid" || r.kind === "loan";
                  return (
                    <tr key={r.id}>
                      <td className="small nowrap">{fmtDate(r.date)}</td>
                      <td>{KIND[r.kind] ?? r.kind}<div className="muted small">{[r.person_label, r.description].filter(Boolean).join(", ")}</div></td>
                      <td className="num">{plus ? "" : "-"}{money(r.amount)}</td>
                      <td className="num">{money(r.balance)}</td>
                      <td>
                        {ctx.canWrite && !r.transaction_id ? (
                          <form action={deleteLedgerAction}><Back to={back} /><input type="hidden" name="id" value={r.id} />
                            <ConfirmButton className="btn btn--quiet btn--sm" message="Remove this entry from the shareholder account?">Remove</ConfirmButton>
                          </form>
                        ) : r.transaction_id ? <span className="muted small">from a transaction</span> : null}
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
          <h2 id="add-title">Record an entry</h2>
          <p className="muted small">A reimbursement lowers what the company owes. A loan or a cost the shareholder paid raises it.</p>
          <form action={addLedgerAction} className="form">
            <Back to={back} /><input type="hidden" name="entity_id" value={id} />
            <div className="field">
              <label htmlFor="lk">Kind</label>
              <select id="lk" name="kind" defaultValue="reimbursement">{Object.entries(KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </div>
            <div className="form-grid">
              <div className="field"><label htmlFor="ld">Date</label><input id="ld" name="date" type="date" required defaultValue={todayNz()} /></div>
              <div className="field"><label htmlFor="la">Amount</label><input id="la" name="amount" inputMode="decimal" required placeholder="0.00" /></div>
            </div>
            <div className="field">
              <label htmlFor="lp">Shareholder</label>
              <input id="lp" name="person_label" required list="people" defaultValue={people[0] ?? ""} />
              <datalist id="people">{people.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div className="field"><label htmlFor="lx">Description</label><input id="lx" name="description" placeholder="Transfer from the GST refund" /></div>
            <div className="actions"><Submit>Add entry</Submit></div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
