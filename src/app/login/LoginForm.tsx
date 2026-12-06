"use client";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { loginAction, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, act, pending] = useActionState(loginAction, { step: "email", email: "" } as LoginState);
  const codeRef = useRef<HTMLInputElement>(null);
  const [seconds, setSeconds] = useState(0);
  const t = useT();

  useEffect(() => {
    if (state.step !== "code") return;
    codeRef.current?.focus();
    if (!state.sentAt) return;
    const left = () => Math.max(0, 30 - Math.floor((Date.now() - state.sentAt!) / 1000));
    setSeconds(left());
    const t = setInterval(() => setSeconds(left()), 1000);
    return () => clearInterval(t);
  }, [state.step, state.sentAt]);

  if (state.step === "email") {
    return (
      <form action={act} className="auth-form" noValidate>
        <input type="hidden" name="intent" value="send" />
        <div className="field">
          <label htmlFor="email">{t("Email")}</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required autoFocus
            defaultValue={state.email} aria-invalid={Boolean(state.error)} aria-describedby={state.error ? "email-error" : "email-help"} />
          {state.error ? <p id="email-error" className="field-error" role="alert">{t(state.error)}</p>
            : <p id="email-help" className="field-help">{t("We email you a 6-digit code. No password to remember.")}</p>}
        </div>
        <button className="btn btn--ink btn--wide" type="submit" disabled={pending}>{pending ? t("Sending the code") : t("Email me a code")}</button>
      </form>
    );
  }

  return (
    <div className="auth-form">
      <form action={act} className="auth-form" noValidate>
        <input type="hidden" name="intent" value="verify" />
        <input type="hidden" name="email" value={state.email} />
        <input type="hidden" name="next" value={next ?? ""} />
        <p className="auth-sent" role="status">{withSlot(t("We sent a code to {email}."), "email", <strong>{state.email}</strong>)}</p>
        <div className="field">
          <label htmlFor="code">{t("6-digit code")}</label>
          <input ref={codeRef} id="code" name="code" className="code-input" inputMode="numeric" autoComplete="one-time-code"
            maxLength={7} required aria-invalid={Boolean(state.error)} aria-describedby={state.error ? "code-error" : undefined}
            onChange={(e) => { if (e.currentTarget.value.replace(/\D/g, "").length === 6) e.currentTarget.form?.requestSubmit(); }} />
          {state.error ? <p id="code-error" className="field-error" role="alert">{t(state.error)}</p> : null}
        </div>
        {state.devCode ? (
          <p className="dev-note">{withSlot(t("Development mode with no email provider: your code is {code}"), "code", <span className="fig">{state.devCode}</span>)}</p>
        ) : null}
        <button className="btn btn--ink btn--wide" type="submit" disabled={pending}>{pending ? t("Checking") : t("Sign in")}</button>
      </form>
      <form action={act} className="auth-alt">
        <input type="hidden" name="email" value={state.email} />
        <button type="submit" name="intent" value="edit" className="text-btn">{t("Use a different email")}</button>
        <button type="submit" name="intent" value="send" className="text-btn" disabled={seconds > 0 || pending}>
          {seconds > 0 ? t("Send again in {n}s", { n: seconds }) : t("Send a new code")}
        </button>
      </form>
    </div>
  );
}

/** Puts an element (e.g. <strong>) where {name} sits in a translated sentence, so word order follows the language. */
function withSlot(text: string, name: string, node: ReactNode) {
  const [before, after = ""] = text.split(`{${name}}`);
  return <>{before}{node}{after}</>;
}
