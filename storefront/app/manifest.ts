import type { MetadataRoute } from "next";

// Web app manifest (/manifest.webmanifest): name and icons used when the
// site is saved to a phone's home screen. Icons in public/ (17 Dec).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "70oC",
    short_name: "70oC",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
