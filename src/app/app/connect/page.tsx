import { headers } from "next/headers";
import { session } from "../_lib/session";
import { listTokens } from "@/lib/services/workspace";
import { fmtDateTime } from "@/lib/format";
import { Back, Empty, PageHead } from "../_ui/bits";
import { ConfigSnippets, ConfirmButton, TokenCreator } from "../_ui/client";
import { revokeTokenAction } from "../actions";

export const metadata = { title: "Connect an agent" };

export default async function Connect() {
  const { ctx } = await session();
  const tokens = await listTokens(ctx);
  const h = await headers();
  const origin = process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = `${origin.replace(/\/$/, "")}/api/mcp`;
  return (
    <>
      <PageHead title="Connect an agent" lead="Give Claude, ChatGPT, Antigravity or any MCP client a token. It reads and updates this workspace, and every step it takes is logged under its name." />
      <div className="grid-2">
        <div className="stack">
          <section className="panel" aria-labelledby="new-title">
            <h2 id="new-title">New token</h2>
            <TokenCreator canWrite={ctx.canWrite} url={url} />
          </section>
          <section className="panel" aria-labelledby="cfg-title">
            <h2 id="cfg-title">Add TaxTidy to your agent</h2>
            <p className="muted small">Paste one of these, with your token in place of the placeholder. Then ask the agent to call get_handoff for the entity you want to work on.</p>
            <ConfigSnippets url={url} />
          </section>
        </div>
        <div className="stack">
          <section className="panel panel--flush" aria-labelledby="tok-title">
            <div className="panel__head"><h2 id="tok-title">Connected agents</h2></div>
            {tokens.length === 0 ? <Empty title="No agents connected">Create a token to connect the first one.</Empty> : (
              <table className="table">
                <thead><tr><th scope="col">Agent</th><th scope="col">Last used</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {tokens.map((t) => (
                    <tr key={t.id}>
                      <td>{t.name}<div className="muted small">{t.prefix}, {t.can_write ? "can change records" : "read only"}, made by {t.email}</div></td>
                      <td className="small">{t.last_used_at ? fmtDateTime(t.last_used_at) : <span className="muted">Never</span>}</td>
                      <td>
                        <form action={revokeTokenAction}><Back to="/app/connect" /><input type="hidden" name="id" value={t.id} />
                          <ConfirmButton message={`Disconnect ${t.name}? Its token stops working at once.`}>Disconnect</ConfirmButton>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="panel" aria-labelledby="rules-title">
            <h2 id="rules-title">What agents can and cannot do</h2>
            <ul className="list small">
              <li>Read and add documents, transactions, suppliers and notes for every entity in this workspace.</li>
              <li>Find invoices in the mailboxes you list under Mailboxes, using the agent&apos;s own Gmail or Outlook connection, and import them. TaxTidy never gets mailbox access.</li>
              <li>Ask for approval. Only a person can approve a return, and only approved figures can be recorded as filed.</li>
              <li>They never receive your IRD password. You log in to myIR yourself.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
