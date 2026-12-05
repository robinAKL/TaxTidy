import Link from "next/link";
import { session } from "../_lib/session";
import { listActivity } from "@/lib/services/workflow";
import { listEntities } from "@/lib/services/entities";
import { actionText, fmtDateTime } from "@/lib/format";
import { Empty, PageHead } from "../_ui/bits";

export const metadata = { title: "Activity" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ by?: string; entity?: string }> }) {
  const { by, entity } = await searchParams;
  const { ctx } = await session();
  const [rows, entities] = await Promise.all([
    listActivity(ctx, { limit: 300, actorKind: by === "agent" || by === "user" ? by : undefined, entityId: entity || undefined }),
    listEntities(ctx),
  ]);
  return (
    <>
      <PageHead title="Activity" lead="Every change, by every person and agent. This is how a new agent picks up where the last one stopped." />
      <section className="panel panel--flush">
        <form className="filter panel__pad" method="get">
          <label>Who<select name="by" defaultValue={by ?? ""}><option value="">Everyone</option><option value="agent">Agents</option><option value="user">People</option></select></label>
          <label>Entity<select name="entity" defaultValue={entity ?? ""}><option value="">All</option>{entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
          <button className="btn btn--quiet btn--sm" type="submit">Apply</button>
          {by || entity ? <Link className="small" href="/app/activity">Clear</Link> : null}
        </form>
        {rows.length === 0 ? <Empty title="Nothing recorded yet" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Entity</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="small nowrap">{fmtDateTime(a.created_at)}</td>
                    <td>{a.actor_label}{a.actor_kind === "agent" ? <> <span className="badge">agent</span></> : null}</td>
                    <td>{actionText(a.action)}{a.target && !/^[0-9a-f-]{36}$/.test(a.target) ? <div className="muted small">{a.target}</div> : null}</td>
                    <td className="small">{a.entity_id ? <Link href={`/app/e/${a.entity_id}`}>{a.entity_name}</Link> : <span className="muted">Workspace</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
