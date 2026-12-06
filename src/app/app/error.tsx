"use client";
import { useT } from "@/lib/i18n/client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <div className="panel" role="alert">
      <h2>{t("This page did not load")}</h2>
      <p className="muted">{error.message && !error.message.includes("digest") ? error.message : t("Something went wrong on our side.")}</p>
      <div className="actions"><button className="btn btn--ink" type="button" onClick={reset}>{t("Try again")}</button><a className="btn btn--quiet" href="/app">{t("Back to the overview")}</a></div>
    </div>
  );
}
