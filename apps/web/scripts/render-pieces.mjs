// Pre-renders the piece images in public/pieces with the site's own 3D stage.
// Usage: node scripts/render-pieces.mjs   (needs a Chromium for playwright-core; set CHROMIUM_PATH if it isn't found)
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public/pieces');

const JOBS = [
  { file: 'ring', prompt: 'classic solitaire ring, 5 mm diamond, size 12', choice: { pieceType: 'ring', metal: 'gold-18k' } },
  { file: 'pendant', prompt: 'a heart pendant with a ruby in the centre', choice: { pieceType: 'pendant', metal: 'gold-22k' } },
  { file: 'earrings', prompt: 'small gold hoops, slightly thick', choice: { pieceType: 'earrings', metal: 'gold-22k' } },
  { file: 'bangle', prompt: 'slim faceted bangle in rose gold', choice: { pieceType: 'bangle', metal: 'rose-gold-18k' } },
  { file: 'bracelet', prompt: 'diamond tennis bracelet', choice: { pieceType: 'bracelet', metal: 'gold-18k' } },
  { file: 'chain', prompt: 'curb chain', choice: { pieceType: 'chain', metal: 'gold-22k', params: { length: 400, gauge: 3.5 } } },
  { file: 'nose-pin', prompt: 'a tiny diamond nose pin', choice: { pieceType: 'nose-pin', metal: 'gold-22k' } },
  { file: 'cuban-chain', prompt: '12 mm cuban bracelet, fully iced', brand: 'SCORPLING', choice: { pieceType: 'cuban-chain', metal: 'white-gold-18k' } },
  { file: 'grillz', prompt: 'six-tooth grill, fully iced', brand: 'SCORPLING', choice: { pieceType: 'grillz', metal: 'gold-18k' } },
  // Hero posters: the first example each home page types out, shown while the live 3D loads.
  { file: 'hero-clelia', hero: true, brand: 'CLELIA', size: 960 },
  { file: 'hero-scorpling', hero: true, brand: 'SCORPLING', size: 960 },
];

const only = process.argv.slice(2);
const server = await createServer({ root, logLevel: 'error', server: { port: 5199, strictPort: false } });
await server.listen();
const url = `http://localhost:${server.config.server.port}/scripts/render-pieces/index.html`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 700, height: 700 } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.renderReady === true, null, { timeout: 60000 });
  await mkdir(out, { recursive: true });
  for (const job of JOBS) {
    if (only.length && !only.includes(job.file)) continue;
    const r = await page.evaluate((j) => window.renderPiece(j), { prompt: job.prompt, hero: job.hero, brand: job.brand || 'CLELIA', choice: job.choice || {}, size: job.size || 640 });
    const buf = Buffer.from(r.url.split(',')[1], 'base64');
    await writeFile(path.join(out, `${job.file}.webp`), buf);
    console.log(`${job.file}.webp  ${(buf.length / 1024).toFixed(0)} KB  ${r.pieceType}, ${r.metal}, ${r.stone}`);
  }
} finally {
  await browser.close();
  await server.close();
}
