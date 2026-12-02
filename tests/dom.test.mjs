import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  PUBLIC_DIR,
  buildExampleSite,
  launchChromeAndConnect,
  startStaticServer,
} from './lib/runner.mjs';

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 900, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
];

const ROUTES = [
  '/',
  '/posts/kitchen-sink/',
  '/posts/no-math/',
  '/posts/',
  '/tags/',
  '/a-book/',
  '/404.html',
];

describe('exampleSite DOM, computed-style, and interaction contracts', () => {
  let server = null;
  let browser = null;

  before(async () => {
    buildExampleSite();
    server = await startStaticServer(PUBLIC_DIR);
    browser = await launchChromeAndConnect({ allowedOrigin: server.origin });
  });

  after(async () => {
    await browser?.close();
    await server?.close();
  });

  for (const vp of VIEWPORTS) {
    describe(`viewport ${vp.name} (${vp.width}x${vp.height})`, () => {
      for (const route of ROUTES) {
        it(`passes network, font, image, and overflow invariants on ${route}`, async () => {
          await browser.setViewport(vp);
          const nav = await browser.navigate(`${server.origin}${route}`);

          assert.deepEqual(
            nav.failedHttp,
            [],
            `Failed localhost HTTP requests on ${route} (${vp.name}): ${nav.failedHttp.join(', ')}`,
          );
          assert.deepEqual(
            nav.consoleErrors,
            [],
            `Console/page errors on ${route} (${vp.name}): ${nav.consoleErrors.join('; ')}`,
          );

          const metrics = await browser.evaluate(`(() => {
            const brokenImages = Array.from(document.images)
              .filter((img) => !img.complete || img.naturalWidth === 0)
              .map((img) => img.currentSrc || img.getAttribute('src') || '(no src)');
            const hasEtBookFont = Array.from(document.fonts).some(
              (f) => f.family.replace(/["']/g, '') === 'et-book' && f.status === 'loaded',
            );
            return {
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
              brokenImages,
              hasEtBookFont,
            };
          })()`);

          assert.deepEqual(
            metrics.brokenImages,
            [],
            `Broken images on ${route} (${vp.name}): ${metrics.brokenImages.join(', ')}`,
          );
          assert.ok(
            metrics.scrollWidth <= vp.width && metrics.scrollWidth <= metrics.innerWidth,
            `Horizontal overflow on ${route} (${vp.name}): scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}, viewport=${vp.width}`,
          );
          assert.ok(
            metrics.hasEtBookFont,
            `Expected loaded et-book webfont on ${route} (${vp.name})`,
          );
        });
      }
    });
  }

  it('enforces desktop Tufte layout and computed-style contracts on /posts/kitchen-sink/', async () => {
    await browser.setViewport(VIEWPORTS[0]);
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    assert.deepEqual(nav.failedHttp, []);
    assert.deepEqual(nav.consoleErrors, []);

    const checks = await browser.evaluate(`(() => {
      const sup = document.querySelector('sup');
      const nestedBqP = document.querySelector('blockquote blockquote p');
      const bqFigure = document.querySelector('blockquote figure');
      const cslBody = document.querySelector('.csl-bib-body');
      const cslEntry = document.querySelector('.csl-entry');
      const preBlocks = Array.from(document.querySelectorAll('pre[tabindex="0"]')).map((pre) => ({
        scrollWidth: pre.scrollWidth,
        clientWidth: pre.clientWidth,
      }));
      const footer = document.querySelector('footer.page-footer');
      const metaItems = Array.from(document.querySelectorAll('ul.content-meta li')).map((li) =>
        li.getBoundingClientRect().top,
      );
      const tableHeader = document.querySelector('section:not(.list-section) table:not(.lntable) th:not(:last-child)');
      const tableCell = document.querySelector('section:not(.list-section) table:not(.lntable) td:not(:last-child)');

      return {
        supLineHeight: sup ? getComputedStyle(sup).lineHeight : null,
        nestedBqWidth: nestedBqP ? nestedBqP.getBoundingClientRect().width : null,
        bqFigureWidth: bqFigure ? bqFigure.getBoundingClientRect().width : null,
        cslBodyWidth: cslBody ? cslBody.getBoundingClientRect().width : null,
        cslEntryTextIndent: cslEntry ? parseFloat(getComputedStyle(cslEntry).textIndent) : null,
        preBlocks,
        footerColor: footer ? getComputedStyle(footer).color : null,
        metaItems,
        tableHeaderPaddingRight: tableHeader ? parseFloat(getComputedStyle(tableHeader).paddingRight) : null,
        tableCellPaddingRight: tableCell ? parseFloat(getComputedStyle(tableCell).paddingRight) : null,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    })()`);

    assert.equal(checks.supLineHeight, '0px', 'Expected sup { line-height: 0; } from tufte-css v1.9.0 #175');
    assert.ok(
      checks.nestedBqWidth !== null && checks.nestedBqWidth >= 400,
      `Expected nested blockquote p width >= 400px, got ${checks.nestedBqWidth}`,
    );
    assert.ok(
      checks.bqFigureWidth !== null && checks.bqFigureWidth >= 400,
      `Expected blockquote figure width >= 400px, got ${checks.bqFigureWidth}`,
    );
    assert.ok(
      checks.cslBodyWidth !== null && checks.cslBodyWidth <= 600 && checks.cslBodyWidth >= 400,
      `Expected .csl-bib-body width in prose column (400..600px), got ${checks.cslBodyWidth}`,
    );
    assert.ok(
      checks.cslEntryTextIndent !== null && checks.cslEntryTextIndent < 0,
      `Expected negative .csl-entry hanging text-indent, got ${checks.cslEntryTextIndent}`,
    );
    assert.ok(
      checks.preBlocks.some((b) => b.scrollWidth > b.clientWidth),
      `Expected at least one scrollable <pre tabindex="0"> block (scrollWidth > clientWidth), got ${JSON.stringify(checks.preBlocks)}`,
    );
    assert.ok(
      checks.scrollWidth <= 1280 && checks.scrollWidth <= checks.innerWidth,
      `Expected zero viewport overflow with wide code block, scrollWidth=${checks.scrollWidth}`,
    );
    assert.equal(
      checks.footerColor,
      'rgb(89, 89, 89)',
      'Expected footer.page-footer color rgb(89, 89, 89) for AAA contrast on #fffff8',
    );
    assert.ok(
      checks.metaItems.length >= 4 &&
        Math.max(...checks.metaItems) - Math.min(...checks.metaItems) < 2,
      `Expected ul.content-meta items on a single line on desktop, got tops=${JSON.stringify(checks.metaItems)}`,
    );
    assert.ok(
      checks.tableHeaderPaddingRight >= 15 && checks.tableCellPaddingRight >= 15,
      `Expected non-last content table cells to have horizontal padding >= 15px, got th=${checks.tableHeaderPaddingRight}px td=${checks.tableCellPaddingRight}px`,
    );
  });

  it('toggles mobile TOC and sidenote interactively without overflow on /posts/kitchen-sink/', async () => {
    await browser.setViewport(VIEWPORTS[1]);
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    assert.deepEqual(nav.failedHttp, []);
    assert.deepEqual(nav.consoleErrors, []);

    const interaction = await browser.evaluate(
      `(async () => {
        const toc = document.querySelector('details.toc');
        const summary = toc?.querySelector('summary');
        const label = document.querySelector('label.sidenote-number');
        const input = label?.nextElementSibling;
        const sidenote = input?.nextElementSibling;

        const before = {
          tocOpen: toc?.open ?? null,
          inputChecked: input?.checked ?? null,
          sidenoteDisplay: sidenote ? getComputedStyle(sidenote).display : null,
        };

        summary.click();
        label.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const after = {
          tocOpen: toc?.open ?? null,
          inputChecked: input?.checked ?? null,
          sidenoteDisplay: sidenote ? getComputedStyle(sidenote).display : null,
          sidenoteHeight: sidenote ? sidenote.getBoundingClientRect().height : 0,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };

        return { before, after };
      })()`,
      { awaitPromise: true },
    );

    assert.equal(interaction.before.tocOpen, false, 'Expected TOC <details> closed initially');
    assert.equal(interaction.before.inputChecked, false, 'Expected sidenote checkbox unchecked initially');
    assert.equal(interaction.before.sidenoteDisplay, 'none', 'Expected mobile sidenote hidden initially');

    assert.equal(interaction.after.tocOpen, true, 'Expected clicking TOC summary to open <details>');
    assert.equal(interaction.after.inputChecked, true, 'Expected clicking .sidenote-number label to check sibling input');
    assert.notEqual(interaction.after.sidenoteDisplay, 'none', 'Expected toggled mobile sidenote to be visible');
    assert.ok(
      interaction.after.sidenoteHeight > 0,
      `Expected toggled mobile sidenote height > 0, got ${interaction.after.sidenoteHeight}`,
    );
    assert.ok(
      interaction.after.scrollWidth <= 390 && interaction.after.scrollWidth <= interaction.after.innerWidth,
      `Expected zero overflow after mobile toggles, scrollWidth=${interaction.after.scrollWidth}`,
    );
  });
});
