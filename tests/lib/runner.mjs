import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const THEME_ROOT = path.resolve(__dirname, '../..');
export const TMP_DIR = path.join(THEME_ROOT, 'tmp');
export const PUBLIC_DIR = path.join(TMP_DIR, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
};

function isExecutable(filePath) {
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findInPath(name) {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    if (isExecutable(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function buildExampleSite() {
  fs.rmSync(PUBLIC_DIR, { recursive: true, force: true });
  const t0 = Date.now();
  execFileSync(
    'hugo',
    [
      '-s',
      'exampleSite',
      '--themesDir',
      '../..',
      '--theme',
      'hugo-tufte',
      '-b',
      '/',
      '--gc',
      '--minify',
      '--panicOnWarning',
      '--destination',
      PUBLIC_DIR,
    ],
    {
      cwd: THEME_ROOT,
      stdio: 'pipe',
      encoding: 'utf8',
    },
  );
  return { ms: Date.now() - t0 };
}

export function startStaticServer(dir) {
  const rootDir = path.resolve(dir);
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawPath = (req.url || '/').split('?')[0];
      let urlPath;
      try {
        urlPath = decodeURIComponent(rawPath);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad Request');
        return;
      }

      const relPath = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
      let filePath = path.resolve(rootDir, relPath.replace(/^[/\\]+/, ''));

      try {
        if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Forbidden');
          return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const origin = `http://127.0.0.1:${port}`;
      const close = () =>
        new Promise((done) => {
          server.close(() => done());
        });
      resolve({ origin, close });
    });
  });
}

function findChrome() {
  if (process.env.CHROME_PATH) {
    if (isExecutable(process.env.CHROME_PATH)) {
      return process.env.CHROME_PATH;
    }
    throw new Error(`CHROME_PATH is not executable: ${process.env.CHROME_PATH}`);
  }

  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const found = findInPath(name);
    if (found) return found;
  }

  for (const fixed of [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]) {
    if (isExecutable(fixed)) return fixed;
  }

  throw new Error(
    'Chrome/Chromium executable not found. Install google-chrome/chromium or set CHROME_PATH.',
  );
}

export function findImageMagick() {
  const magick = findInPath('magick');
  if (magick) {
    return {
      version: 7,
      compare: (args, opts) => execFileSync(magick, ['compare', ...args], opts),
      identify: (args, opts) => execFileSync(magick, ['identify', ...args], opts),
      convert: (args, opts) => execFileSync(magick, args, opts),
    };
  }

  const compareBin = findInPath('compare');
  const identifyBin = findInPath('identify');
  const convertBin = findInPath('convert');
  if (compareBin && identifyBin && convertBin) {
    return {
      version: 6,
      compare: (args, opts) => execFileSync(compareBin, args, opts),
      identify: (args, opts) => execFileSync(identifyBin, args, opts),
      convert: (args, opts) => execFileSync(convertBin, args, opts),
    };
  }

  throw new Error(
    'ImageMagick not found. Install ImageMagick 7 (`magick`) or ImageMagick 6 (`compare`, `identify`, `convert`).',
  );
}

export function getImageDimensions(im, imagePath) {
  const out = im.identify(['-format', '%w %h', imagePath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const [w, h] = out.trim().split(/\s+/).map(Number);
  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    throw new Error(`Failed to parse dimensions for ${imagePath}: ${out}`);
  }
  return { w, h };
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ws = null;
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (e) => reject(e.error || new Error('WebSocket error')), {
        once: true,
      });
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
        }
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method);
        if (handlers) {
          for (const fn of handlers) fn(msg.params);
        }
      }
    });

    this.ws.addEventListener('close', () => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error('CDP WebSocket closed'));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }

  off(method, fn) {
    this.listeners.get(method)?.delete(fn);
  }

  waitFor(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.off(method, handler);
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);
      const handler = (params) => {
        clearTimeout(timer);
        this.off(method, handler);
        resolve(params);
      };
      this.on(method, handler);
    });
  }

  close() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

function killProcessTree(proc, signal) {
  try {
    if (process.platform !== 'win32' && proc.pid) {
      process.kill(-proc.pid, signal);
    } else {
      proc.kill(signal);
    }
  } catch {
    // Process may have already exited.
  }
}

function spawnChrome(chromePath, profileDir) {
  return new Promise((resolve, reject) => {
    const chrome = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        '--font-render-hinting=none',
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-extensions',
        '--disable-sync',
        '--metrics-recording-only',
        '--no-first-run',
        '--remote-debugging-port=0',
        `--user-data-dir=${profileDir}`,
        'about:blank',
      ],
      {
        stdio: ['ignore', 'ignore', 'pipe'],
        detached: process.platform !== 'win32',
      },
    );

    const portFile = path.join(profileDir, 'DevToolsActivePort');
    let stderr = '';
    let settled = false;

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearInterval(poller);
      if (err) {
        reject(err);
      } else {
        resolve(value);
      }
    };

    const timeout = setTimeout(() => {
      killProcessTree(chrome, 'SIGKILL');
      finish(new Error(`Timed out waiting for Chrome DevTools (45s). stderr:\n${stderr}`));
    }, 45000);

    const poller = setInterval(() => {
      try {
        if (!fs.existsSync(portFile)) return;
        const lines = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
        if (lines.length >= 2 && /^\d+$/.test(lines[0]) && lines[1].startsWith('/')) {
          finish(null, { chrome, browserWsUrl: `ws://127.0.0.1:${lines[0]}${lines[1]}` });
        }
      } catch {
        // Retry while Chrome finishes writing DevToolsActivePort.
      }
    }, 50);

    chrome.stderr.on('data', (chunk) => {
      if (settled) return;
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        finish(null, { chrome, browserWsUrl: match[1] });
      }
    });

    chrome.on('exit', (code) => {
      finish(new Error(`Chrome exited early with code ${code}. stderr:\n${stderr}`));
    });
  });
}

