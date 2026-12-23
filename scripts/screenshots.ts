/**
 * Takes the pictures in docs/screenshots. Run `npm run build` first, then `npm run screenshots`.
 * It serves the built app with a throwaway in-memory database, so your own data is never touched.
 * Give names to retake only those: `npm run screenshots -- home pay-4-paid`.
 */
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { createApp } from '../server/app.ts';
import { config } from '../server/config.ts';
import { openPglite } from '../server/db/client.ts';
import { migrate } from '../server/db/migrate.ts';
import { seed } from '../server/db/seed.ts';

const OUT = path.resolve('docs/screenshots');
const only = process.argv.slice(2);
type Shot = [name: string, open: string | ((page: Page) => Promise<unknown>)];
type Role = 'visitor' | 'demo' | 'newcomer' | 'admin';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const pocket = async (page: Page, name: string) => {
  await page.goto('/pockets');
  await page.getByRole('link', { name: new RegExp(name) }).first().click();
  await page.getByRole('heading', { name, level: 1 }).waitFor();
};

const visitor: Shot[] = [['cover', '/welcome'], ['welcome', '/welcome'], ['login', '/login'], ['signup', '/signup']];
const reading: Shot[] = [
  ['home', '/home'], ['pockets', '/pockets'], ['pocket', (p) => pocket(p, 'PS5')], ['history', '/history'],
  ['rewards', '/rewards'], ['coins', '/rewards/coins'], ['challenges', '/rewards/challenges'],
  ['deals', '/deals'], ['deal', '/deals/amazon-5'], ['cashback', '/deals/cashback'],
  ['profile', '/profile'], ['membership', '/profile/membership'], ['help', '/profile/help'], ['about', '/profile/about'], ['notifications', '/notifications'],
];
const paying: Shot[] = [
  ['pay-1-shop', '/pay'],
  ['pay-2-amount', async (p) => { await button(p, /^Gaming Store/).click(); await p.getByLabel(/Amount to pay/).fill('2000'); }],
  ['pay-3-review', async (p) => { await button(p, 'Choose a pocket').click(); await p.getByRole('radio', { name: /PS5/ }).click(); await button(p, 'Review payment').click(); await p.getByText('Remaining balance').waitFor(); }],
  ['pay-4-paid', async (p) => { await button(p, /^Pay ₹/).click(); await p.getByRole('heading', { name: 'Payment successful' }).waitFor(); await p.waitForTimeout(1500); }],
];
const starting: Shot[] = [
  ['new-pocket', async (p) => {
    await p.goto('/pockets/new');
    await p.getByLabel('What are you saving for?').fill('Weekend camera');
    await p.getByLabel('Target amount').fill('45000');
    await p.getByRole('button', { name: 'Camera', exact: true }).click();
    await p.getByRole('button', { name: 'Coral', exact: true }).click();
  }],
  ['auto-save', async (p) => {
    await button(p, 'Create pocket').click();
    await p.getByRole('heading', { name: 'Weekend camera', level: 1 }).waitFor();
    await p.goto('/pockets/auto-save');
    await button(p, 'New Auto Save').first().click();
    await p.getByRole('dialog').getByLabel('Amount each time').fill('500');
    await button(p, 'Start Auto Save').click();
    await p.getByRole('dialog').waitFor({ state: 'hidden' });
  }],
];
const admin: Shot[] = ['', 'users', 'goals', 'transactions', 'cashback', 'offers', 'rewards', 'challenges', 'membership'].map((s) => [`admin-${s || 'overview'}`, `/admin/${s}`]);

/** Objects and deal pictures load when seen, so walk down the page before photographing all of it. */
async function settle(page: Page, theme: 'light' | 'dark') {
  await page.waitForLoadState('networkidle');
  // Signing in brings the account's own theme, so this is set on every page, after it has loaded.
  await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const { height, step } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, step: innerHeight / 2 }));
  for (let y = 0; y < height; y += step) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  await page.evaluate(() => scrollTo(0, 0));
  // Not `decode()`: it waits forever for a lazy picture that is hidden and so never loads.
  await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.loading === 'lazy'), undefined, { timeout: 10_000 });
  await page.waitForTimeout(500);
}

