"use client";
import { useState } from "react";
import { Submit } from "./client";
import { useT } from "@/lib/i18n/client";

type E = {
  id?: string; kind?: string; name?: string; ird_number?: string | null; gst_registered?: boolean; gst_number?: string | null;
  gst_frequency?: string | null; gst_period_end_month?: number | null; gst_basis?: string | null; gst_registered_from?: string | null;
  balance_date?: string; nzbn?: string | null; company_number?: string | null; notes?: string | null;
};

const KINDS = [["company", "Company"], ["individual", "Individual"], ["sole_trader", "Sole trader"], ["partnership", "Partnership"], ["trust", "Trust"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const lastDay = (m: number) => new Date(Date.UTC(2025, m, 0)).getUTCDate();

export function EntityForm({ action, entity = {}, back, submitLabel, disabled }: { action: (f: FormData) => Promise<void>; entity?: E; back: string; submitLabel: string; disabled?: boolean }) {
  const t = useT();
  const [gst, setGst] = useState(entity.gst_registered ?? false);
  const [kind, setKind] = useState(entity.kind ?? "company");
  return (
    <form action={action} className="form">
      <input type="hidden" name="back" value={back} />
      {entity.id ? <input type="hidden" name="id" value={entity.id} /> : null}
      <fieldset className="form-grid" disabled={disabled}>
        <div className="field">
          <label htmlFor="kind">{t("Type")}</label>
          <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="name">{kind === "individual" ? t("Full name") : t("Legal name")}</label>
          <input id="name" name="name" required defaultValue={entity.name} autoComplete={kind === "individual" ? "name" : "organization"} placeholder={kind === "individual" ? "Mere Tane" : "Harbour Studio Limited"} />
        </div>
        <div className="field">
          <label htmlFor="ird_number">{t("IRD number")}</label>
          <input id="ird_number" name="ird_number" inputMode="numeric" defaultValue={entity.ird_number ?? ""} placeholder="123-456-789" aria-describedby="ird-help" />
          <p className="help" id="ird-help">{t("Checked against the IRD check digit when you save.")}</p>
        </div>
        <div className="field">
          <label htmlFor="balance_date">{t("Balance date")}</label>
          <select id="balance_date" name="balance_date" defaultValue={entity.balance_date ?? "03-31"}>
            {MONTHS.map((m, i) => {
              const v = `${String(i + 1).padStart(2, "0")}-${lastDay(i + 1)}`;
              return <option key={v} value={v}>{t("{day} {month}", { day: lastDay(i + 1), month: t(m) })}</option>;
            })}
          </select>
        </div>
        {kind === "company" ? (
          <>
            <div className="field"><label htmlFor="company_number">{t("Company number")}</label><input id="company_number" name="company_number" inputMode="numeric" defaultValue={entity.company_number ?? ""} /></div>
            <div className="field"><label htmlFor="nzbn">NZBN</label><input id="nzbn" name="nzbn" inputMode="numeric" defaultValue={entity.nzbn ?? ""} /></div>
          </>
        ) : null}
        <div className="field field--wide">
          <label className="check"><input type="checkbox" name="gst_registered" checked={gst} onChange={(e) => setGst(e.target.checked)} />{t("Registered for GST")}</label>
        </div>
        {gst ? (
          <>
            <div className="field">
              <label htmlFor="gst_number">{t("GST number")}</label>
              <input id="gst_number" name="gst_number" inputMode="numeric" defaultValue={entity.gst_number ?? ""} aria-describedby="gst-help" />
              <p className="help" id="gst-help">{t("Leave blank if it is the same as the IRD number.")}</p>
            </div>
            <div className="field">
              <label htmlFor="gst_frequency">{t("Filing frequency")}</label>
              <select id="gst_frequency" name="gst_frequency" defaultValue={entity.gst_frequency ?? "two_monthly"}>
                <option value="monthly">{t("Monthly")}</option>
                <option value="two_monthly">{t("Every two months")}</option>
                <option value="six_monthly">{t("Every six months")}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="gst_period_end_month">{t("A month a period ends in")}</label>
              <select id="gst_period_end_month" name="gst_period_end_month" defaultValue={String(entity.gst_period_end_month ?? 3)}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{t(m)}</option>)}
              </select>
              <p className="help">{t("Two-monthly filers ending in March file for Feb and Mar, Apr and May, and so on.")}</p>
            </div>
            <div className="field">
              <label htmlFor="gst_basis">{t("Accounting basis")}</label>
              <select id="gst_basis" name="gst_basis" defaultValue={entity.gst_basis ?? "payments"}>
                <option value="payments">{t("Payments")}</option>
                <option value="invoice">{t("Invoice")}</option>
                <option value="hybrid">{t("Hybrid")}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="gst_registered_from">{t("Registered from")}</label>
              <input id="gst_registered_from" name="gst_registered_from" type="date" defaultValue={entity.gst_registered_from ?? ""} />
            </div>
          </>
        ) : null}
        <div className="field field--wide">
          <label htmlFor="notes">{t("Notes for agents")}</label>
          <textarea id="notes" name="notes" defaultValue={entity.notes ?? ""} placeholder={t("Which cards are personal, who the shareholders are, anything an agent should know before it starts.")} />
        </div>
      </fieldset>
      {!disabled ? <div className="actions"><Submit pending={t("Saving")}>{submitLabel}</Submit></div> : null}
    </form>
  );
}
