import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Crowd Dx: diagnose a mystery patient together",
  description:
    "A live group game. Host a room, reveal clues about a fictional patient one at a time, and watch the whole room's diagnosis guesses shift in real time.",
};

export const viewport: Viewport = { themeColor: "#F4F1EC" };

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], display: "swap" });
const body = DM_Sans({ variable: "--font-body", subsets: ["latin"], display: "swap" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} font-body bg-paper text-ink antialiased`}>
        {children}
      </body>
    </html>
  );
}
