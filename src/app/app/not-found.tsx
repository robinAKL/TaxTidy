import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="panel">
      <h2>{t("Not in this workspace")}</h2>
      <p className="muted">{t("It may have been removed, or it belongs to another workspace. Switch workspace from the menu if you have more than one.")}</p>
      <div className="actions"><Link className="btn btn--ink" href="/app">{t("Back to the overview")}</Link></div>
    </div>
  );
}
