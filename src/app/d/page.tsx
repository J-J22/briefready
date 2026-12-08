import type { Metadata } from "next";
import { DealPage } from "@/components/client/DealPage";

export const metadata: Metadata = {
  title: "Your quote · BriefReady",
  description: "The work, the price and the terms on one page. No login.",
  robots: { index: false },
};

export default function Deal() {
  return <DealPage />;
}
