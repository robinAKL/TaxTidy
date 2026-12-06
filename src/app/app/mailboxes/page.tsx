import { isAdmin, session } from "../_lib/session";
import { listEntities } from "@/lib/services/entities";
import { listMailboxes, MAX_PER_PROVIDER, PROVIDERS } from "@/lib/services/mailboxes";
import { getT } from "@/lib/i18n/server";
import { Back, Empty, PageHead } from "../_ui/bits";
import { ConfirmButton, Submit } from "../_ui/client";
import { addMailboxAction, removeMailboxAction, updateMailboxAction } from "../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Mailboxes") };
}

export default async function Mailboxes() {
  const { ctx, ws } = await session();
  const t = await getT();
  const [boxes, entities] = await Promise.all([listMailboxes(ctx), listEntities(ctx)]);
  const admin = isAdmin(ws.role);
  const back = "/app/mailboxes";
  const left = PROVIDERS.map((p) => ({ ...p, free: MAX_PER_PROVIDER - boxes.filter((b) => b.provider === p.value).length }));
  const canAdd = left.some((p) => p.free > 0);
  const sep = t.locale === "zh" ? "、" : ", ";

  return (
    <>
      <PageHead title={t("Mailboxes")} lead={t("List the Gmail and Outlook inboxes your invoices arrive in, up to {n} of each. Your agent searches them with its own email connection; TaxTidy never gets access to them.", { n: MAX_PER_PROVIDER })} />
      <div className="grid-2">
        <section className="panel panel--flush" aria-labelledby="mb-title">
          <div className="panel__head"><h2 id="mb-title">{t("Listed mailboxes")}</h2><span className="muted small">{left.map((p) => t("{label} {a} of {b}", { label: p.label, a: MAX_PER_PROVIDER - p.free, b: MAX_PER_PROVIDER })).join(sep)}</span></div>
          {boxes.length === 0 ? (
            <Empty title={t("No mailboxes yet")}>{t("Add the inbox that receives your supplier invoices. Agents then know where to look, and which entity each email belongs to.")}</Empty>
          ) : (
            <ul className="list panel__pad">
              {boxes.map((b) => (
                <li key={b.id}>
                  <div className="panel__head">
                    <p><span className="badge">{b.provider === "gmail" ? "Gmail" : "Outlook"}</span> <strong>{b.address}</strong></p>
                    {admin ? (
                      <form action={removeMailboxAction}><Back to={back} /><input type="hidden" name="id" value={b.id} />
                        <ConfirmButton className="btn btn--quiet btn--sm" message={t("Stop listing {address}? Emails already imported stay in TaxTidy.", { address: b.address })}>{t("Remove")}</ConfirmButton>
                      </form>
                    ) : null}
                  </div>
                  <p className="meta">
                    <span>{b.entity_names?.length ? t("For {names}", { names: b.entity_names.join(sep) }) : t("Not linked to an entity yet")}</span>
                    <span>{b.checked_until ? t("Searched up to {date} by {who}, {when}", { date: t.date(b.checked_until), who: b.last_checked_by ?? "", when: t.dateTime(b.last_checked_at) }) : t("Not searched yet")}</span>
                  </p>
                  {admin && entities.length ? (
                    <details className="disclose">
                      <summary>{t("Change which entities it serves")}</summary>
                      <form action={updateMailboxAction} className="form">
                        <Back to={back} /><input type="hidden" name="id" value={b.id} />
                        <fieldset className="checks"><legend className="visually-hidden">{t("Entities")}</legend>
                          {entities.map((e) => <label key={e.id} className="check"><input type="checkbox" name="entity_ids" value={e.id} defaultChecked={b.entity_ids.includes(e.id)} />{e.name}</label>)}
                        </fieldset>
                        <div className="field"><label htmlFor={`n-${b.id}`}>{t("Note for agents")}</label><input id={`n-${b.id}`} name="notes" defaultValue={b.notes ?? ""} placeholder={t("Supplier invoices go to the Invoices label")} /></div>
                        <Submit className="btn btn--card btn--sm">{t("Save")}</Submit>
                      </form>
                    </details>
                  ) : b.notes ? <p className="small muted">{b.notes}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="stack">
          {admin ? (
            <section className="panel" aria-labelledby="add-title">
              <h2 id="add-title">{t("Add a mailbox")}</h2>
              {canAdd ? (
                <form action={addMailboxAction} className="form">
                  <Back to={back} />
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="provider">{t("Provider")}</label>
                      <select id="provider" name="provider" defaultValue={left.find((p) => p.free > 0)?.value}>
                        {left.map((p) => <option key={p.value} value={p.value} disabled={p.free <= 0}>{p.free <= 0 ? t("{label} ({n} listed)", { label: p.label, n: MAX_PER_PROVIDER }) : p.label}</option>)}
                      </select>
                    </div>
                    <div className="field"><label htmlFor="address">{t("Email address")}</label><input id="address" name="address" type="email" autoComplete="off" required /></div>
                  </div>
                  {entities.length ? (
                    <fieldset className="checks"><legend className="label">{t("Invoices here belong to")}</legend>
                      {entities.map((e) => <label key={e.id} className="check"><input type="checkbox" name="entity_ids" value={e.id} defaultChecked={entities.length === 1} />{e.name}</label>)}
                    </fieldset>
                  ) : <p className="help">{t("Add an entity first to link the mailbox to it.")}</p>}
                  <div className="field"><label htmlFor="notes">{t("Note for agents")}</label><input id="notes" name="notes" placeholder={t("Supplier invoices go to the Invoices label")} /></div>
                  <div className="actions"><Submit>{t("Add mailbox")}</Submit></div>
                </form>
              ) : <p className="muted">{t("All four places are used. Remove a mailbox to add another.")}</p>}
            </section>
          ) : null}
          <section className="panel" aria-labelledby="how-title">
            <h2 id="how-title">{t("How your agent uses them")}</h2>
            <ol className="list small">
              <li>{t("Connect Gmail or Outlook inside your agent: Claude and ChatGPT have built-in connectors for both.")}</li>
              <li>{t("Ask it to collect invoices for an entity. It reads this list, searches from where the last agent stopped, and imports each tax email with its attachments.")}</li>
              <li>{t("The same email is never imported twice, even when you switch agents.")}</li>
              <li>{t("You can see every import in the entity inbox and in Activity.")}</li>
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
