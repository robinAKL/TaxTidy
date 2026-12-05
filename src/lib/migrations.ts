// Each entry is one migration; statements are separated by ";\n". Never edit an applied entry: append a new one.
export const MIGRATIONS: string[] = [
  `
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  created_at timestamptz not null default now()
);
create table login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index login_codes_email on login_codes (email, created_at desc);
create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table memberships (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner','admin','approver','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create table invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email text not null,
  role text not null,
  invited_by uuid references users(id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create table entities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('company','individual','sole_trader','partnership','trust')),
  name text not null,
  ird_number text,
  gst_registered boolean not null default false,
  gst_number text,
  gst_frequency text check (gst_frequency in ('monthly','two_monthly','six_monthly')),
  gst_period_end_month int check (gst_period_end_month between 1 and 12),
  gst_basis text check (gst_basis in ('invoice','payments','hybrid')),
  gst_registered_from date,
  balance_date text not null default '03-31',
  nzbn text,
  company_number text,
  inbound_alias text unique,
  notes text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table entity_relations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  from_entity uuid not null references entities(id) on delete cascade,
  to_entity uuid not null references entities(id) on delete cascade,
  kind text not null check (kind in ('shareholder','director','employee')),
  share_pct numeric(6,3)
);
create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  label text not null,
  last4 text,
  owner_kind text not null check (owner_kind in ('entity','person')),
  owner_entity_id uuid references entities(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  gst_number text,
  gst_valid boolean,
  is_overseas boolean not null default false,
  default_class text,
  notes text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table emails (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  source text not null,
  message_id text,
  from_addr text,
  to_addr text,
  subject text,
  sent_at timestamptz,
  body_text text,
  has_attachments boolean not null default false,
  created_at timestamptz not null default now()
);
create table documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  email_id uuid references emails(id) on delete set null,
  kind text not null default 'other' check (kind in ('invoice','receipt','credit_note','statement','return','other')),
  file_name text not null,
  mime text not null,
  size int not null,
  storage_key text not null,
  sha256 text not null,
  extracted_text text,
  status text not null default 'inbox' check (status in ('inbox','processed','ignored')),
  source text not null default 'upload',
  uploaded_by text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index documents_dedup on documents (entity_id, sha256) where deleted_at is null;
create table tax_periods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  tax_type text not null check (tax_type in ('GST','IR3','IR4','PAYE','PROV')),
  start_date date not null,
  end_date date not null,
  due_date date not null,
  unique (entity_id, tax_type, start_date)
);
create table filings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  period_id uuid not null unique references tax_periods(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started','in_progress','ready_for_review','approved','submitted','settled')),
  figures jsonb,
  figures_hash text,
  confirmation_no text,
  submitted_at timestamptz,
  submitted_by text,
  settled_at date,
  settlement_amount numeric(14,2),
  updated_at timestamptz not null default now()
);
create table approvals (
  id uuid primary key default gen_random_uuid(),
  filing_id uuid not null references filings(id) on delete cascade,
  figures_hash text not null,
  approved_by uuid not null references users(id),
  approved_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text
);
create table transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  document_id uuid references documents(id) on delete set null,
  direction text not null default 'purchase' check (direction in ('purchase','sale')),
  date date not null,
  supplier_id uuid references suppliers(id) on delete set null,
  counterparty text,
  invoice_no text,
  description text,
  currency text not null default 'NZD',
  amount_foreign numeric(14,2),
  amount_nzd numeric(14,2) not null,
  gst_amount numeric(14,2) not null default 0,
  gst_class text not null default 'unclassified' check (gst_class in ('unclassified','claimable','offshore_no_gst','zero_rated','exempt','personal','not_this_entity','capital')),
  period_id uuid references tax_periods(id) on delete set null,
  deductible_pct numeric(5,2) not null default 100,
  private_pct numeric(5,2) not null default 0,
  payment_method_id uuid references payment_methods(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','confirmed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index transactions_entity_date on transactions (entity_id, date);
create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  person_label text not null,
  date date not null,
  amount numeric(14,2) not null,
  kind text not null check (kind in ('shareholder_paid','reimbursement','salary','dividend','loan','other')),
  description text,
  transaction_id uuid unique references transactions(id) on delete cascade,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table questions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  filing_id uuid references filings(id) on delete set null,
  text text not null,
  status text not null default 'open' check (status in ('open','answered')),
  answer text,
  raised_by text not null,
  answered_by text,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create table progress_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  entity_id uuid not null references entities(id) on delete cascade,
  filing_id uuid references filings(id) on delete set null,
  step text not null,
  note text,
  next_step text,
  actor text not null,
  created_at timestamptz not null default now()
);
create table activity_log (
  id bigserial primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  actor_kind text not null check (actor_kind in ('user','agent','system')),
  actor_label text not null,
  user_id uuid,
  action text not null,
  entity_id uuid,
  target text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index activity_ws_time on activity_log (workspace_id, created_at desc);
create table api_tokens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  token_hash text not null unique,
  prefix text not null,
  can_write boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
)
`,
  // 2: mailboxes the agents search with their own Gmail or Outlook connection; dedupe imported emails.
  `
create table mailboxes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null check (provider in ('gmail', 'outlook')),
  address text not null,
  entity_ids uuid[] not null default '{}',
  notes text,
  checked_until date,
  last_checked_at timestamptz,
  last_checked_by text,
  created_at timestamptz not null default now(),
  unique (workspace_id, address)
);
alter table emails add column mailbox text;
create unique index emails_entity_message on emails (entity_id, message_id) where message_id is not null
`,
];
