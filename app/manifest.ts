import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScanDesk",
    short_name: "ScanDesk",
    description: "Scan invoices on the phone, copy the fields on the desk.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f5f7",
    theme_color: "#ffffff",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
