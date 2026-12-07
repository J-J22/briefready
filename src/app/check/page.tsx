import type { Metadata } from "next";
import { CheckPage } from "@/components/check/CheckPage";

export const metadata: Metadata = {
  title: "Check a message · BriefReady",
  description: "Paste a client's message: what they said, what's missing, and what to ask before you quote.",
};

export default function Check() {
  // Audio shows up only where the server can transcribe it. Read at build time: redeploy after adding the key.
  return <CheckPage audio={!!process.env.GROQ_API_KEY} />;
}
