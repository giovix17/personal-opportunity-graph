import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const viewport: Viewport = {
  themeColor: "#0b0f17",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: { default: "Personal Intelligence", template: "%s · Personal Intelligence" },
  description: "Il tuo workspace personale per collegare conoscenze, idee, competenze e progetti e trasformarli in progressi concreti.",
  applicationName: "Personal Intelligence",
  generator: "Next.js",
  referrer: "strict-origin-when-cross-origin",
  robots: { index: false, follow: false, noarchive: true },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Personal Intelligence" },
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
  openGraph: {
    type: "website",
    siteName: "Personal Intelligence",
    title: "Personal Intelligence",
    description: "Il tuo spazio personale per trasformare conoscenze e intuizioni in progetti concreti.",
    locale: "it_IT",
  },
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
