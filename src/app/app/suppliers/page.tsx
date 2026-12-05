import { session } from "../_lib/session";
import { listSuppliers } from "@/lib/services/ledger";
import { GST_CLASSES, classLabel } from "@/lib/tax-core/gst";
import { Back, Empty, PageHead } from "../_ui/bits";
import { Submit } from "../_ui/client";
import { saveSupplierAction } from "../actions";

export const metadata = { title: "Suppliers" };

export default async function Suppliers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { ctx } = await session();
  const rows = await listSuppliers(ctx, q || undefined);
  return (
    <>
      <PageHead title="Suppliers" lead="Shared by every entity in the workspace. A default GST class saves agents from deciding the same thing twice." />
      <div className="grid-2">
        <section className="panel panel--flush">
          <form className="filter panel__pad" method="get" role="search"><label>Search<input name="q" defaultValue={q} placeholder="Supplier name" /></label><button className="btn btn--quiet btn--sm" type="submit">Search</button></form>
          {rows.length === 0 ? <Empty title={q ? "No supplier matches" : "No suppliers yet"}>Suppliers are added as transactions are recorded.</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Name</th><th scope="col">GST number</th><th scope="col">Default class</th></tr></thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td>{s.name}{s.is_overseas ? <div className="muted small">overseas</div> : null}</td>
                      <td>{s.gst_number ? <>{s.gst_number}{s.gst_valid === false ? <div className="small">fails the check digit</div> : null}</> : <span className="muted">None</span>}</td>
                      <td>{s.default_class ? classLabel(s.default_class) : <span className="muted">None</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {ctx.canWrite ? (
          <section className="panel" aria-labelledby="s-title">
            <h2 id="s-title">Add or update a supplier</h2>
            <form action={saveSupplierAction} className="form">
              <Back to="/app/suppliers" />
              <div className="field"><label htmlFor="sn">Name</label><input id="sn" name="name" required /><p className="help">An existing supplier with the same name is updated.</p></div>
              <div className="field"><label htmlFor="sg">GST number</label><input id="sg" name="gst_number" inputMode="numeric" /></div>
              <div className="field"><label htmlFor="sc">Default GST class</label><select id="sc" name="default_class" defaultValue=""><option value="">None</option>{GST_CLASSES.filter((c) => c.value !== "unclassified").map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
              <label className="check"><input type="checkbox" name="is_overseas" />Overseas supplier</label>
              <div className="actions"><Submit>Save supplier</Submit></div>
            </form>
          </section>
        ) : null}
      </div>
    </>
  );
}
