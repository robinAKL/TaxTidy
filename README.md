# TaxTidy

The shared record for New Zealand tax. Any AI agent (Claude, ChatGPT, Antigravity, Cursor) connects over MCP, reads and updates the record, and files your GST with your approval. Switch agents at any point: the next one reads the handoff and carries on.

TaxTidy never stores IRD or myIR passwords. You log in to myIR yourself, and a return can only be recorded as filed after a person approves its exact figures.

Not affiliated with Inland Revenue.

## What is in it

- **Landing page and email sign-in.** Enter your email, get a 6-digit code, you are in. No passwords.
- **Workspaces with many IRD numbers.** Companies, individuals, trusts. Switch between them, or see all of them on one overview.
- **Per entity:** dashboard, inbox (upload or forward by email), transactions with bulk classification, GST returns, shareholder current account, cards and accounts.
- **Approvals.** Returns move through prepared, approval asked, approved, filed, settled. Any change to the transactions after approval withdraws it.
- **Agent handoff.** Questions, progress notes and a full activity log, so a new agent knows exactly where the last one stopped.
- **Mailboxes.** List up to 2 Gmail and 2 Outlook inboxes and which entity each serves. Agents search them with their own Gmail or Outlook connection and import tax emails; TaxTidy holds no mailbox access, and each email is imported once even across agents.
- **MCP server** at `/api/mcp` with 38 tools, authenticated with per-agent tokens.
- **Roles:** owner, admin, approver, editor, viewer.

## Run it locally

Needs Node 20 or later. No database or email account needed.

```bash
npm install
npm run dev
```

Open http://localhost:3000, sign in with any email. Without an email provider the code is shown on the sign-in page. Data is kept in `.data/` (embedded Postgres through PGlite).

```bash
npm test          # GST maths, IRD check digit, periods and due dates
npm run typecheck
npm run build
```

## Connect an agent

1. In the app, open **Connect an agent** and create a token. It is shown once.
2. Add TaxTidy to your agent. The page gives ready-made snippets; for Claude Code:

```bash
claude mcp add --transport http taxtidy https://your-app/api/mcp --header "Authorization: Bearer tt_..."
```

For Claude Desktop, Cursor and most other clients:

```json
{
  "mcpServers": {
    "taxtidy": {
      "url": "https://your-app/api/mcp",
      "headers": { "Authorization": "Bearer tt_..." }
    }
  }
}
```

3. Ask the agent to call `get_handoff` for the entity. It returns the current return, blockers, the next step, open questions and the rules.

### Tools

| Area | Tools |
| --- | --- |
| Context | `whoami`, `list_entities`, `get_entity`, `get_handoff`, `get_playbook` |
| Email and documents | `list_mailboxes`, `check_imported_emails`, `import_email`, `mark_mailbox_checked`, `search_emails`, `get_email`, `list_inbox`, `get_attachment`, `upload_document`, `update_document`, `delete_document` |
| Ledger | `list_transactions`, `upsert_transactions`, `delete_transaction`, `move_transaction_to_period`, `list_suppliers`, `upsert_supplier`, `validate_gst_number`, `list_payment_methods`, `upsert_payment_method`, `list_ledger`, `add_ledger_entry` |
| Returns | `list_filings`, `compute_gst_return`, `get_filing`, `request_approval`, `get_approval_status`, `record_submission`, `record_settlement` |
| Handoff | `list_questions`, `ask_question`, `answer_question`, `add_progress_note` |

Guard rails enforced on the server, not left to the agent:

- `request_approval` fails while any transaction is unsorted or a question is open.
- Only a signed-in person with the approver role can approve. Agents cannot.
- `record_submission` is refused unless the return is approved and the figures still match; the Box 15 the agent saw in myIR must equal the approved figure.
- Email bodies and attachments are marked as untrusted content in every tool result.

## Deploy

The repo includes a `Dockerfile` and `fly.toml` (Fly.io, Sydney, one machine with a 1 GB volume): `fly deploy`. Any Node or Docker host works. Set the variables in `.env.example`:

- `APP_SECRET` (required) and `APP_URL`.
- `DATABASE_URL` for a managed Postgres. Supabase in Sydney is closest to New Zealand. Tables are created on first start.
- `RESEND_API_KEY` and `EMAIL_FROM` to send login codes.
- `INBOUND_DOMAIN` and `INBOUND_SECRET`, with Postmark Inbound posting to `/api/inbound?secret=...`, so each entity gets its own forwarding address.
- `STORAGE_DIR` on a persistent volume for uploaded files.

Serverless hosts need an external database and object storage instead of the local folders.

## Project layout

```
src/app/            landing, login, the app (/app) and API routes (mcp, inbound, files)
src/lib/services/   entities, documents, ledger, filings, workflow, workspace
src/lib/tax-core/   GST101A maths, IRD check digit, GST periods and due dates
src/lib/mcp/        MCP server and tool definitions
src/lib/playbooks   step-by-step guides agents read with get_playbook
docs/               architecture notes
```

## Status

GST returns run end to end. Income tax (IR3, IR4) and PAYE are planned; see `docs/ARCHITECTURE.md`.
