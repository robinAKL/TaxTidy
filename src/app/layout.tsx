import type { Metadata, Viewport } from "next";
import "../styles/tokens.css";
import "../styles/base.css";

export const metadata: Metadata = {
  title: { default: "TaxTidy", template: "%s | TaxTidy" },
  description: "The shared record for New Zealand tax, so any AI agent can file your GST and income tax with your approval.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NZ">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Outfit:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
