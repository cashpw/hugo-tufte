#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  PUBLIC_DIR,
  THEME_ROOT,
  TMP_DIR,
  buildExampleSite,
  findImageMagick,
  getImageDimensions,
  launchChromeAndConnect,
  startStaticServer,
} from './lib/runner.mjs';

const GOLDENS_DIR = path.join(THEME_ROOT, 'tests', 'goldens');
const DIFFS_DIR = path.join(TMP_DIR, 'visual-diffs');
const MAX_DIFF_RATIO = Number(process.env.MAX_DIFF_RATIO ?? '0.001');

const DESKTOP = { name: 'desktop', width: 1280, height: 900, mobile: false };
const MOBILE = { name: 'mobile', width: 390, height: 844, mobile: true };

const SHOTS = [
  { name: 'home__desktop', route: '/', viewport: DESKTOP },
  { name: 'home-dark__desktop', route: '/', viewport: DESKTOP, colorScheme: 'dark' },
  { name: 'home__mobile', route: '/', viewport: MOBILE },
  { name: 'kitchen-sink__desktop', route: '/posts/kitchen-sink/', viewport: DESKTOP },
  { name: 'kitchen-sink-dark__desktop', route: '/posts/kitchen-sink/', viewport: DESKTOP, colorScheme: 'dark' },
  { name: 'kitchen-sink__mobile', route: '/posts/kitchen-sink/', viewport: MOBILE },
  { name: 'kitchen-sink-dark__mobile', route: '/posts/kitchen-sink/', viewport: MOBILE, colorScheme: 'dark' },
  {
    name: 'kitchen-sink-interactive__mobile',
    route: '/posts/kitchen-sink/',
    viewport: MOBILE,
    async beforeCapture(browser) {
      await browser.evaluate(
        `(async () => {
          const summary = document.querySelector('details.toc summary');
          if (!summary) throw new Error('Missing details.toc summary');
          summary.click();
          const label = document.querySelector('label.sidenote-number');
          if (!label) throw new Error('Missing label.sidenote-number');
          label.click();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        })()`,
        { awaitPromise: true },
      );
    },
  },
  { name: 'posts__desktop', route: '/posts/', viewport: DESKTOP },
  { name: 'posts__mobile', route: '/posts/', viewport: MOBILE },
  { name: 'tags__desktop', route: '/tags/', viewport: DESKTOP },
  { name: 'a-book__desktop', route: '/a-book/', viewport: DESKTOP },
  { name: '404__desktop', route: '/404.html', viewport: DESKTOP },
  { name: '404__mobile', route: '/404.html', viewport: MOBILE },
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function runCompare(im, goldenPath, actualPath, diffOutPath) {
  try {
    im.compare(['-metric', 'AE', '-fuzz', '1%', goldenPath, actualPath, diffOutPath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return 0;
  } catch (err) {
    const stderr = (err.stderr || '').toString().trim();
    const token = stderr.split(/[\s(]+/)[0];
    const diffPixels = Number(token);
    if (err.status === 1 && Number.isFinite(diffPixels)) {
      return diffPixels;
    }
    throw new Error(`ImageMagick compare failed (exit ${err.status}): ${stderr}`);
  }
}

function compareShot(im, goldenPath, actualPath, diffOutPath, padDir) {
  const goldenBuf = fs.readFileSync(goldenPath);
  const actualBuf = fs.readFileSync(actualPath);
  const actualDim = getImageDimensions(im, actualPath);

  if (sha256(goldenBuf) === sha256(actualBuf)) {
    return {
      passed: true,
      kind: 'identical',
      diffPixels: 0,
      diffRatio: 0,
      goldenDim: actualDim,
      actualDim,
    };
  }

  const goldenDim = getImageDimensions(im, goldenPath);
  const dimChanged = goldenDim.w !== actualDim.w || goldenDim.h !== actualDim.h;

  let cmpGolden = goldenPath;
  let cmpActual = actualPath;
  if (dimChanged) {
    const maxW = Math.max(goldenDim.w, actualDim.w);
    const maxH = Math.max(goldenDim.h, actualDim.h);
    cmpGolden = path.join(padDir, `g-${path.basename(goldenPath)}`);
    cmpActual = path.join(padDir, `a-${path.basename(actualPath)}`);
    im.convert([goldenPath, '-background', '#fffff8', '-gravity', 'NorthWest', '-extent', `${maxW}x${maxH}`, cmpGolden]);
    im.convert([actualPath, '-background', '#fffff8', '-gravity', 'NorthWest', '-extent', `${maxW}x${maxH}`, cmpActual]);
  }

  const diffPixels = runCompare(im, cmpGolden, cmpActual, diffOutPath);
  const totalPixels = actualDim.w * actualDim.h;
  const diffRatio = totalPixels > 0 ? diffPixels / totalPixels : 1;

  if (dimChanged) {
    return {
      passed: false,
      kind: 'dimension-mismatch',
      diffPixels,
      diffRatio,
      goldenDim,
      actualDim,
    };
  }

  const passed = diffRatio <= MAX_DIFF_RATIO;
  return {
    passed,
    kind: diffPixels === 0 ? 'zero-diff' : passed ? 'within-tolerance' : 'pixel-diff',
    diffPixels,
    diffRatio,
    goldenDim,
    actualDim,
  };
}

function writeDiffReport(failures) {
  fs.mkdirSync(DIFFS_DIR, { recursive: true });
  const cards = failures
    .map((f) => {
      const baselineCell = f.hasBaseline
        ? `<a href="${escapeHtml(f.baselineFile)}"><img src="${escapeHtml(f.baselineFile)}" alt="Baseline ${escapeHtml(f.name)}"></a>`
        : '<div class="missing">Missing golden</div>';
      const diffCell = f.hasDiff
        ? `<a href="${escapeHtml(f.diffFile)}"><img src="${escapeHtml(f.diffFile)}" alt="Diff ${escapeHtml(f.name)}"></a>`
        : '<div class="missing">No diff image</div>';

      return `
      <section class="card">
        <h2>${escapeHtml(f.name)} <span>${escapeHtml(f.route)} (${f.viewport.width}x${f.viewport.height})</span></h2>
        <p class="meta">${escapeHtml(f.summary)}</p>
        <div class="grid">
          <figure><figcaption>Baseline</figcaption>${baselineCell}</figure>
          <figure><figcaption>Actual</figcaption><a href="${escapeHtml(f.actualFile)}"><img src="${escapeHtml(f.actualFile)}" alt="Actual ${escapeHtml(f.name)}"></a></figure>
          <figure><figcaption>Diff</figcaption>${diffCell}</figure>
        </div>
      </section>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Visual Diff Report - hugo-tufte</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 2rem; background: #fafaf8; color: #111; }
  h1 { margin-top: 0; }
  .card { background: #fff; border: 1px solid #ddd; border-radius: 6px; padding: 1rem 1.25rem; margin-bottom: 2rem; }
  .card h2 { margin: 0 0 0.25rem; font-size: 1.15rem; }
  .card h2 span { font-weight: normal; color: #555; font-size: 0.95rem; margin-left: 0.5rem; }
  .meta { margin: 0 0 1rem; color: #a00; font-family: monospace; font-size: 0.9rem; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; align-items: start; }
  figure { margin: 0; }
  figcaption { font-weight: 600; font-size: 0.85rem; margin-bottom: 0.4rem; color: #444; }
  img { width: 100%; height: auto; border: 1px solid #ccc; display: block; background: #fffff8; }
  .missing { padding: 2rem 1rem; border: 1px dashed #bbb; text-align: center; color: #666; }
</style>
</head>
<body>
  <h1>Visual Regression Diff Report (${failures.length} failed)</h1>
  <p>Max pixel diff ratio: ${(MAX_DIFF_RATIO * 100).toFixed(2)}% (fuzz 1%, strict dimensions). Refresh goldens on Linux with <code>npm run test:visual:update</code>.</p>
  ${cards}
</body>
</html>
`;
  fs.writeFileSync(path.join(DIFFS_DIR, 'report.html'), html);
}

async function main() {
  const update = process.env.UPDATE_GOLDENS === '1' || process.argv.includes('--update');
  const im = findImageMagick();
  const build = buildExampleSite();
  console.log(`Built exampleSite in ${build.ms} ms (ImageMagick v${im.version})`);

  fs.rmSync(DIFFS_DIR, { recursive: true, force: true });
  if (update) fs.mkdirSync(GOLDENS_DIR, { recursive: true });

  const scratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hugo-tufte-visual-'));
  const actualDir = path.join(scratchDir, 'actual');
  const padDir = path.join(scratchDir, 'pad');
  fs.mkdirSync(actualDir, { recursive: true });
  fs.mkdirSync(padDir, { recursive: true });

  let server = null;
  let browser = null;

  try {
    server = await startStaticServer(PUBLIC_DIR);
    browser = await launchChromeAndConnect({ allowedOrigin: server.origin });

    const results = [];
    const failures = [];

    for (const shot of SHOTS) {
      const t0 = Date.now();
      await browser.setViewport(shot.viewport);
      await browser.setEmulatedMedia({
        features: [{ name: 'prefers-color-scheme', value: shot.colorScheme || 'light' }],
      });
      const nav = await browser.navigate(`${server.origin}${shot.route}`);
      if (nav.failedHttp.length || nav.consoleErrors.length) {
        const errs = [...nav.failedHttp, ...nav.consoleErrors].join('; ');
        throw new Error(`Page errors while capturing ${shot.name}: ${errs}`);
      }
      if (shot.beforeCapture) {
        await shot.beforeCapture(browser);
      }

      const pngBuf = await browser.captureScreenshot({ fullPage: true });
      const actualPath = path.join(actualDir, `${shot.name}.png`);
      fs.writeFileSync(actualPath, pngBuf);

      const goldenPath = path.join(GOLDENS_DIR, `${shot.name}.png`);
      const ms = Date.now() - t0;

      if (update) {
        fs.writeFileSync(goldenPath, pngBuf);
        const dim = getImageDimensions(im, goldenPath);
        results.push({ name: shot.name, status: `UPDATED (${dim.w}x${dim.h})`, ms });
        continue;
      }

      if (!fs.existsSync(goldenPath)) {
        fs.mkdirSync(DIFFS_DIR, { recursive: true });
        const actualFile = `${shot.name}-actual.png`;
        fs.copyFileSync(actualPath, path.join(DIFFS_DIR, actualFile));
        const summary = 'MISSING_GOLDEN (run npm run test:visual:update)';
        results.push({ name: shot.name, status: `FAIL: ${summary}`, ms });
        failures.push({
          name: shot.name,
          route: shot.route,
          viewport: shot.viewport,
          summary,
          hasBaseline: false,
          hasDiff: false,
          actualFile,
        });
        continue;
      }

      const tempDiffPath = path.join(scratchDir, `${shot.name}-diff.png`);
      const cmp = compareShot(im, goldenPath, actualPath, tempDiffPath, padDir);

      if (cmp.passed) {
        const label =
          cmp.kind === 'identical'
            ? `PASS (SHA identical, 0 px, ${cmp.actualDim.w}x${cmp.actualDim.h})`
            : cmp.kind === 'zero-diff'
              ? `PASS (0 px, ${cmp.actualDim.w}x${cmp.actualDim.h})`
              : `PASS (${cmp.diffPixels} px / ${(cmp.diffRatio * 100).toFixed(4)}% <= ${(MAX_DIFF_RATIO * 100).toFixed(2)}%)`;
        results.push({ name: shot.name, status: label, ms });
      } else {
        fs.mkdirSync(DIFFS_DIR, { recursive: true });
        const baselineFile = `${shot.name}-baseline.png`;
        const actualFile = `${shot.name}-actual.png`;
        const diffFile = `${shot.name}-diff.png`;
        fs.copyFileSync(goldenPath, path.join(DIFFS_DIR, baselineFile));
        fs.copyFileSync(actualPath, path.join(DIFFS_DIR, actualFile));
        const hasDiff = fs.existsSync(tempDiffPath);
        if (hasDiff) {
          fs.copyFileSync(tempDiffPath, path.join(DIFFS_DIR, diffFile));
        }
        const summary =
          cmp.kind === 'dimension-mismatch'
            ? `DIMENSION_MISMATCH (${cmp.goldenDim.w}x${cmp.goldenDim.h} -> ${cmp.actualDim.w}x${cmp.actualDim.h}, ${cmp.diffPixels} diff px)`
            : `DIFF ${cmp.diffPixels} px (${(cmp.diffRatio * 100).toFixed(4)}% > ${(MAX_DIFF_RATIO * 100).toFixed(2)}%)`;
        results.push({ name: shot.name, status: `FAIL: ${summary}`, ms });
        failures.push({
          name: shot.name,
          route: shot.route,
          viewport: shot.viewport,
          summary,
          hasBaseline: true,
          hasDiff,
          baselineFile,
          actualFile,
          diffFile,
        });
      }
    }

    console.log(`\n=== Visual Regression (${SHOTS.length} shots) ===`);
    for (const r of results) {
      console.log(`  ${r.name.padEnd(36)} ${r.status} [${r.ms} ms]`);
    }

    if (failures.length > 0) {
      writeDiffReport(failures);
      console.error(
        `\n${failures.length}/${SHOTS.length} visual check(s) failed. Diff report: ${path.relative(THEME_ROOT, path.join(DIFFS_DIR, 'report.html'))}`,
      );
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    await server?.close();
    fs.rmSync(scratchDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
