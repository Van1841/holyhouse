/** Shared test harness: a dev server plus headless Chrome, with console errors collected. */
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width = 1280, height = 720, mobile = false, out = path.join(root, 'screenshots'), query = '' } = {}) {
  if (!CHROME) throw new Error('Chrome not found. Set CHROME_PATH.');
  fs.mkdirSync(out, { recursive: true });
  const server = await createServer({ root, server: { port: 5199, strictPort: false }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls.local[0] + query;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--window-size=${width},${height}`],
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + (e.stack || e.message)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warn') errors.push(m.type().toUpperCase() + ' ' + m.text());
  });
  page.on('requestfailed', (r) => errors.push('REQFAIL ' + r.url()));
  await page.goto(url, { waitUntil: 'load' });
  return {
    page,
    errors,
    shot: (name) => page.screenshot({ path: path.join(out, name + '.png') }),
    state: (s) => page.waitForFunction((x) => window.__mm?.state === x, { timeout: 60000 }, s),
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}
