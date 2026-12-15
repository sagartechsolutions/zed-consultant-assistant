import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "STS ZED Assistance",
    short_name: "STS ZED",
    description: "ZED handholding documents and portal reports for MSMEs",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6fb",
    theme_color: "#2549e8",
    icons: [
      { src: "/icons/sts-zed-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/sts-zed-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/sts-zed-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
