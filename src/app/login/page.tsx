import Link from "next/link";
import { redirect } from "next/navigation";
import "../../styles/landing.css";
import "../../styles/auth.css";
import { currentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { LangToggle } from "@/lib/i18n/client";
import { LoginForm } from "./LoginForm";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Sign in") };
}

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentUser()) redirect("/app");
  const { next } = await searchParams;
  const t = await getT();
  return (
    <div className="auth">
      <header className="auth__bar container">
        <Link href="/" className="wordmark">TaxTidy</Link>
        <LangToggle className="lang-btn" />
      </header>
      <main className="auth__main">
        <section className="auth__card stock" aria-labelledby="login-title">
          <h1 id="login-title">{t("Sign in or create your desk")}</h1>
          <p className="auth__lead">{t("One email, one code. New here? Your workspace is made when you sign in.")}</p>
          <LoginForm next={next} />
        </section>
        <p className="auth__note">{t("TaxTidy never asks for your IRD password.")}</p>
      </main>
    </div>
  );
}
