import type { MetadataRoute } from "next";
import { getClientEnv } from "@/lib/env/client";

export default function robots(): MetadataRoute.Robots {
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/student",
          "/student/",
          "/staff",
          "/staff/",
          "/admin",
          "/admin/",
          "/account",
          "/account/",
          "/api/",
          "/auth/",
          "/forgot-password",
          "/reset-password",
          "/unauthorized",
        ],
      },
    ],
    sitemap: `${NEXT_PUBLIC_APP_URL}/sitemap.xml`,
  };
}