const PAGE_READY_EXPR = `(async () => {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  const imgs = Array.from(document.images);
  for (const img of imgs) {
    img.decoding = 'sync';
    img.loading = 'eager';
  }
  for (const img of imgs) {
    if (!img.complete || img.naturalWidth === 0) {
      await new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
        setTimeout(resolve, 3000);
      });
    }
    if (img.naturalWidth > 0 && typeof img.decode === 'function') {
      try { await img.decode(); } catch (_) {}
    }
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
})()`;

export async function launchChromeAndConnect({ allowedOrigin } = {}) {
  const chromePath = findChrome();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hugo-tufte-chrome-'));
  let chrome = null;
  let cdp = null;

  const close = async () => {
    try {
      cdp?.close();
    } catch {
      // ignore close errors
    }
    if (chrome && chrome.exitCode === null) {
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          killProcessTree(chrome, 'SIGKILL');
          resolve();
        }, 3000);
        chrome.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
        killProcessTree(chrome, 'SIGTERM');
      });
    }
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  };

  try {
    const launched = await spawnChrome(chromePath, profileDir);
    chrome = launched.chrome;

    const portMatch = launched.browserWsUrl.match(/^ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (!portMatch) {
      throw new Error(`Unexpected DevTools WebSocket URL: ${launched.browserWsUrl}`);
    }
    const targetsRes = await fetch(`http://127.0.0.1:${portMatch[1]}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page');
    if (!pageTarget) {
      throw new Error('No page target found in headless Chrome');
    }

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });

    let failedHttp = [];
    let consoleErrors = [];
    const blockedIds = new Set();

    const isAllowedUrl = (url) => {
      if (url === 'about:blank' || url.startsWith('data:') || url.startsWith('blob:')) {
        return true;
      }
      if (allowedOrigin) {
        return url === allowedOrigin || url.startsWith(`${allowedOrigin}/`);
      }
      return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(url);
    };

    cdp.on('Fetch.requestPaused', ({ requestId, networkId, request }) => {
      if (!isAllowedUrl(request.url)) {
        blockedIds.add(requestId);
        if (networkId) blockedIds.add(networkId);
        cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      } else {
        cdp.send('Fetch.continueRequest', { requestId }).catch(() => {});
      }
    });

    cdp.on('Network.responseReceived', ({ response }) => {
      if (response.status >= 400 && isAllowedUrl(response.url)) {
        failedHttp.push(`${response.status} ${response.url}`);
      }
    });

    cdp.on('Network.loadingFailed', ({ requestId, errorText, canceled }) => {
      if (canceled || blockedIds.has(requestId) || errorText === 'net::ERR_BLOCKED_BY_CLIENT') {
        return;
      }
      failedHttp.push(`loadingFailed: ${errorText}`);
    });

    cdp.on('Runtime.consoleAPICalled', ({ type, args }) => {
      if (type === 'error') {
        const text = (args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(`console.error: ${text}`);
      }
    });

    cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
      const msg =
        exceptionDetails?.exception?.description || exceptionDetails?.text || 'uncaught exception';
      consoleErrors.push(`pageerror: ${msg}`);
    });

    cdp.on('Log.entryAdded', ({ entry }) => {
      if (entry.level === 'error') {
        if (entry.text?.includes('ERR_BLOCKED_BY_CLIENT')) return;
        if (entry.url && !isAllowedUrl(entry.url)) return;
        consoleErrors.push(`log.error: ${entry.text} (${entry.url || ''})`);
      }
    });

    async function setViewport({ width, height, mobile = false, deviceScaleFactor = 1 }) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor,
        mobile,
      });
    }

    async function navigate(url) {
      failedHttp = [];
      consoleErrors = [];
      blockedIds.clear();

      const loadPromise = cdp.waitFor('Page.loadEventFired');
      await cdp.send('Page.navigate', { url });
      await loadPromise;
      await evaluate(PAGE_READY_EXPR, { awaitPromise: true });

      return {
        failedHttp: [...failedHttp],
        consoleErrors: [...consoleErrors],
      };
    }

    async function evaluate(expression, { awaitPromise = false } = {}) {
      const res = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise,
        returnByValue: true,
      });
      if (res.exceptionDetails) {
        const msg =
          res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Evaluation error';
        throw new Error(`Runtime.evaluate failed: ${msg}`);
      }
      return res.result?.value;
    }

    async function setEmulatedMedia({ media = '', features = [] } = {}) {
      await cdp.send('Emulation.setEmulatedMedia', { media, features });
    }

    async function captureScreenshot({ fullPage = true } = {}) {
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: fullPage,
      });
      return Buffer.from(data, 'base64');
    }

    return {
      setViewport,
      setEmulatedMedia,
      navigate,
      evaluate,
      captureScreenshot,
      close,
    };
  } catch (err) {
    await close();
    throw err;
  }
}
