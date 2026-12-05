import { isAdmin, session } from "../_lib/session";
import { listMembers } from "@/lib/services/workspace";
import { fmtDate } from "@/lib/format";
import { Back, PageHead } from "../_ui/bits";
import { ConfirmButton, Submit } from "../_ui/client";
import { cancelInviteAction, changeRoleAction, inviteAction, removeMemberAction, renameWorkspaceAction } from "../actions";

export const metadata = { title: "Workspace" };
const ROLES: [string, string][] = [
  ["owner", "Owner"], ["admin", "Admin"], ["approver", "Approver"], ["editor", "Editor"], ["viewer", "Viewer"],
];
const ROLE_HELP = "Approvers can sign off returns. Editors prepare them. Viewers only read. Admins also manage people.";

export default async function WorkspaceSettings() {
  const { ctx, ws, user } = await session();
  const { members, invites } = await listMembers(ctx);
  const admin = isAdmin(ws.role);
  const back = "/app/settings";
  return (
    <>
      <PageHead title="Workspace" lead="The people who can see these entities, and what each of them may do." />
      <div className="grid-2">
        <section className="panel panel--flush" aria-labelledby="m-title">
          <div className="panel__head"><h2 id="m-title">People</h2></div>
          <p className="panel__pad muted small">{ROLE_HELP}</p>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.user_id}>
                    <td>{m.email}{m.user_id === user.id ? <span className="muted small"> (you)</span> : null}<div className="muted small">Joined {fmtDate(String(m.created_at).slice(0, 10))}</div></td>
                    <td>
                      {admin ? (
                        <form action={changeRoleAction} className="inline-form">
                          <Back to={back} /><input type="hidden" name="user_id" value={m.user_id} />
                          <label className="visually-hidden" htmlFor={`r-${m.user_id}`}>Role for {m.email}</label>
                          <select id={`r-${m.user_id}`} name="role" defaultValue={m.role}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                          <Submit className="btn btn--quiet btn--sm">Change</Submit>
                        </form>
                      ) : ROLES.find(([v]) => v === m.role)?.[1]}
                    </td>
                    <td>
                      {admin && m.user_id !== user.id ? (
                        <form action={removeMemberAction}><Back to={back} /><input type="hidden" name="user_id" value={m.user_id} />
                          <ConfirmButton message={`Remove ${m.email} from this workspace? Their agent tokens stop working.`}>Remove</ConfirmButton>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {invites.map((i) => (
                  <tr key={i.id}>
                    <td>{i.email}<div className="muted small">Invited, joins on first sign-in</div></td>
                    <td>{ROLES.find(([v]) => v === i.role)?.[1]}</td>
                    <td>{admin ? <form action={cancelInviteAction}><Back to={back} /><input type="hidden" name="id" value={i.id} /><Submit className="btn btn--quiet btn--sm">Cancel invite</Submit></form> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {admin ? (
          <div className="stack">
            <section className="panel" aria-labelledby="i-title">
              <h2 id="i-title">Invite someone</h2>
              <p className="muted small">Your accountant, a co-director, or the shareholder who approves returns. They sign in with their email, no password.</p>
              <form action={inviteAction} className="form">
                <Back to={back} />
                <div className="field"><label htmlFor="ie">Email</label><input id="ie" name="email" type="email" autoComplete="off" required /></div>
                <div className="field"><label htmlFor="ir">Role</label><select id="ir" name="role" defaultValue="editor">{ROLES.filter(([v]) => v !== "owner").map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
                <div className="actions"><Submit>Add to workspace</Submit></div>
              </form>
            </section>
            <section className="panel" aria-labelledby="n-title">
              <h2 id="n-title">Workspace name</h2>
              <form action={renameWorkspaceAction} className="inline-form">
                <Back to={back} />
                <label className="visually-hidden" htmlFor="wn">Workspace name</label>
                <input id="wn" name="name" defaultValue={ws.name} required />
                <Submit className="btn btn--card btn--sm">Rename</Submit>
              </form>
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}
