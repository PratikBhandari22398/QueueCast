import type { MetadataRoute } from "next";
import { getClientEnv } from "@/lib/env/client";

export default function sitemap(): MetadataRoute.Sitemap {
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();

  return [
    {
      url: NEXT_PUBLIC_APP_URL,
      changeFrequency: "weekly",
      priority: 1.0,
    },
  ];
}
