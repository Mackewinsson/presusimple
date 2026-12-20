/**
 * @jest-environment node
 *
 * Browser e2e: focused inputs must stay fully visible when the mobile
 * keyboard opens. Headless Chrome cannot show a real OS keyboard, so
 * Android adjustResize and iOS overlay/pan are simulated on a live page.
 */
import { spawn, execSync, type ChildProcess } from "child_process";
import { existsSync } from "fs";
import http from "http";
import path from "path";
import puppeteer, { type Browser, type Page } from "puppeteer";

const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.KEYBOARD_E2E_PORT || 3017);
const BASE_URL =
  process.env.KEYBOARD_E2E_BASE_URL || `http://127.0.0.1:${PORT}`;

jest.setTimeout(60000);

const SERVER_ENV = {
  ...process.env,
  NEXTAUTH_URL: BASE_URL,
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "keyboard-e2e-secret",
  MONGODB_URI:
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/sinfuga-e2e",
  NEXT_PUBLIC_APP_URL: BASE_URL,
};
const REGISTER_PATH = "/auth/register";
const SHORT_FIELD_HEIGHT_PX = 32;
const REVEAL_PADDING_PX = 16;
const KEYBOARD_SETTLE_MS = 700;

const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
const IOS_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

interface FieldVisibility {
  top: number;
  bottom: number;
  height: number;
  visibleTop: number;
  visibleBottom: number;
  fullyVisible: boolean;
  keyboardOpen: string | null;
}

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

