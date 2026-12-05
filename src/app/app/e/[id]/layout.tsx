import { session, orNotFound } from "../../_lib/session";
import { getEntity } from "@/lib/services/entities";
import { one } from "@/lib/db";
import { KIND_LABEL } from "@/lib/format";
import { Tabs } from "../../_ui/client";

export default async function EntityLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await session();
  const e = await orNotFound(getEntity(ctx, id));
  const c = await one<{ inbox: number; unsorted: number }>(`select
    (select count(*)::int from documents where entity_id = $1 and status = 'inbox' and deleted_at is null) as inbox,
    (select count(*)::int from transactions where entity_id = $1 and gst_class = 'unclassified' and deleted_at is null) as unsorted`, [id]);
  const base = `/app/e/${id}`;
  return (
    <>
      <header className="entity-head">
        <div className="page-head__text">
          <h1>{e.name}</h1>
          <p className="muted">
            {KIND_LABEL[e.kind]}{e.ird_number ? `, IRD ${e.ird_number}` : ", no IRD number yet"}
            {e.gst_registered ? `, GST registered` : ", not GST registered"}
          </p>
        </div>
        <Tabs items={[
          { href: base, label: "Dashboard", exact: true },
          { href: `${base}/inbox`, label: "Inbox", count: c?.inbox },
          { href: `${base}/transactions`, label: "Transactions", count: c?.unsorted },
          { href: `${base}/returns`, label: "Returns" },
          { href: `${base}/ledger`, label: "Shareholder account" },
          { href: `${base}/settings`, label: "Details" },
        ]} />
      </header>
      {children}
    </>
  );
}
