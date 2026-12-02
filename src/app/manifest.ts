import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "KisiCPNS", short_name: "KisiCPNS", start_url: "/", display: "standalone", background_color: "#F5F7FB", theme_color: "#1E40AF", lang: "id" };
}
