import { session } from "../_lib/session";
import { listSuppliers } from "@/lib/services/ledger";
import { GST_CLASSES, classLabel } from "@/lib/tax-core/gst";
import { getT } from "@/lib/i18n/server";
import { Back, Empty, PageHead } from "../_ui/bits";
import { Submit } from "../_ui/client";
import { saveSupplierAction } from "../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Suppliers") };
}

export default async function Suppliers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { ctx } = await session();
  const t = await getT();
  const rows = await listSuppliers(ctx, q || undefined);
  return (
    <>
      <PageHead title={t("Suppliers")} lead={t("Shared by every entity in the workspace. A default GST class saves agents from deciding the same thing twice.")} />
      <div className="grid-2">
        <section className="panel panel--flush">
          <form className="filter panel__pad" method="get" role="search"><label>{t("Search")}<input name="q" defaultValue={q} placeholder={t("Supplier name")} /></label><button className="btn btn--quiet btn--sm" type="submit">{t("Search")}</button></form>
          {rows.length === 0 ? <Empty title={q ? t("No supplier matches") : t("No suppliers yet")}>{t("Suppliers are added as transactions are recorded.")}</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">{t("Name")}</th><th scope="col">{t("GST number")}</th><th scope="col">{t("Default class")}</th></tr></thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td>{s.name}{s.is_overseas ? <div className="muted small">{t("overseas")}</div> : null}</td>
                      <td>{s.gst_number ? <>{s.gst_number}{s.gst_valid === false ? <div className="small">{t("fails the check digit")}</div> : null}</> : <span className="muted">{t("None")}</span>}</td>
                      <td>{s.default_class ? t(classLabel(s.default_class)) : <span className="muted">{t("None")}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {ctx.canWrite ? (
          <section className="panel" aria-labelledby="s-title">
            <h2 id="s-title">{t("Add or update a supplier")}</h2>
            <form action={saveSupplierAction} className="form">
              <Back to="/app/suppliers" />
              <div className="field"><label htmlFor="sn">{t("Name")}</label><input id="sn" name="name" required /><p className="help">{t("An existing supplier with the same name is updated.")}</p></div>
              <div className="field"><label htmlFor="sg">{t("GST number")}</label><input id="sg" name="gst_number" inputMode="numeric" /></div>
              <div className="field"><label htmlFor="sc">{t("Default GST class")}</label><select id="sc" name="default_class" defaultValue=""><option value="">{t("None")}</option>{GST_CLASSES.filter((c) => c.value !== "unclassified").map((c) => <option key={c.value} value={c.value}>{t(c.label)}</option>)}</select></div>
              <label className="check"><input type="checkbox" name="is_overseas" />{t("Overseas supplier")}</label>
              <div className="actions"><Submit>{t("Save supplier")}</Submit></div>
            </form>
          </section>
        ) : null}
      </div>
    </>
  );
}
