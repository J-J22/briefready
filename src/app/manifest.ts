import type { MetadataRoute } from "next";

// Lets freelancers add BriefReady to their phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BriefReady",
    short_name: "BriefReady",
    description: "Quote the work, not the guess.",
    start_url: "/",
    display: "standalone",
    background_color: "#070b1a",
    theme_color: "#070b1a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
