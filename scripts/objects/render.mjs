// Renders DreamPocket's 3D objects: original shapes written as distance fields, path traced on the processor.
// Never on the graphics card: long shader jobs there can take the whole computer down.
// Usage: node scripts/objects/render.mjs [--size 1200] [--samples 256] [--out dir] name…
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, constants, setPriority } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { FIELDS, OBJECTS } from './shapes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const size = Number(option('size', 1200));
const samples = Number(option('samples', 256));
const out = resolve(option('out', 'scripts/objects/out'));
const names = args.length ? args : Object.keys(OBJECTS);
mkdirSync(out, { recursive: true });
// The browser inherits both limits: idle time only, and half the cores, so the computer stays responsive.
setPriority(constants.priority.PRIORITY_LOW);
if (process.platform === 'win32') {
  const half = 2 ** Math.max(1, Math.floor(availableParallelism() / 2)) - 1;
  execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${process.pid}).ProcessorAffinity = ${half}`]);
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // A page of its own for each object, so a big shader never sits in memory next to another one.
  for (const name of names) {
    const page = await browser.newPage();
    page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
    await page.setContent('<canvas></canvas>');
    await page.addScriptTag({ content: readFileSync(join(here, 'tracer.js'), 'utf8') });
    const started = Date.now();
    if (!/SwiftShader/i.test(await page.evaluate(() => window.gpuName()))) throw new Error('Refusing to render on the graphics card.');
    const result = await page.evaluate((job) => window.trace(job), { ...OBJECTS[name], field: FIELDS[OBJECTS[name].field], size, samples });
    for (const [pass, url] of Object.entries(result)) writeFileSync(join(out, `${name}-${pass}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`${name} ${((Date.now() - started) / 1000).toFixed(1)}s`);
    await page.close();
  }
} finally {
  await browser.close();
}
