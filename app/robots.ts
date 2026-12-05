import type { MetadataRoute } from "next";
import { PRODUCTION_APP_URL } from "@/lib/constants/branding";
import {
  AI_SEARCH_BOT_USER_AGENTS,
  ROBOTS_DISALLOW_PATHS,
  ROBOTS_PUBLIC_ALLOW_PATHS,
} from "@/lib/seo-crawl";

const disallow = [...ROBOTS_DISALLOW_PATHS];
const publicAllow = [...ROBOTS_PUBLIC_ALLOW_PATHS];

const aiBotRules = AI_SEARCH_BOT_USER_AGENTS.map((userAgent) => ({
  userAgent,
  allow: publicAllow,
  disallow,
}));

export default function robots(): MetadataRoute.Robots {
  const rules = [
    ...aiBotRules,
    {
      userAgent: "*",
      allow: "/",
      // Note: /auth/ is intentionally NOT disallowed here. Disallowing crawl
      // prevents Googlebot from ever seeing the page-level `noindex` set in
      // app/auth/layout.tsx, which is why /auth/login was showing as
      // "Indexed, though blocked by robots.txt" in GSC despite being listed
      // here previously. Letting Googlebot crawl + see noindex is the
      // correct way to get it fully deindexed.
      disallow,
    },
  ];

  return {
    rules: rules as MetadataRoute.Robots["rules"],
    host: PRODUCTION_APP_URL.replace(/\/$/, ""),
    sitemap: `${PRODUCTION_APP_URL.replace(/\/$/, "")}/sitemap.xml`,
  };
}