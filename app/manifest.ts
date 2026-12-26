import type { MetadataRoute } from "next"

/** Lets a phone put Bondii on its home screen, where it opens like any other app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bondii",
    short_name: "Bondii",
    description: "Meet people nearby for dates and group hangouts",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
