import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = "https://forem.brisbois.dev";
const OUT = process.env.UX_OUT;
mkdirSync(OUT, { recursive: true });

const targets = [
  ["home", "/"],
  ["search", "/?kw=peintre&bm=OR&goal=job"],
  ["stats", "/stats"],
  ["offer", "/offres/2167605"],
  ["privacy", "/privacy"],
];

const browser = await chromium.launch();

for (const [name, path] of targets) {
  for (const [suffix, viewport] of [
    ["desktop", { width: 1440, height: 1000 }],
    ["mobile", { width: 390, height: 844 }],
  ]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${name}-${suffix}.png`, fullPage: true });
    await context.close();
  }
}

await browser.close();
console.log("done");
