import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${config.appName} · ${config.institution.shortName}`,
    short_name: config.appName,
    description: config.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#f7f7fb",
    theme_color: config.brandColor,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
