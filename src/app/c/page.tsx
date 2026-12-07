import type { Metadata } from "next";
import { ClientPage } from "@/components/client/ClientPage";

export const metadata: Metadata = {
  title: "Confirm your project details · BriefReady",
  description: "Check what your freelancer understood and tap your answers. No login.",
  robots: { index: false },
};

export default function Client() {
  return <ClientPage />;
}
