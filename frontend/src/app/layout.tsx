import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { WalletProvider } from "@/contexts/WalletContext";
import SkipLink from "@/components/shell/SkipLink";
import TopBar from "@/components/shell/TopBar";
import BottomNav from "@/components/shell/BottomNav";
import { Footer } from "@/components/shell/Footer";
import { DEMO_DESCRIPTION, SITE_URL } from "@/lib/site";

// Body — DM Sans, the geometric-humanist companion to Nexa (per the Fair Squares
// design system). Variable font, self-hosted via next/font — no render-blocking
// request, no CLS. Exposes the full weight range through one CSS var.
const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm",
});

// Display / wordmark / big numbers — Nexa (the brand face), self-hosted from the
// supplied OTFs: Heavy (700–800) + Black (900). See "Fair Squares brand & design
// system" in CLAUDE.md.
const nexa = localFont({
  src: [
    { path: "../fonts/NexaHeavy.otf", weight: "700 800", style: "normal" },
    { path: "../fonts/NexaBlack.otf", weight: "900", style: "normal" },
  ],
  display: "swap",
  variable: "--font-nexa",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Fair Squares demo", template: "%s | Fair Squares demo" },
  description: DEMO_DESCRIPTION,
  applicationName: "Fair Squares demo",
  openGraph: { siteName: "Fair Squares demo", type: "website", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${nexa.variable}`}>
      <body className="overflow-x-hidden">
        <WalletProvider>
          <SkipLink />
          {/* Bottom padding on a phone clears the fixed navigation. */}
          <div className="flex min-h-dvh flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
            <TopBar />
            <main id="main" tabIndex={-1} className="flex-1 outline-none">
              {/* Lets the frame wake up before the page: without this boundary a
                  half-arrived page can make React rebuild everything. */}
              <Suspense>{children}</Suspense>
            </main>
            <Footer />
          </div>
          <BottomNav />
        </WalletProvider>
      </body>
    </html>
  );
}
