import { isAdmin, session } from "../_lib/session";
import { listMembers } from "@/lib/services/workspace";
import { getT } from "@/lib/i18n/server";
import { Back, PageHead } from "../_ui/bits";
import { ConfirmButton, Submit } from "../_ui/client";
import { cancelInviteAction, changeRoleAction, inviteAction, removeMemberAction, renameWorkspaceAction } from "../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Workspace") };
}

// Role labels stay English here and are translated at render.
const ROLES: [string, string][] = [
  ["owner", "Owner"], ["admin", "Admin"], ["approver", "Approver"], ["editor", "Editor"], ["viewer", "Viewer"],
];
const ROLE_HELP = "Approvers can sign off returns. Editors prepare them. Viewers only read. Admins also manage people.";

export default async function WorkspaceSettings() {
  const { ctx, ws, user } = await session();
  const t = await getT();
  const { members, invites } = await listMembers(ctx);
  const admin = isAdmin(ws.role);
  const back = "/app/settings";
  const roleLabel = (r: string) => {
    const l = ROLES.find(([v]) => v === r)?.[1];
    return l ? t(l) : r;
  };
  return (
    <>
      <PageHead title={t("Workspace")} lead={t("The people who can see these entities, and what each of them may do.")} />
      <div className="grid-2">
        <section className="panel panel--flush" aria-labelledby="m-title">
          <div className="panel__head"><h2 id="m-title">{t("People")}</h2></div>
          <p className="panel__pad muted small">{t(ROLE_HELP)}</p>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t("Email")}</th><th scope="col">{t("Role")}</th><th scope="col"><span className="visually-hidden">{t("Actions")}</span></th></tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.user_id}>
                    <td>{m.email}{m.user_id === user.id ? <span className="muted small"> {t("(you)")}</span> : null}<div className="muted small">{t("Joined {date}", { date: t.date(String(m.created_at).slice(0, 10)) })}</div></td>
                    <td>
                      {admin ? (
                        <form action={changeRoleAction} className="inline-form">
                          <Back to={back} /><input type="hidden" name="user_id" value={m.user_id} />
                          <label className="visually-hidden" htmlFor={`r-${m.user_id}`}>{t("Role for {email}", { email: m.email })}</label>
                          <select id={`r-${m.user_id}`} name="role" defaultValue={m.role}>{ROLES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
                          <Submit className="btn btn--quiet btn--sm">{t("Change")}</Submit>
                        </form>
                      ) : roleLabel(m.role)}
                    </td>
                    <td>
                      {admin && m.user_id !== user.id ? (
                        <form action={removeMemberAction}><Back to={back} /><input type="hidden" name="user_id" value={m.user_id} />
                          <ConfirmButton message={t("Remove {email} from this workspace? Their agent tokens stop working.", { email: m.email })}>{t("Remove")}</ConfirmButton>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {invites.map((i) => (
                  <tr key={i.id}>
                    <td>{i.email}<div className="muted small">{t("Invited, joins on first sign-in")}</div></td>
                    <td>{roleLabel(i.role)}</td>
                    <td>{admin ? <form action={cancelInviteAction}><Back to={back} /><input type="hidden" name="id" value={i.id} /><Submit className="btn btn--quiet btn--sm">{t("Cancel invite")}</Submit></form> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {admin ? (
          <div className="stack">
            <section className="panel" aria-labelledby="i-title">
              <h2 id="i-title">{t("Invite someone")}</h2>
              <p className="muted small">{t("Your accountant, a co-director, or the shareholder who approves returns. They sign in with their email, no password.")}</p>
              <form action={inviteAction} className="form">
                <Back to={back} />
                <div className="field"><label htmlFor="ie">{t("Email")}</label><input id="ie" name="email" type="email" autoComplete="off" required /></div>
                <div className="field"><label htmlFor="ir">{t("Role")}</label><select id="ir" name="role" defaultValue="editor">{ROLES.filter(([v]) => v !== "owner").map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></div>
                <div className="actions"><Submit>{t("Add to workspace")}</Submit></div>
              </form>
            </section>
            <section className="panel" aria-labelledby="n-title">
              <h2 id="n-title">{t("Workspace name")}</h2>
              <form action={renameWorkspaceAction} className="inline-form">
                <Back to={back} />
                <label className="visually-hidden" htmlFor="wn">{t("Workspace name")}</label>
                <input id="wn" name="name" defaultValue={ws.name} required />
                <Submit className="btn btn--card btn--sm">{t("Rename")}</Submit>
              </form>
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}
