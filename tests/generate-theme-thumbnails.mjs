#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PUBLIC_DIR,
  THEME_ROOT,
  buildExampleSite,
  findImageMagick,
  getImageDimensions,
  launchChromeAndConnect,
  startStaticServer,
} from './lib/runner.mjs';

const IMAGES_DIR = path.join(THEME_ROOT, 'images');
const SCREENSHOT_PATH = path.join(IMAGES_DIR, 'screenshot.png');
const THUMBNAIL_PATH = path.join(IMAGES_DIR, 'tn.png');

async function main() {
  const im = findImageMagick();
  const build = buildExampleSite();
  console.log(`Built exampleSite in ${build.ms} ms (ImageMagick v${im.version})`);

  fs.mkdirSync(IMAGES_DIR, { recursive: true });

  let server = null;
  let browser = null;

  try {
    server = await startStaticServer(PUBLIC_DIR);
    browser = await launchChromeAndConnect({ allowedOrigin: server.origin });

    await browser.setViewport({ width: 1500, height: 1000, mobile: false, deviceScaleFactor: 1 });
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    if (nav.failedHttp.length || nav.consoleErrors.length) {
      throw new Error(`Page errors on /posts/kitchen-sink/: ${[...nav.failedHttp, ...nav.consoleErrors].join('; ')}`);
    }

    const pngBuf = await browser.captureScreenshot({ fullPage: false });
    fs.writeFileSync(SCREENSHOT_PATH, pngBuf);

    im.convert([SCREENSHOT_PATH, '-filter', 'Lanczos', '-resize', '900x600!', THUMBNAIL_PATH]);

    const shotDim = getImageDimensions(im, SCREENSHOT_PATH);
    const tnDim = getImageDimensions(im, THUMBNAIL_PATH);

    assert.deepEqual(shotDim, { w: 1500, h: 1000 }, `Expected screenshot.png to be 1500x1000, got ${shotDim.w}x${shotDim.h}`);
    assert.deepEqual(tnDim, { w: 900, h: 600 }, `Expected tn.png to be 900x600, got ${tnDim.w}x${tnDim.h}`);

    console.log(`Generated images/screenshot.png (${shotDim.w}x${shotDim.h}) and images/tn.png (${tnDim.w}x${tnDim.h})`);
  } finally {
    await browser?.close();
    await server?.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