async function waitForServer(
  url: string,
  child: ChildProcess | null,
  timeoutMs = 60000
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (child && child.exitCode !== null) {
      throw new Error(
        `Keyboard e2e server exited with code ${child.exitCode} before ${url} became ready`
      );
    }
    if (await ping(url)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function ensureProductionBuild(): void {
  if (existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    return;
  }
  execSync("npm run build", {
    cwd: ROOT,
    stdio: "inherit",
    env: SERVER_ENV,
  });
}

async function ensureAppServer(): Promise<void> {
  if (await ping(`${BASE_URL}${REGISTER_PATH}`)) {
    return;
  }

  ensureProductionBuild();

  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  let serverOutput = "";
  server = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)],
    {
      cwd: ROOT,
      env: SERVER_ENV,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  server.stdout?.on("data", (chunk) => {
    serverOutput += String(chunk);
  });
  server.stderr?.on("data", (chunk) => {
    serverOutput += String(chunk);
  });
  startedServer = true;

  try {
    await waitForServer(`${BASE_URL}${REGISTER_PATH}`, server);
  } catch (error) {
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${serverOutput}`
    );
  }
}

async function dismissCookieBanner(page: Page): Promise<void> {
  const reject = await page.$('[aria-labelledby="cookie-consent-title"] button');
  if (!reject) {
    return;
  }
  const buttons = await page.$$(
    '[aria-labelledby="cookie-consent-title"] button'
  );
  if (buttons[1]) {
    await buttons[1].click();
  } else {
    await reject.click();
  }
}

async function openRegister(
  page: Page,
  viewport: { width: number; height: number },
  userAgent: string
): Promise<void> {
  await page.setUserAgent(userAgent);
  await page.setViewport({
    ...viewport,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await page.goto(`${BASE_URL}${REGISTER_PATH}`, { waitUntil: "networkidle0" });
  await dismissCookieBanner(page);
  await page.waitForSelector("#password");
}

async function addShortFieldNearBottom(page: Page): Promise<void> {
  await page.evaluate((height) => {
    const main = document.querySelector("main") ?? document.body;
    const existing = document.getElementById("keyboard-e2e-short-field");
    existing?.remove();
    const spacer = document.createElement("div");
    spacer.id = "keyboard-e2e-spacer";
    spacer.style.height = "640px";
    const input = document.createElement("input");
    input.id = "keyboard-e2e-short-field";
    input.type = "text";
    input.setAttribute("aria-label", "Short category name");
    input.style.cssText = `display:block;width:100%;height:${height}px;`;
    main.appendChild(spacer);
    main.appendChild(input);
  }, SHORT_FIELD_HEIGHT_PX);
}

async function simulateIosKeyboard(
  page: Page,
  visualHeight: number,
  offsetTop = 0
): Promise<void> {
  await page.evaluate(
    ({ visualHeight: nextHeight, offsetTop: nextOffset }) => {
      const viewport = window.visualViewport;
      if (!viewport) {
        throw new Error("visualViewport is required for iOS keyboard simulation");
      }
      Object.defineProperty(viewport, "height", {
        configurable: true,
        get: () => nextHeight,
      });
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        get: () => nextOffset,
      });
      viewport.dispatchEvent(new Event("resize"));
      viewport.dispatchEvent(new Event("scroll"));
    },
    { visualHeight, offsetTop }
  );
}

async function readFieldVisibility(
  page: Page,
  selector: string
): Promise<FieldVisibility> {
  return page.evaluate(
    ({ selector: fieldSelector, padding }) => {
      const field = document.querySelector(fieldSelector);
      if (!(field instanceof HTMLElement)) {
        throw new Error(`Missing field ${fieldSelector}`);
      }
      const rect = field.getBoundingClientRect();
      const visual = window.visualViewport;
      const visibleTop = visual?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (visual?.height ?? window.innerHeight);
      return {
        top: rect.top,
        bottom: rect.bottom,
        height: rect.height,
        visibleTop,
        visibleBottom,
        fullyVisible:
          rect.top >= visibleTop + padding &&
          rect.bottom <= visibleBottom - padding &&
          rect.height > 0,
        keyboardOpen: document.documentElement.getAttribute("data-keyboard-open"),
      };
    },
    { selector, padding: REVEAL_PADDING_PX }
  );
}

async function focusAndSettle(page: Page, selector: string): Promise<void> {
  await page.focus(selector);
  await new Promise((resolve) => setTimeout(resolve, KEYBOARD_SETTLE_MS));
}

describe("E2E: mobile keyboard avoidance", () => {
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

  describe("Android adjustResize", () => {
    it("keeps the focused password field fully visible after the layout resizes", async () => {
      const page = await browser.newPage();
      try {
        await openRegister(page, { width: 412, height: 915 }, ANDROID_UA);
        await page.focus("#password");
        await page.setViewport({
          width: 412,
          height: 560,
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        });
        await page.evaluate(() => {
          window.dispatchEvent(new Event("resize"));
          window.visualViewport?.dispatchEvent(new Event("resize"));
        });
        await new Promise((resolve) => setTimeout(resolve, KEYBOARD_SETTLE_MS));

        const visibility = await readFieldVisibility(page, "#password");
        expect(visibility.keyboardOpen).toBe("true");
        expect(visibility.fullyVisible).toBe(true);
        expect(visibility.bottom).toBeLessThanOrEqual(
          visibility.visibleBottom - REVEAL_PADDING_PX
        );
      } finally {
        await page.close();
      }
    });

    it("scrolls a short category-sized field fully above the resized Android viewport", async () => {
      const page = await browser.newPage();
      try {
        await openRegister(page, { width: 412, height: 915 }, ANDROID_UA);
        await addShortFieldNearBottom(page);
        await page.focus("#keyboard-e2e-short-field");
        await page.setViewport({
          width: 412,
          height: 560,
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        });
        await page.evaluate(() => {
          window.dispatchEvent(new Event("resize"));
          window.visualViewport?.dispatchEvent(new Event("resize"));
        });
        await new Promise((resolve) => setTimeout(resolve, KEYBOARD_SETTLE_MS));

        const visibility = await readFieldVisibility(
          page,
          "#keyboard-e2e-short-field"
        );
        expect(visibility.height).toBe(SHORT_FIELD_HEIGHT_PX);
        expect(visibility.keyboardOpen).toBe("true");
        expect(visibility.fullyVisible).toBe(true);
      } finally {
        await page.close();
      }
    });
  });

  describe("iOS visual viewport overlay", () => {
    it("keeps the focused password field fully visible when the keyboard overlays", async () => {
      const page = await browser.newPage();
      try {
        await openRegister(page, { width: 390, height: 844 }, IOS_UA);
        await page.focus("#password");
        await simulateIosKeyboard(page, 480);
        await focusAndSettle(page, "#password");

        const visibility = await readFieldVisibility(page, "#password");
        expect(visibility.keyboardOpen).toBe("true");
        expect(visibility.visibleBottom).toBe(480);
        expect(visibility.fullyVisible).toBe(true);
      } finally {
        await page.close();
      }
    });

    it("reveals a short field completely, including after an iOS visual-viewport pan", async () => {
      const page = await browser.newPage();
      try {
        await openRegister(page, { width: 390, height: 844 }, IOS_UA);
        await addShortFieldNearBottom(page);
        await page.focus("#keyboard-e2e-short-field");
        await simulateIosKeyboard(page, 500, 72);
        await focusAndSettle(page, "#keyboard-e2e-short-field");

        const visibility = await readFieldVisibility(
          page,
          "#keyboard-e2e-short-field"
        );
        expect(visibility.height).toBe(SHORT_FIELD_HEIGHT_PX);
        expect(visibility.keyboardOpen).toBe("true");
        expect(visibility.visibleTop).toBe(72);
        expect(visibility.visibleBottom).toBe(572);
        expect(visibility.fullyVisible).toBe(true);
        expect(visibility.top).toBeGreaterThanOrEqual(72 + REVEAL_PADDING_PX);
        expect(visibility.bottom).toBeLessThanOrEqual(572 - REVEAL_PADDING_PX);
      } finally {
        await page.close();
      }
    });
  });
});
