import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page } from "@/components/shell/Page";

// Reachable by address so open orders can still be cancelled or collected, but
// linked from nowhere and not part of the public demo.
export const metadata: Metadata = {
  title: "Share trading experiment",
  robots: { index: false, follow: false },
};

export default function TradeLayout({ children }: { children: ReactNode }) {
  return <Page>{children}</Page>;
}