/** Playwright writes PNG and JPEG only. The browser itself can turn a PNG into a much smaller WebP. */
async function save(converter: Page, name: string, png: Buffer) {
  const webp = await converter.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.9).split(',')[1]!;
  }, png.toString('base64'));
  fs.writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(webp, 'base64'));
}

async function visit(browser: Browser, base: string, role: Role, shots: Shot[], look: { theme?: 'light' | 'dark'; phone?: boolean; suffix?: string } = {}) {
  const { theme = 'light', phone = false, suffix = '' } = look;
  // A later payment step needs the ones before it, so those run even when only it was asked for.
  if (only.length && !shots.some(([name]) => only.includes(name + suffix))) return;
  const context = await browser.newContext({ baseURL: base, viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, colorScheme: theme, reducedMotion: 'reduce' });
  await context.addInitScript((t) => { localStorage.setItem('dp-theme', t); sessionStorage.setItem('dp-splash', 'seen'); }, theme);
  context.setDefaultTimeout(15_000);
  const page = await context.newPage();
  const converter = await context.newPage();
  page.on('pageerror', (e) => { console.error(page.url(), e.message); process.exitCode = 1; });
  if (role === 'demo') { await page.goto('/welcome'); await button(page, 'Explore Demo').click(); await page.waitForURL('**/home'); }
  if (role === 'newcomer') {
    await page.goto('/signup');
    await page.getByLabel('Name').fill('Priya Nair');
    await page.getByLabel('Email').fill('priya@example.test');
    await page.getByLabel('Password', { exact: true }).fill('Passw0rdOk');
    await button(page, 'Create account').click();
    await page.waitForURL('**/home');
  }
  if (role === 'admin') {
    await page.goto('/login');
    await page.getByLabel('Email').fill(config.admin.email);
    await page.getByLabel('Password', { exact: true }).fill(config.admin.password!);
    await button(page, 'Login').click();
    await page.waitForURL('**/admin**');
  }
  for (const [name, open] of shots) {
    if (typeof open === 'string') await page.goto(open);
    else await open(page);
    if (only.length && !only.includes(name + suffix)) continue;
    await settle(page, theme);
    await save(converter, name + suffix, await page.screenshot({ fullPage: !phone && name !== 'cover', animations: 'disabled' }));
  }
  await context.close();
}

fs.mkdirSync(OUT, { recursive: true });
const db = await openPglite();
await migrate(db);
await seed(db);
const server = createApp(db, { rateLimit: false, staticDir: path.resolve('dist') }).listen(0);
await new Promise((ready) => server.once('listening', ready));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });

const half = Math.ceil(reading.length / 2);
// Everything that only looks, three at a time. Then the payment, which changes the demo account.
await Promise.all([
  visit(browser, base, 'visitor', visitor).then(() => visit(browser, base, 'admin', admin)),
  visit(browser, base, 'demo', reading.slice(0, half)).then(() => visit(browser, base, 'demo', [['home', '/home'], ['pockets', '/pockets'], ['pocket', (p) => pocket(p, 'PS5')], ['rewards', '/rewards'], ['deals', '/deals'], ['settings', '/profile/settings']], { theme: 'dark', suffix: '-dark' })),
  visit(browser, base, 'demo', reading.slice(half)).then(() => visit(browser, base, 'visitor', [['welcome', '/welcome']], { phone: true, suffix: '-phone' }))
    .then(() => visit(browser, base, 'demo', [['home', '/home'], ['pocket', (p) => pocket(p, 'Goa Trip')], ['rewards', '/rewards']], { phone: true, suffix: '-phone' }))
    .then(() => visit(browser, base, 'newcomer', starting)),
]);
await visit(browser, base, 'demo', paying);

await browser.close();
server.closeAllConnections();
server.close();
await db.close();
console.log(`${fs.readdirSync(OUT).length} pictures in docs/screenshots`);
