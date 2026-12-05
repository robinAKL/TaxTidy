import { isAdmin, session } from "../../../_lib/session";
import { getEntity, inboundAddress, listEntities } from "@/lib/services/entities";
import { listPaymentMethods } from "@/lib/services/ledger";
import { Back, Empty } from "../../../_ui/bits";
import { ConfirmButton, CopyButton, Submit } from "../../../_ui/client";
import { EntityForm } from "../../../_ui/EntityForm";
import { deleteEntityAction, deletePaymentMethodAction, savePaymentMethodAction, updateEntityAction } from "../../../actions";

export const metadata = { title: "Details" };

export default async function EntitySettings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, ws } = await session();
  const [e, cards, all] = await Promise.all([getEntity(ctx, id), listPaymentMethods(ctx, id), listEntities(ctx)]);
  const back = `/app/e/${id}/settings`;
  const people = all.filter((x) => x.kind === "individual");

  return (
    <div className="grid-2">
      <section className="panel" aria-labelledby="d-title">
        <h2 id="d-title">Details</h2>
        <EntityForm action={updateEntityAction} entity={e} back={back} submitLabel="Save details" disabled={!ctx.canWrite} />
      </section>
      <div className="stack">
        <section className="panel" aria-labelledby="fw-title">
          <h2 id="fw-title">Inbound email</h2>
          <div className="inline-form"><code className="secret grow">{inboundAddress(e)}</code><CopyButton text={inboundAddress(e)} /></div>
          <p className="help">Set a forwarding rule in your mailbox for invoices, or forward them one at a time.</p>
        </section>

        <section className="panel panel--flush" aria-labelledby="pm-title">
          <div className="panel__head"><h2 id="pm-title">Cards and accounts</h2></div>
          <p className="panel__pad muted small">Mark a card as personal and every cost paid with it is added to the shareholder account.</p>
          {cards.length === 0 ? <Empty title="No cards yet">Add the company card and any personal cards used for company costs. Only the last four digits are kept.</Empty> : (
            <table className="table">
              <thead><tr><th scope="col">Card or account</th><th scope="col">Belongs to</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {cards.map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}{c.last4 ? <span className="muted"> ending {c.last4}</span> : null}</td>
                    <td>{c.owner_kind === "person" ? `Personal${c.owner_name ? `, ${c.owner_name}` : ""}` : "This entity"}</td>
                    <td>{ctx.canWrite ? (
                      <form action={deletePaymentMethodAction}><Back to={back} /><input type="hidden" name="id" value={c.id} />
                        <ConfirmButton className="btn btn--quiet btn--sm" message={`Remove ${c.label}? Transactions keep their history.`}>Remove</ConfirmButton>
                      </form>
                    ) : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {ctx.canWrite ? (
            <form action={savePaymentMethodAction} className="form panel__pad">
              <Back to={back} /><input type="hidden" name="entity_id" value={id} />
              <div className="form-grid">
                <div className="field"><label htmlFor="pl">Name</label><input id="pl" name="label" required placeholder="Visa" /></div>
                <div className="field"><label htmlFor="p4">Last four digits</label><input id="p4" name="last4" inputMode="numeric" maxLength={4} pattern="\d{4}" /></div>
                <div className="field">
                  <label htmlFor="po">Belongs to</label>
                  <select id="po" name="owner_kind" defaultValue="entity"><option value="entity">This entity</option><option value="person">A shareholder, personally</option></select>
                </div>
                <div className="field">
                  <label htmlFor="pe">Which person</label>
                  <select id="pe" name="owner_entity_id" defaultValue=""><option value="">Not linked</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <p className="help">Add the shareholder as an individual entity to link them.</p>
                </div>
              </div>
              <div className="actions"><Submit className="btn btn--card">Add card</Submit></div>
            </form>
          ) : null}
        </section>

        {isAdmin(ws.role) ? (
          <section className="panel danger-zone" aria-labelledby="del-title">
            <h2 id="del-title">Remove this entity</h2>
            <p className="muted small">Its documents, transactions and returns are hidden from everyone in the workspace. Type the name to confirm.</p>
            <form action={deleteEntityAction} className="inline-form">
              <Back to={back} /><input type="hidden" name="id" value={id} /><input type="hidden" name="name" value={e.name} />
              <label htmlFor="confirm" className="visually-hidden">Type {e.name}</label>
              <input id="confirm" name="confirm" placeholder={e.name} autoComplete="off" required />
              <Submit className="btn btn--danger" pending="Removing">Remove</Submit>
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}
