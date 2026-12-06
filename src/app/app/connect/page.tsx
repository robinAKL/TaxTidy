import { headers } from "next/headers";
import { session } from "../_lib/session";
import { listTokens } from "@/lib/services/workspace";
import { getT } from "@/lib/i18n/server";
import { Back, Empty, PageHead } from "../_ui/bits";
import { ConfigSnippets, ConfirmButton, TokenCreator } from "../_ui/client";
import { revokeTokenAction } from "../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Connect an agent") };
}

export default async function Connect() {
  const { ctx } = await session();
  const t = await getT();
  const tokens = await listTokens(ctx);
  const h = await headers();
  const origin = process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = `${origin.replace(/\/$/, "")}/api/mcp`;
  return (
    <>
      <PageHead title={t("Connect an agent")} lead={t("Give Claude, ChatGPT, Antigravity or any MCP client a token. It reads and updates this workspace, and every step it takes is logged under its name.")} />
      <div className="grid-2">
        <div className="stack">
          <section className="panel" aria-labelledby="new-title">
            <h2 id="new-title">{t("New token")}</h2>
            <TokenCreator canWrite={ctx.canWrite} url={url} />
          </section>
          <section className="panel" aria-labelledby="cfg-title">
            <h2 id="cfg-title">{t("Add TaxTidy to your agent")}</h2>
            <p className="muted small">{t("Paste one of these, with your token in place of the placeholder. Then ask the agent to call get_handoff for the entity you want to work on.")}</p>
            <ConfigSnippets url={url} />
          </section>
        </div>
        <div className="stack">
          <section className="panel panel--flush" aria-labelledby="tok-title">
            <div className="panel__head"><h2 id="tok-title">{t("Connected agents")}</h2></div>
            {tokens.length === 0 ? <Empty title={t("No agents connected")}>{t("Create a token to connect the first one.")}</Empty> : (
              <table className="table">
                <thead><tr><th scope="col">{t("Agent")}</th><th scope="col">{t("Last used")}</th><th scope="col"><span className="visually-hidden">{t("Actions")}</span></th></tr></thead>
                <tbody>
                  {tokens.map((tok) => (
                    <tr key={tok.id}>
                      <td>{tok.name}<div className="muted small">{t(tok.can_write ? "{prefix}, can change records, made by {email}" : "{prefix}, read only, made by {email}", { prefix: tok.prefix, email: tok.email })}</div></td>
                      <td className="small">{tok.last_used_at ? t.dateTime(tok.last_used_at) : <span className="muted">{t("Never")}</span>}</td>
                      <td>
                        <form action={revokeTokenAction}><Back to="/app/connect" /><input type="hidden" name="id" value={tok.id} />
                          <ConfirmButton message={t("Disconnect {name}? Its token stops working at once.", { name: tok.name })}>{t("Disconnect")}</ConfirmButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="panel" aria-labelledby="rules-title">
            <h2 id="rules-title">{t("What agents can and cannot do")}</h2>
            <ul className="list small">
              <li>{t("Read and add documents, transactions, suppliers and notes for every entity in this workspace.")}</li>
              <li>{t("Find invoices in the mailboxes you list under Mailboxes, using the agent's own Gmail or Outlook connection, and import them. TaxTidy never gets mailbox access.")}</li>
              <li>{t("Ask for approval. Only a person can approve a return, and only approved figures can be recorded as filed.")}</li>
              <li>{t("They never receive your IRD password. You log in to myIR yourself.")}</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
