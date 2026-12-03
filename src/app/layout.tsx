import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const viewport = { themeColor: "#09090b", width: "device-width", initialScale: 1 };

export const metadata: Metadata = {
  title: { default: "Personal Intelligence", template: "%s · Personal Intelligence" },
  description: "Il tuo spazio personale per collegare conoscenze, idee, competenze e progetti e trasformarli in progressi concreti.",
  applicationName: "Personal Intelligence",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Personal Intelligence" },
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className="dark">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="color-scheme" content="dark light" />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
