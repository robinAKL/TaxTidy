import Link from "next/link";
import { session } from "../_lib/session";
import { listActivity } from "@/lib/services/workflow";
import { listEntities } from "@/lib/services/entities";
import { actionText } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { Empty, PageHead } from "../_ui/bits";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Activity") };
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ by?: string; entity?: string }> }) {
  const { by, entity } = await searchParams;
  const { ctx } = await session();
  const t = await getT();
  const [rows, entities] = await Promise.all([
    listActivity(ctx, { limit: 300, actorKind: by === "agent" || by === "user" ? by : undefined, entityId: entity || undefined }),
    listEntities(ctx),
  ]);
  return (
    <>
      <PageHead title={t("Activity")} lead={t("Every change, by every person and agent. This is how a new agent picks up where the last one stopped.")} />
      <section className="panel panel--flush">
        <form className="filter panel__pad" method="get">
          <label>{t("Who")}<select name="by" defaultValue={by ?? ""}><option value="">{t("Everyone")}</option><option value="agent">{t("Agents")}</option><option value="user">{t("People")}</option></select></label>
          <label>{t("Entity")}<select name="entity" defaultValue={entity ?? ""}><option value="">{t("All")}</option>{entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
          <button className="btn btn--quiet btn--sm" type="submit">{t("Apply")}</button>
          {by || entity ? <Link className="small" href="/app/activity">{t("Clear")}</Link> : null}
        </form>
        {rows.length === 0 ? <Empty title={t("Nothing recorded yet")} /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("When")}</th><th scope="col">{t("Who")}</th><th scope="col">{t("What")}</th><th scope="col">{t("Entity")}</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="small nowrap">{t.dateTime(a.created_at)}</td>
                    <td>{a.actor_label}{a.actor_kind === "agent" ? <> <span className="badge">{t("agent")}</span></> : null}</td>
                    <td>{t(actionText(a.action))}{a.target && !/^[0-9a-f-]{36}$/.test(a.target) ? <div className="muted small">{a.target}</div> : null}</td>
                    <td className="small">{a.entity_id ? <Link href={`/app/e/${a.entity_id}`}>{a.entity_name}</Link> : <span className="muted">{t("Workspace")}</span>}</td>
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
