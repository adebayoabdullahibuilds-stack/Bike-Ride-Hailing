import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Estate Bike Dispatch",
    short_name: "Bike Dispatch",
    description: "Bike dispatch for registered estate riders.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f4",
    theme_color: "#174f3b",
  };
}
