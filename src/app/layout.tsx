import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const viewport = { themeColor: "#09090b", width: "device-width", initialScale: 1, maximumScale: 1 };`n`nexport const metadata: Metadata = {
  title: "Personal Opportunity Graph",
  description: "AI-powered Personal Intelligence Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className="dark">
      <body className={inter.className}>{children}</body>
    </html>
  );
}