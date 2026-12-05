"use server";
import { redirect } from "next/navigation";
import { requestCode, verifyCode, signOut } from "@/lib/auth";
import { devCodeFor } from "@/lib/mailer";

export type LoginState = { step: "email" | "code"; email: string; error?: string; devCode?: string; sentAt?: number };

/** One action for both steps: intent=send emails a code, intent=verify checks it. */
export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = String(form.get("intent") ?? "send");
  const email = String(form.get("email") ?? prev.email).trim().toLowerCase();
  if (intent === "edit") return { step: "email", email };
  if (intent === "send") {
    let r: Awaited<ReturnType<typeof requestCode>>;
    try {
      r = await requestCode(email);
    } catch (e) {
      console.error(e);
      r = { ok: false, error: "We could not send the email just now. Try again in a minute." };
    }
    if (!r.ok) return { step: prev.step === "code" ? "code" : "email", email, error: r.error, devCode: prev.devCode, sentAt: prev.sentAt };
    return { step: "code", email, devCode: devCodeFor(email), sentAt: Date.now() };
  }
  const code = String(form.get("code") ?? "");
  if (code.replace(/\D/g, "").length !== 6) return { ...prev, step: "code", email, error: "Enter the 6-digit code from the email." };
  const r = await verifyCode(email, code);
  if (!r.ok) return { ...prev, step: "code", email, error: r.error };
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/app") ? next : "/app");
}

export async function signOutAction() {
  await signOut();
  redirect("/");
}
