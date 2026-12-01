// Screenshot capture: serves game/ locally, loads each ?shot= scene from
// shots.json in headless Chromium, waits for the scene to signal ready,
// saves a 1280x720 PNG and converts it to a JPEG under the 256 KiB gate
// cap with ffmpeg. Also smoke-tests normal play (title -> Enter -> click
// a bed) and fails on any page error.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../cooking-game-work/node_modules/playwright-core/index.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(here, '..');
const gameRoot = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
const tmpDir = '/tmp/beesong-shots';
mkdirSync(tmpDir, { recursive: true });
mkdirSync(shotsDir, { recursive: true });

const CHROME = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = createServer(async (request, response) => {
      try {
        const url = new URL(request.url ?? '/', 'http://localhost');
        let path = decodeURIComponent(url.pathname);
        if (path === '/') path = '/index.html';
        const filePath = normalize(join(gameRoot, path));
        if (!filePath.startsWith(gameRoot)) throw new Error('forbidden');
        const body = await readFile(filePath);
        response.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' });
        response.end(body);
      } catch {
        response.writeHead(404, { 'content-type': 'text/plain' });
        response.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function toJpeg(pngPath, jpgPath) {
  for (const quality of [3, 5, 8, 12, 18, 24]) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pngPath, '-q:v', String(quality), jpgPath]);
    if (statSync(jpgPath).size <= 262144) return statSync(jpgPath).size;
  }
  return statSync(jpgPath).size;
}

async function main() {
  const shots = JSON.parse(readFileSync(join(repoRoot, 'shots.json'), 'utf8'));
  const { server, port } = await startServer();
  const base = 'http://127.0.0.1:' + port;
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push('pageerror: ' + err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push('console: ' + msg.text());
  });

  for (const shot of shots) {
    await page.goto(base + '/' + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    await page.waitForTimeout(150);
    const pngPath = join(tmpDir, shot.name.replace('.jpg', '.png'));
    await page.screenshot({ path: pngPath });
    const jpgPath = join(shotsDir, shot.name);
    const bytes = toJpeg(pngPath, jpgPath);
    console.log('shot ' + shot.name + ' -> ' + bytes + ' bytes' + (bytes <= 262144 ? '' : '  OVER CAP'));
  }

  // Normal-mode smoke: title renders, Enter starts, a bed click works the
  // soil, the status line speaks, and no page errors occur.
  await page.goto(base + '/?seed=3', { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(tmpDir, 'smoke-title.png') });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.keyboard.press('1'); // hoe
  await page.mouse.click(330, 330); // a bed
  await page.waitForTimeout(1600);
  await page.keyboard.press('2'); // seeds
  await page.mouse.click(330, 330);
  await page.waitForTimeout(1200);
  await page.keyboard.press('3'); // can
  await page.mouse.click(330, 330);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(tmpDir, 'smoke-play.png') });
  const status = await page.textContent('#status');
  console.log('smoke status: ' + status);
  console.log('page errors: ' + (pageErrors.length === 0 ? 'none' : pageErrors.join(' | ')));
  if (pageErrors.length > 0) process.exitCode = 1;

  await browser.close();
  server.close();
  console.log('shoot done; png previews in ' + tmpDir);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
