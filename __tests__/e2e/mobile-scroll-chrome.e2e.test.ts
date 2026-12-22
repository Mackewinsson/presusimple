/**
 * @jest-environment node
 *
 * Browser e2e: mobile chrome should hide scrollbars and block overscroll gaps.
 */
import { spawn, execSync, type ChildProcess } from "child_process";
import { existsSync } from "fs";
import http from "http";
import path from "path";
import puppeteer, { type Browser, type Page } from "puppeteer";

const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.SCROLL_E2E_PORT || 3019);
const BASE_URL = process.env.SCROLL_E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const REGISTER_PATH = "/auth/register";

jest.setTimeout(60000);

const SERVER_ENV = {
  ...process.env,
  NEXTAUTH_URL: BASE_URL,
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "scroll-e2e-secret",
  MONGODB_URI:
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/sinfuga-e2e",
  NEXT_PUBLIC_APP_URL: BASE_URL,
};

let browser: Browser;
let server: ChildProcess | null = null;
let startedServer = false;

function ping(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve((response.statusCode ?? 500) < 500);
    });
    request.on("error", () => resolve(false));
  });
}

async function waitForServer(url: string, timeoutMs = 60000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (server && server.exitCode !== null) {
      throw new Error(`Scroll e2e server exited with code ${server.exitCode}`);
    }
    if (await ping(url)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function ensureAppServer(): Promise<void> {
  if (await ping(`${BASE_URL}${REGISTER_PATH}`)) {
    return;
  }
  if (!existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    execSync("npm run build", { cwd: ROOT, stdio: "inherit", env: SERVER_ENV });
  }
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  server = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)],
    { cwd: ROOT, env: SERVER_ENV, stdio: "ignore" }
  );
  startedServer = true;
  await waitForServer(`${BASE_URL}${REGISTER_PATH}`);
}

async function openRegister(
  page: Page,
  viewport: { width: number; height: number }
): Promise<void> {
  await page.setViewport({
    ...viewport,
    isMobile: viewport.width < 768,
    hasTouch: viewport.width < 768,
  });
  await page.goto(`${BASE_URL}${REGISTER_PATH}`, { waitUntil: "networkidle0" });
}

describe("E2E: mobile scroll chrome", () => {
  beforeAll(async () => {
    await ensureAppServer();
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  }, 300000);

  afterAll(async () => {
    await browser?.close();
    if (startedServer && server) {
      server.kill("SIGTERM");
    }
  });

  it("hides the scrollbar and blocks overscroll on a mobile screen", async () => {
    const page = await browser.newPage();
    try {
      await openRegister(page, { width: 390, height: 844 });
      const styles = await page.evaluate(() => {
        const html = getComputedStyle(document.documentElement);
        const body = getComputedStyle(document.body);
        return {
          htmlOverscroll: html.overscrollBehaviorY || html.overscrollBehavior,
          bodyOverscroll: body.overscrollBehaviorY || body.overscrollBehavior,
          htmlScrollbar: html.getPropertyValue("scrollbar-width"),
          htmlBackground: html.backgroundColor,
          bodyBackground: body.backgroundColor,
        };
      });

      expect(styles.htmlOverscroll).toBe("none");
      expect(styles.bodyOverscroll).toBe("none");
      expect(styles.htmlScrollbar).toBe("none");
      expect(styles.htmlBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(styles.htmlBackground).not.toBe("transparent");
    } finally {
      await page.close();
    }
  });

  it("keeps desktop scrollbars available", async () => {
    const page = await browser.newPage();
    try {
      await openRegister(page, { width: 1280, height: 800 });
      const scrollbarWidth = await page.evaluate(
        () =>
          getComputedStyle(document.documentElement).getPropertyValue(
            "scrollbar-width"
          )
      );
      expect(scrollbarWidth).not.toBe("none");
    } finally {
      await page.close();
    }
  });
});
