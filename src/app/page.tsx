import Link from "next/link";
import "../styles/landing.css";
import { currentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { LangToggle } from "@/lib/i18n/client";

export const dynamic = "force-dynamic";

const MCP_SNIPPET = `{
  "mcpServers": {
    "taxtidy": {
      "url": "https://taxtidy.club/api/mcp",
      "headers": {
        "Authorization": "Bearer tt_your_token"
      }
    }
  }
}`;

export default async function Landing() {
  const [user, t] = await Promise.all([currentUser(), getT()]);
  const primary = user ? { href: "/app", label: t("Open your desk") } : { href: "/login", label: t("Start with your email") };
  return (
    <div className="lp">
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="visually-hidden">
        <filter id="press">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.15" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" result="ink" />
          <feOffset in="ink" dx="0.6" dy="0.8" result="wall" />
          <feComposite in="ink" in2="wall" operator="over" />
        </filter>
      </svg>

      <header className="slab">
        <div className="container slab__in">
          <Link href="/" className="wordmark">TaxTidy</Link>
          <nav aria-label={t("Main")}>
            <a className="link" href="#how">{t("How a return moves")}</a>
            <a className="link" href="#agents">{t("Switching agents")}</a>
            <a className="link" href="#questions">{t("Questions")}</a>
            {user ? null : <Link className="link" href="/login">{t("Sign in")}</Link>}
            <LangToggle className="lang-btn" />
            <Link className="btn btn--ink" href={primary.href}>{user ? t("Open your desk") : t("Sign up")}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__col container">
            <p className="hero__figure">
              <span className="hero__amount fig" aria-label={t("643 dollars 87 cents")}>$643.87<small>NZD</small></span>
              <span className="pressed" aria-hidden="true">{t("Refunded")}</span>
            </p>
            <h1 id="hero-title">{t("Refunded after one sentence to an agent.")}</h1>
            <p className="lead">{t("TaxTidy keeps your NZ tax records so any AI agent can file.")}</p>
            <div className="hero__actions">
              <Link className="btn btn--ink" href={primary.href}>{primary.label}</Link>
              <a className="btn btn--card" href="#how">{t("Watch a return go through")}</a>
            </div>
            <p className="hero__source">{t("One founder's GST return for October and November 2026, Box 15 as filed in myIR.")}</p>
          </div>
        </section>

        <section id="how" className="sec" aria-labelledby="how-title">
          <div className="container run">
            <div className="run__pin">
              <h2 id="how-title">{t("The agent does the work. You approve the number.")}</h2>
              <p>{t("Claude, ChatGPT or Antigravity sorts and files. TaxTidy holds every invoice, figure and decision, so nothing lives only in a chat.")}</p>
            </div>
            <ol className="run__steps">
              <li className="step">
                <h3>{t("Invoices arrive")}</h3>
                <p>{t("Your agent finds them in your Gmail or Outlook, or you drop them in.")}</p>
                <div className="stock sheet" aria-label={t("Example inbox")}>
                  <div className="sheet__title"><span>{t("Inbox")}</span><span className="sheet__meta">{t("From {sender}", { sender: "accounts@harbourstudio.co.nz" })}</span></div>
                  <ul className="rows">
                    <li><span>{t("Desk rent, December")}</span><span className="sheet__meta">PDF</span><span className="fig">$560.05</span></li>
                    <li><span>Microsoft 365 Business</span><span className="sheet__meta">PDF</span><span className="fig">$30.18</span></li>
                    <li><span>{t("Car hire, 22 Sep to 22 Oct")}</span><span className="sheet__meta">PDF</span><span className="fig">$636.80</span></li>
                  </ul>
                </div>
              </li>
              <li className="step">
                <h3>{t("The agent sorts them")}</h3>
                <p>{t("Claimable, overseas with no GST, or personal. Supplier GST numbers are checked as it goes.")}</p>
                <div className="stock sheet" aria-label={t("Example classification")}>
                  <ul className="rows">
                    <li><span>{t("Desk rent")}</span><span className="tag">{t("GST claimable")}</span><span className="fig">$73.05</span></li>
                    <li><span>{t("Design software, US")}</span><span className="tag">{t("Overseas, no GST")}</span><span className="fig">$0.00</span></li>
                    <li><span>{t("Taxi home")}</span><span className="tag">{t("Personal")}</span><span className="fig">$0.00</span></li>
                  </ul>
                </div>
              </li>
              <li className="step">
                <h3>{t("You approve the exact figures")}</h3>
                <p>{t("Change one transaction and the approval is withdrawn until you look again.")}</p>
                <div className="stock sheet" aria-label={t("Example approval")}>
                  <div className="sheet__title"><span>{t("GST, 1 October to 30 November")}</span><span className="sheet__meta">{t("Due 15 Jan")}</span></div>
                  <ul className="rows">
                    <li><span>{t("Box 11, purchases incl. GST")}</span><span /><span className="fig">$4,936.33</span></li>
                    <li><span>{t("Box 12, GST on purchases")}</span><span /><span className="fig">$643.87</span></li>
                  </ul>
                  <div className="total"><span>{t("Box 15, refund")}</span><span className="fig">-$643.87</span></div>
                  <span className="status">{t("Approved by you")}</span>
                </div>
              </li>
              <li className="step">
                <h3>{t("The agent files, TaxTidy keeps the receipt")}</h3>
                <p>{t("You log in to myIR yourself. The agent enters the approved figures and records the confirmation.")}</p>
                <div className="stock sheet" aria-label={t("Example filing record")}>
                  <div className="sheet__title"><span>{t("Filed with IRD")}</span><span className="fig">1-234-567-890</span></div>
                  <p className="sheet__meta">{t("Recorded by the agent on 3 December, figures matched the approval.")}</p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section id="agents" className="sec sec--alt" aria-labelledby="agents-title">
          <div className="container handoff">
            <div className="handoff__text">
              <h2 id="agents-title">{t("Change agents halfway. Nothing is lost.")}</h2>
              <p>{t("Every agent starts by reading the handoff: where the return stands, what is left, and what it must ask you.")}</p>
            </div>
            <div className="cards">
              <article className="stock card">
                <span className="card__tab">{t("Tuesday")}</span>
                <span className="card__who">Claude</span>
                <dl>
                  <dt>{t("Did")}</dt><dd>{t("Sorted 31 of 33 invoices")}</dd>
                  <dt>{t("Asked")}</dt><dd>{t("Whose card paid for the car hire?")}</dd>
                  <dt>{t("Next")}</dt><dd>{t("Two receipts need a card owner")}</dd>
                </dl>
              </article>
              <article className="stock card">
                <span className="card__tab">{t("Thursday")}</span>
                <span className="card__who">ChatGPT</span>
                <dl>
                  <dt>{t("Read")}</dt><dd>{t("The handoff and your answer")}</dd>
                  <dt>{t("Did")}</dt><dd>{t("Finished the last two, computed the return")}</dd>
                  <dt>{t("Next")}</dt><dd>{t("Waiting for your approval")}</dd>
                </dl>
              </article>
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="desk-title">
          <div className="container">
            <div className="sec__head">
              <h2 id="desk-title">{t("Every IRD number on one desk")}</h2>
              <p>{t("Companies, sole traders, trusts and your own IR3, each with its own records and its own approvers.")}</p>
            </div>
            <div className="table-wrap">
              <table className="desk-table">
                <caption>{t("An example workspace")}</caption>
                <thead><tr><th scope="col">{t("Entity")}</th><th scope="col">{t("Return")}</th><th scope="col">{t("Due")}</th><th scope="col">{t("Where it stands")}</th></tr></thead>
                <tbody>
                  <tr><td>Harbour Studio Ltd</td><td>{t("GST, two-monthly")}</td><td className="fig">{t.date("2027-01-15")}</td><td>{t("Waiting for your approval")}</td></tr>
                  <tr><td>Harbour Studio Ltd</td><td>IR4</td><td className="fig">{t.date("2027-07-07")}</td><td>{t("Collecting the year")}</td></tr>
                  <tr><td>Mere Tane</td><td>{t("IR3, shareholder salary")}</td><td className="fig">{t.date("2027-07-07")}</td><td>{t("Not started")}</td></tr>
                  <tr><td>Kauri Lane Trust</td><td>{t("GST, six-monthly")}</td><td className="fig">{t.date("2027-04-28")}</td><td>{t("Two questions for you")}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="questions" className="sec sec--alt" aria-labelledby="qa-title">
          <div className="container qa">
            <h2 id="qa-title">{t("Before you connect an agent")}</h2>
            <dl>
              <div className="qa__row"><dt>{t("Does TaxTidy log in to IRD?")}</dt><dd>{t("No. You log in to myIR yourself. TaxTidy never sees or stores an IRD password.")}</dd></div>
              <div className="qa__row"><dt>{t("Can an agent file without me?")}</dt><dd>{t("No. A return can only be recorded as filed after a person approves those exact figures.")}</dd></div>
              <div className="qa__row"><dt>{t("Which agents work with it?")}</dt><dd>{t("Any agent that speaks MCP: Claude, ChatGPT, Cursor, Antigravity and others. Each gets its own token you can revoke.")}</dd></div>
              <div className="qa__row"><dt>{t("How do invoices get in?")}</dt><dd>{t("Your agent searches your Gmail or Outlook with its own connection and brings each invoice in, never the same one twice. You can also drag them into the inbox yourself.")}</dd></div>
              <div className="qa__row"><dt>{t("Is this tax advice?")}</dt><dd>{t("No. TaxTidy keeps the records and does the arithmetic. Check anything unusual with your accountant.")}</dd></div>
            </dl>
          </div>
        </section>

        <section className="sec board" aria-labelledby="connect-title">
          <div className="container close">
            <div className="close__text">
              <h2 id="connect-title">{t("Connect your agent with one block of config")}</h2>
              <p>{t("Create a workspace, add your company or yourself, make a token, paste this into your agent.")}</p>
              <Link className="btn btn--card" href={primary.href}>{user ? t("Open your desk") : t("Create your workspace")}</Link>
            </div>
            <pre className="code" aria-label={t("MCP configuration example")}><span className="code__label">mcp.json</span>{MCP_SNIPPET}</pre>
          </div>
        </section>
      </main>

      <footer className="mast">
        <div className="container">
          <p className="mast__word" aria-hidden="true">TaxTidy</p>
          <div className="mast__row">
            <nav aria-label={t("Footer")}>
              <Link href="/login">{t("Sign in")}</Link>
              <a href="#how">{t("How a return moves")}</a>
              <a href="#questions">{t("Questions")}</a>
            </nav>
            <p>{t("Not affiliated with Inland Revenue. Records and arithmetic, not tax advice.")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
