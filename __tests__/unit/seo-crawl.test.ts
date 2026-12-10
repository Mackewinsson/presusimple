import {
  AI_SEARCH_BOT_USER_AGENTS,
  ROBOTS_DISALLOW_PATHS,
  ROBOTS_PUBLIC_ALLOW_PATHS,
} from "@/lib/seo-crawl";
import { getLlmsTxtBody } from "@/lib/llms-txt";

describe("seo-crawl", () => {
  it("lists required AI search bots", () => {
    expect(AI_SEARCH_BOT_USER_AGENTS).toEqual(
      expect.arrayContaining([
        "GPTBot",
        "OAI-SearchBot",
        "ChatGPT-User",
        "PerplexityBot",
        "ClaudeBot",
        "Google-Extended",
      ])
    );
  });

  it("disallows authenticated app prefixes", () => {
    expect(ROBOTS_DISALLOW_PATHS).toEqual(
      expect.arrayContaining([
        "/api/",
        "/budget",
        "/es/budget",
        "/dashboard",
        "/history",
        "/es/history",
        "/admin",
        "/dev-tools",
        "/admin-access-denied",
        "/_offline",
      ])
    );
  });

  it("allows key public marketing paths for AEO", () => {
    expect(ROBOTS_PUBLIC_ALLOW_PATHS).toEqual(
      expect.arrayContaining(["/", "/blog", "/es", "/llms.txt", "/sitemap.xml"])
    );
  });
});

describe("getLlmsTxtBody", () => {
  it("includes product description and sitemap reference", () => {
    const body = getLlmsTxtBody();
    expect(body).toContain("SinFuga");
    expect(body).toContain("personal finance");
    expect(body).toContain("/sitemap.xml");
    expect(body).toContain("English");
    expect(body).toContain("Spanish");
  });
});