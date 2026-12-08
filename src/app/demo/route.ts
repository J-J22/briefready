// GET /demo: "Watch the whole journey", six steps from the real engine (saved data, no AI, offline).
import { demoJourney } from "@/lib/engine/demo";
import { demoPage } from "@/lib/server/pages";

export function GET(): Response {
  return demoPage(demoJourney(new Date()));
}
