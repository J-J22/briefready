import type { MetadataRoute } from "next";

// Lets freelancers add BriefReady to their phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BriefReady",
    short_name: "BriefReady",
    description: "Check a client request before you quote.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f5f2",
    theme_color: "#0f5e63",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
