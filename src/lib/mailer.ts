import "server-only";

const g = globalThis as unknown as { __ttDevCodes?: Map<string, string> };
g.__ttDevCodes ??= new Map();

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** In development without an email provider, the last code per address is kept here and shown on the login page. */
export function devCodeFor(email: string): string | undefined {
  if (process.env.NODE_ENV === "production" || emailConfigured()) return undefined;
  return g.__ttDevCodes!.get(email);
}

export async function sendLoginCode(email: string, code: string) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured");
    g.__ttDevCodes!.set(email, code);
    console.log(`[taxtidy] login code for ${email}: ${code}`);
    return;
  }
  const from = process.env.EMAIL_FROM ?? "TaxTidy <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: email,
      subject: `${code} is your TaxTidy code`,
      text: `Your TaxTidy sign-in code is ${code}.\n\nIt expires in 10 minutes. If you did not ask for it, ignore this email.`,
    }),
  });
  if (!res.ok) throw new Error(`Email send failed: ${res.status}`);
}
