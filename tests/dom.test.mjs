import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
const DESKTOP_WIDE = { name: 'desktop-wide', width: 1440, height: 900, mobile: false };
const TABLET = { name: 'tablet', width: 1024, height: 900, mobile: false };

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

  it('enforces desktop Tufte layout, font rendering, sticky TOC, classic fullwidth alignment, table scroll, list width, KaTeX scaling, wrapping, non-overlap, and bibliography backlinks on /posts/kitchen-sink/', async () => {
    await browser.setViewport(VIEWPORTS[0]);
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    assert.deepEqual(nav.failedHttp, []);
    assert.deepEqual(nav.consoleErrors, []);

    const checks = await browser.evaluate(
      `(async () => {
        const sup = document.querySelector('sup');
        const strong = document.querySelector('section.content-body strong');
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
        const contentTable = document.querySelector('section.content-body > table:not(.lntable)');
        const tableHeader = document.querySelector('section:not(.list-section) table:not(.lntable) th:not(:last-child)');
        const tableCell = document.querySelector('section:not(.list-section) table:not(.lntable) td:not(:last-child)');
        const hlTop = document.querySelector('section.content-body > div.highlight');
        const hlList = document.querySelector('section.content-body ul > li > div.highlight');
        const themeCssHref = document.querySelector('link[rel="stylesheet"][href*="/css/hugo-tufte.min."]')?.getAttribute('href') || null;

        // Font rendering
        const bodyStyle = getComputedStyle(document.body);
        const font = {
          bodyWeight: bodyStyle.fontWeight,
          strongWeight: strong ? getComputedStyle(strong).fontWeight : null,
          smoothing: bodyStyle.webkitFontSmoothing || bodyStyle.getPropertyValue('-webkit-font-smoothing'),
        };

        // Sticky TOC + scroll-spy
        const tocSidebar = document.querySelector('aside.toc-sidebar');
        const tocDesktop = document.querySelector('.toc-desktop');
        const tocDesktopLink = document.querySelector('.toc-desktop a');
        const tocMobile = document.querySelector('.toc-mobile');
        const contentHeader = document.querySelector('section.content-header');
        const contentBody = document.querySelector('section.content-body');
        const firstProseP = document.querySelector('section.content-body > p');
        const firstSidenote = document.querySelector('section.content-body .sidenote');

        const initialActive = document.querySelector('.toc-desktop a.is-active');
        const initialActiveHref = initialActive ? initialActive.getAttribute('href') : null;
        const initialActiveCurrent = initialActive ? initialActive.getAttribute('aria-current') : null;

        const targetHeading = document.getElementById('code-blocks');
        if (targetHeading) {
          const targetTop = targetHeading.getBoundingClientRect().top + window.scrollY - 20;
          window.scrollTo(0, targetTop);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
        }
        const scrolledActive = document.querySelector('.toc-desktop a.is-active');
        const scrolledActiveHref = scrolledActive ? scrolledActive.getAttribute('href') : null;
        const scrolledActiveCurrent = scrolledActive ? scrolledActive.getAttribute('aria-current') : null;

        window.scrollTo(0, 0);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const tocRect = tocSidebar ? tocSidebar.getBoundingClientRect() : null;
        const bodyRect = contentBody ? contentBody.getBoundingClientRect() : null;
        const headerRect = contentHeader ? contentHeader.getBoundingClientRect() : null;
        const proseLeft = firstProseP ? firstProseP.getBoundingClientRect().left : null;

        // Standard right-margin sidenote/marginnote column right edge (excluding blockquote notes)
        const stdNoteRights = Array.from(
          document.querySelectorAll('section.content-body .sidenote, section.content-body .marginnote'),
        )
          .filter((el) => !el.closest('blockquote'))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => r.right);
        const sidenoteRight = stdNoteRights.length ? Math.max(...stdNoteRights) : null;

        // Classic Tufte .fullwidth figures (left flush with prose, right flush with sidenote column)
        const fullwidthFigures = Array.from(document.querySelectorAll('section.content-body figure.fullwidth')).map((fig) => {
          const r = fig.getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            leftDiff: proseLeft !== null ? Math.abs(r.left - proseLeft) : null,
            rightDiff: sidenoteRight !== null ? Math.abs(r.right - sidenoteRight) : null,
            overlapsToc: tocRect ? r.left < tocRect.right : false,
          };
        });

        // Heading & table 55% measure constraint
        const headerMaxRight = headerRect.left + headerRect.width * 0.55 + 2;
        const bodyMaxRight = bodyRect.left + bodyRect.width * 0.55 + 2;
        const titleEl = document.querySelector('h1.content-title');
        const headingOverruns = [];
        if (titleEl && titleEl.getBoundingClientRect().right > headerMaxRight) {
          headingOverruns.push({ tag: 'h1.content-title', right: titleEl.getBoundingClientRect().right, max: headerMaxRight });
        }
        for (const h of document.querySelectorAll('section.content-body > h2, section.content-body > h3')) {
          const r = h.getBoundingClientRect();
          if (r.right > bodyMaxRight) {
            headingOverruns.push({ tag: h.tagName.toLowerCase(), text: h.textContent.trim().slice(0, 40), right: r.right, max: bodyMaxRight });
          }
        }
        for (const tbl of document.querySelectorAll('section.content-body > table:not(.lntable):not(.fullwidth)')) {
          const r = tbl.getBoundingClientRect();
          if (r.right > bodyMaxRight) {
            headingOverruns.push({ tag: 'table', right: r.right, max: bodyMaxRight });
          }
        }

        // Center-column vs right-margin sidenote/marginnote non-overlap check
        const notes = Array.from(document.querySelectorAll('section.content-body .sidenote, section.content-body .marginnote'))
          .map((el) => ({ el, rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.width > 0 && rect.height > 0);

        const centerCandidates = Array.from(
          document.querySelectorAll(
            'section.content-body > p, section.content-body > ul li, section.content-body > ol li, section.content-body > blockquote, section.content-body > h2, section.content-body > h3, section.content-body > table:not(.lntable):not(.fullwidth), section.content-body > div.highlight, section.content-body ul > li > div.highlight, section.content-body a, section.content-body :not(pre) > code',
          ),
        ).filter(
          (el) =>
            !el.closest('.sidenote, .marginnote, .fullwidth, .row') &&
            !el.classList.contains('heading-anchor'),
        );

        const overlaps = [];
        for (const el of centerCandidates) {
          const isInline = el.tagName === 'A' || el.tagName === 'CODE';
          const rects = isInline ? Array.from(el.getClientRects()) : [el.getBoundingClientRect()];
          for (const cr of rects) {
            if (cr.width <= 0 || cr.height <= 0) continue;
            for (const { el: noteEl, rect: nr } of notes) {
              const vOverlap = cr.top < nr.bottom - 1 && cr.bottom > nr.top + 1;
              const hOverlap = cr.right > nr.left + 1 && cr.left < nr.right - 1;
              if (vOverlap && hOverlap) {
                overlaps.push({
                  center: el.tagName.toLowerCase(),
                  centerText: el.textContent.trim().slice(0, 40),
                  centerRight: Math.round(cr.right),
                  noteLeft: Math.round(nr.left),
                  noteText: noteEl.textContent.trim().slice(0, 40),
                });
              }
            }
          }
        }

        // CSL bibliography backlinks
        const bibEntries = Array.from(document.querySelectorAll('.csl-bib-body .csl-entry')).map((entry) => {
          const backrefs = Array.from(entry.querySelectorAll('a.bib-backref')).map((a) => {
            const href = a.getAttribute('href') || '';
            const target = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
            return {
              href,
              text: a.textContent,
              targetExists: Boolean(target),
              targetHasCiteRefClass: Boolean(target && target.classList.contains('cite-ref')),
            };
          });
          return { backrefs };
        });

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
          contentTable: contentTable
            ? {
                scrollHeight: contentTable.scrollHeight,
                clientHeight: contentTable.clientHeight,
                overflowY: getComputedStyle(contentTable).overflowY,
              }
            : null,
          hlTopRight: hlTop ? hlTop.getBoundingClientRect().right : null,
          hlListRight: hlList ? hlList.getBoundingClientRect().right : null,
          themeCssHref,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          font,
          toc: {
            position: tocSidebar ? getComputedStyle(tocSidebar).position : null,
            tocRight: tocRect ? tocRect.right : null,
            bodyLeft: bodyRect ? bodyRect.left : null,
            desktopDisplay: tocDesktop ? getComputedStyle(tocDesktop).display : null,
            desktopWidth: tocDesktop ? tocDesktop.getBoundingClientRect().width : 0,
            desktopHeight: tocDesktop ? tocDesktop.getBoundingClientRect().height : 0,
            linkFontSize: tocDesktopLink ? getComputedStyle(tocDesktopLink).fontSize : null,
            sidenoteFontSize: firstSidenote ? getComputedStyle(firstSidenote).fontSize : null,
            mobileDisplay: tocMobile ? getComputedStyle(tocMobile).display : null,
            initialActiveHref,
            initialActiveCurrent,
            scrolledActiveHref,
            scrolledActiveCurrent,
          },
          proseLeft,
          sidenoteRight,
          fullwidthFigures,
          headingOverruns,
          overlaps,
          bibEntries,
          noteCount: notes.length,
        };
      })()`,
      { awaitPromise: true },
    );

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
    assert.ok(checks.contentTable !== null, 'Expected content table in /posts/kitchen-sink/');
    assert.equal(
      checks.contentTable.overflowY,
      'hidden',
      `Expected content table overflowY === 'hidden', got ${checks.contentTable.overflowY}`,
    );
    assert.equal(
      checks.contentTable.scrollHeight,
      checks.contentTable.clientHeight,
      `Expected zero vertical scroll on content table (scrollHeight=${checks.contentTable.scrollHeight}, clientHeight=${checks.contentTable.clientHeight})`,
    );
    assert.ok(
      checks.hlTopRight !== null &&
        checks.hlListRight !== null &&
        Math.abs(checks.hlListRight - checks.hlTopRight) <= 2,
      `Expected bullet-nested .highlight right edge to match top-level .highlight (hlList=${checks.hlListRight}, hlTop=${checks.hlTopRight})`,
    );
    assert.ok(checks.themeCssHref, 'Expected bundled theme CSS stylesheet link');
    const bundledCss = fs.readFileSync(path.join(PUBLIC_DIR, checks.themeCssHref.replace(/^\/+/, '')), 'utf8');
    assert.match(
      bundledCss,
      /\.katex\{[^}]*font-size:\s*1\.05em/,
      'Expected .katex optical scaling rule (font-size:1.05em) in bundled CSS',
    );
    assert.match(
      bundledCss,
      /\.katex-display\{[^}]*padding:\s*\.25rem 4px/,
      'Expected .katex-display horizontal/vertical strut padding rule in bundled CSS',
    );

    // Font rendering
    assert.equal(checks.font.bodyWeight, '400', 'Expected body computed fontWeight === 400');
    assert.equal(checks.font.strongWeight, '700', 'Expected strong computed fontWeight === 700');
    assert.equal(
      checks.font.smoothing,
      'antialiased',
      `Expected -webkit-font-smoothing: antialiased, got ${checks.font.smoothing}`,
    );

    // Sticky TOC + scroll-spy
    assert.equal(checks.toc.position, 'sticky', 'Expected aside.toc-sidebar position: sticky');
    assert.ok(
      checks.toc.tocRight !== null && checks.toc.bodyLeft !== null && checks.toc.tocRight < checks.toc.bodyLeft,
      `Expected .toc-sidebar strictly left of .content-body (tocRight=${checks.toc.tocRight}, bodyLeft=${checks.toc.bodyLeft})`,
    );
    assert.notEqual(checks.toc.desktopDisplay, 'none', 'Expected .toc-desktop visible at 1280px');
    assert.ok(checks.toc.desktopWidth > 0 && checks.toc.desktopHeight > 0, 'Expected non-zero .toc-desktop box');
    assert.equal(
      checks.toc.linkFontSize,
      '16.5px',
      `Expected .toc-desktop a fontSize === 16.5px (1.1rem), got ${checks.toc.linkFontSize}`,
    );
    assert.equal(
      checks.toc.linkFontSize,
      checks.toc.sidenoteFontSize,
      `Expected .toc-desktop a fontSize (${checks.toc.linkFontSize}) to match .sidenote fontSize (${checks.toc.sidenoteFontSize})`,
    );
    assert.equal(checks.toc.mobileDisplay, 'none', 'Expected .toc-mobile hidden at 1280px');
    assert.equal(checks.toc.initialActiveCurrent, 'true', 'Expected initial active TOC link aria-current="true"');
    assert.equal(checks.toc.scrolledActiveCurrent, 'true', 'Expected scrolled active TOC link aria-current="true"');
    assert.notEqual(
      checks.toc.scrolledActiveHref,
      checks.toc.initialActiveHref,
      `Expected scrolling down to update active TOC link (initial=${checks.toc.initialActiveHref}, scrolled=${checks.toc.scrolledActiveHref})`,
    );
    assert.equal(
      checks.toc.scrolledActiveHref,
      '#code-blocks',
      `Expected active TOC link after scrolling to #code-blocks, got ${checks.toc.scrolledActiveHref}`,
    );

    // Classic Tufte .fullwidth figures (left flush with prose, right flush with sidenote column)
    assert.equal(
      checks.fullwidthFigures.length,
      2,
      `Expected 2 figure.fullwidth elements, found ${checks.fullwidthFigures.length}`,
    );
    for (const [idx, fig] of checks.fullwidthFigures.entries()) {
      assert.ok(
        fig.leftDiff !== null && fig.leftDiff <= 2,
        `Expected figure.fullwidth #${idx + 1} left edge flush with prose (fig.left=${fig.left}, proseLeft=${checks.proseLeft})`,
      );
      assert.ok(
        fig.rightDiff !== null && fig.rightDiff <= 4,
        `Expected figure.fullwidth #${idx + 1} right edge flush with sidenote column (fig.right=${fig.right}, sidenoteRight=${checks.sidenoteRight})`,
      );
      assert.equal(fig.overlapsToc, false, `Expected figure.fullwidth #${idx + 1} not to overlap .toc-sidebar`);
    }

    // Wrapping & non-overlap
    assert.deepEqual(
      checks.headingOverruns,
      [],
      `Headings/tables exceeded 55% prose right edge: ${JSON.stringify(checks.headingOverruns)}`,
    );
    assert.ok(checks.noteCount >= 6, `Expected >= 6 visible sidenotes/marginnotes on desktop, found ${checks.noteCount}`);
    assert.deepEqual(
      checks.overlaps,
      [],
      `Center-column elements overlapped right-margin sidenotes/marginnotes: ${JSON.stringify(checks.overlaps)}`,
    );

    // CSL bibliography backlinks
    assert.equal(checks.bibEntries.length, 2, 'Expected 2 .csl-entry items');
    assert.equal(
      checks.bibEntries[0].backrefs.length,
      2,
      `Expected .csl-entry #1 to have 2 multi-backlinks, got ${JSON.stringify(checks.bibEntries[0])}`,
    );
    for (const ref of checks.bibEntries[0].backrefs) {
      assert.match(ref.href, /^#cite-ref-/, `Expected backref href to start with #cite-ref-, got ${ref.href}`);
      assert.equal(ref.targetExists, true, `Expected backref target ${ref.href} to exist in DOM`);
      assert.equal(ref.targetHasCiteRefClass, true, `Expected backref target ${ref.href} to have .cite-ref class`);
    }
    assert.equal(
      checks.bibEntries[1].backrefs.length,
      1,
      `Expected .csl-entry #2 to have 1 backlink, got ${JSON.stringify(checks.bibEntries[1])}`,
    );
    assert.match(checks.bibEntries[1].backrefs[0].href, /^#cite-ref-/);
    assert.equal(checks.bibEntries[1].backrefs[0].targetExists, true);
    assert.equal(checks.bibEntries[1].backrefs[0].targetHasCiteRefClass, true);
  });

  it('aligns classic Tufte .fullwidth figures and list-nested code blocks at 1440x900 desktop (TOC and non-TOC)', async () => {
    await browser.setViewport(DESKTOP_WIDE);

    for (const route of ['/posts/kitchen-sink/', '/posts/tufte-css/']) {
      const nav = await browser.navigate(`${server.origin}${route}`);
      assert.deepEqual(nav.failedHttp, [], `Failed HTTP on ${route} at 1440x900`);
      assert.deepEqual(nav.consoleErrors, [], `Console errors on ${route} at 1440x900`);

      const metrics = await browser.evaluate(`(() => {
        const tocSidebar = document.querySelector('aside.toc-sidebar');
        const tocRect = tocSidebar ? tocSidebar.getBoundingClientRect() : null;
        const firstP = document.querySelector('section.content-body > p');
        const proseLeft = firstP ? firstP.getBoundingClientRect().left : null;
        const stdNoteRights = Array.from(
          document.querySelectorAll('section.content-body .sidenote, section.content-body .marginnote'),
        )
          .filter((el) => !el.closest('blockquote'))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => r.right);
        const sidenoteRight = stdNoteRights.length ? Math.max(...stdNoteRights) : null;
        const fullwidths = Array.from(document.querySelectorAll('section.content-body figure.fullwidth')).map((fig) => {
          const r = fig.getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            leftDiff: proseLeft !== null ? Math.abs(r.left - proseLeft) : null,
            rightDiff: sidenoteRight !== null ? Math.abs(r.right - sidenoteRight) : null,
            overlapsToc: tocRect && tocRect.width > 0 ? r.left < tocRect.right : false,
          };
        });
        const hlTop = document.querySelector('section.content-body > div.highlight');
        const hlList = document.querySelector('section.content-body ul > li > div.highlight');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          proseLeft,
          sidenoteRight,
          fullwidths,
          hlTopRight: hlTop ? hlTop.getBoundingClientRect().right : null,
          hlListRight: hlList ? hlList.getBoundingClientRect().right : null,
        };
      })()`);

      assert.ok(
        metrics.scrollWidth <= 1440 && metrics.scrollWidth <= metrics.innerWidth,
        `Horizontal overflow on ${route} at 1440x900: scrollWidth=${metrics.scrollWidth}`,
      );
      assert.ok(
        metrics.fullwidths.length >= 2,
        `Expected >= 2 figure.fullwidth elements on ${route} at 1440x900, found ${metrics.fullwidths.length}`,
      );
      for (const [idx, fig] of metrics.fullwidths.entries()) {
        assert.ok(
          fig.leftDiff !== null && fig.leftDiff <= 2,
          `Expected ${route} figure.fullwidth #${idx + 1} left flush with prose at 1440x900 (fig.left=${fig.left}, proseLeft=${metrics.proseLeft})`,
        );
        assert.ok(
          fig.rightDiff !== null && fig.rightDiff <= 4,
          `Expected ${route} figure.fullwidth #${idx + 1} right flush with sidenote column at 1440x900 (fig.right=${fig.right}, sidenoteRight=${metrics.sidenoteRight})`,
        );
        assert.equal(
          fig.overlapsToc,
          false,
          `Expected ${route} figure.fullwidth #${idx + 1} clear of .toc-sidebar at 1440x900`,
        );
      }
      if (metrics.hlTopRight !== null && metrics.hlListRight !== null) {
        assert.ok(
          Math.abs(metrics.hlListRight - metrics.hlTopRight) <= 2,
          `Expected ${route} bullet-nested .highlight right edge to match top-level .highlight at 1440x900 (hlList=${metrics.hlListRight}, hlTop=${metrics.hlTopRight})`,
        );
      }
    }
  });

  it('aligns desktop header, title, main content, and footer across TOC and non-TOC routes at 1280x900 and 1440x900 without overflow', async () => {
    const ALIGNMENT_ROUTES = [
      { route: '/posts/kitchen-sink/', expectToc: true, expectBrand: true, expectContent: true },
      { route: '/', expectToc: false, expectBrand: true, expectContent: true },
      { route: '/posts/', expectToc: false, expectBrand: true, expectContent: true },
      { route: '/posts/no-math/', expectToc: false, expectBrand: true, expectContent: true },
      { route: '/404.html', expectToc: false, expectBrand: true, expectContent: false },
      { route: '/a-book/', expectToc: false, expectBrand: false, expectContent: true, expectNavMenu: true },
    ];

    for (const vp of [VIEWPORTS[0], DESKTOP_WIDE]) {
      await browser.setViewport(vp);
      let referenceLeft = null;

      for (const spec of ALIGNMENT_ROUTES) {
        const nav = await browser.navigate(`${server.origin}${spec.route}`);
        assert.deepEqual(nav.failedHttp, [], `Failed HTTP on ${spec.route} at ${vp.width}x${vp.height}`);
        assert.deepEqual(nav.consoleErrors, [], `Console errors on ${spec.route} at ${vp.width}x${vp.height}`);

        const metrics = await browser.evaluate(`(() => {
          const brand = document.querySelector('header.brand');
          const title = document.querySelector('h1.content-title, h1#title, header.brand h1.site-title');
          const content = document.querySelector('section.content-body > p, section > p, .list-section > ul');
          const listSection = document.querySelector('.list-section');
          const footer = document.querySelector('footer.page-footer');
          const navMenu = document.querySelector('article > nav.menu');
          const tocSidebar = document.querySelector('aside.toc-sidebar');
          const overflowTargets = Array.from(
            document.querySelectorAll('div.prompt, .list-section, footer.page-footer'),
          ).map((el) => {
            const r = el.getBoundingClientRect();
            return {
              tag: el.tagName.toLowerCase(),
              cls: el.className,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              left: r.left,
              right: r.right,
            };
          });
          return {
            hasTocClass: Boolean(document.querySelector('article.has-toc')),
            hasTocSidebar: Boolean(tocSidebar && tocSidebar.getBoundingClientRect().width > 0),
            tocRight: tocSidebar ? tocSidebar.getBoundingClientRect().right : null,
            brandLeft: brand ? brand.getBoundingClientRect().left : null,
            titleLeft: title ? title.getBoundingClientRect().left : null,
            contentLeft: content ? content.getBoundingClientRect().left : null,
            listSectionLeft: listSection ? listSection.getBoundingClientRect().left : null,
            footerLeft: footer ? footer.getBoundingClientRect().left : null,
            navMenuLeft: navMenu ? navMenu.getBoundingClientRect().left : null,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            overflowTargets,
          };
        })()`);

        assert.equal(
          metrics.hasTocClass,
          spec.expectToc,
          `Expected article.has-toc=${spec.expectToc} on ${spec.route} (${vp.name})`,
        );
        assert.equal(
          metrics.hasTocSidebar,
          spec.expectToc,
          `Expected aside.toc-sidebar=${spec.expectToc} on ${spec.route} (${vp.name})`,
        );
        if (spec.expectBrand) {
          assert.notEqual(metrics.brandLeft, null, `Expected header.brand on ${spec.route} (${vp.name})`);
        }
        assert.notEqual(metrics.titleLeft, null, `Expected page title heading on ${spec.route} (${vp.name})`);
        assert.notEqual(metrics.footerLeft, null, `Expected footer.page-footer on ${spec.route} (${vp.name})`);
        if (spec.expectContent) {
          assert.notEqual(metrics.contentLeft, null, `Expected main content element on ${spec.route} (${vp.name})`);
        }
        if (spec.expectNavMenu) {
          assert.notEqual(metrics.navMenuLeft, null, `Expected article > nav.menu on ${spec.route} (${vp.name})`);
        }
        if (spec.expectToc) {
          assert.ok(
            metrics.tocRight !== null && metrics.tocRight < metrics.brandLeft,
            `Expected aside.toc-sidebar strictly left of header.brand on ${spec.route} (${vp.name})`,
          );
        }

        if (referenceLeft === null) {
          referenceLeft = metrics.brandLeft;
        }

        const anchors = [
          ...(metrics.brandLeft !== null ? [['header.brand', metrics.brandLeft]] : []),
          ['page title', metrics.titleLeft],
          ['footer.page-footer', metrics.footerLeft],
          ...(metrics.contentLeft !== null ? [['main content', metrics.contentLeft]] : []),
          ...(metrics.listSectionLeft !== null ? [['.list-section', metrics.listSectionLeft]] : []),
          ...(metrics.navMenuLeft !== null ? [['nav.menu', metrics.navMenuLeft]] : []),
        ];
        for (const [label, left] of anchors) {
          assert.ok(
            Math.abs(left - referenceLeft) <= 1,
            `Expected ${label} left (${left}) on ${spec.route} (${vp.name}) to align within 1px of TOC reference (${referenceLeft})`,
          );
        }

        assert.ok(
          metrics.scrollWidth <= vp.width && metrics.scrollWidth <= metrics.innerWidth,
          `Horizontal overflow on ${spec.route} (${vp.name}): scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}`,
        );
        for (const t of metrics.overflowTargets) {
          assert.ok(
            t.scrollWidth <= t.clientWidth + 1,
            `Element ${t.tag}.${t.cls} overflowed horizontally on ${spec.route} (${vp.name}): scrollWidth=${t.scrollWidth}, clientWidth=${t.clientWidth}`,
          );
          assert.ok(
            t.left >= 0 && t.right <= metrics.innerWidth + 0.5,
            `Element ${t.tag}.${t.cls} exceeded viewport bounds on ${spec.route} (${vp.name}): left=${t.left}, right=${t.right}, innerWidth=${metrics.innerWidth}`,
          );
        }
      }
    }
  });

  it('toggles mobile TOC and sidenote interactively without overflow on /posts/kitchen-sink/', async () => {
    await browser.setViewport(VIEWPORTS[1]);
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    assert.deepEqual(nav.failedHttp, []);
    assert.deepEqual(nav.consoleErrors, []);

    const interaction = await browser.evaluate(
      `(async () => {
        const tocDesktop = document.querySelector('.toc-desktop');
        const toc = document.querySelector('details.toc.toc-mobile');
        const summary = toc?.querySelector('summary');
        const label = document.querySelector('label.sidenote-number');
        const input = label?.nextElementSibling;
        const sidenote = input?.nextElementSibling;

        const before = {
          tocDesktopDisplay: tocDesktop ? getComputedStyle(tocDesktop).display : null,
          tocMobileDisplay: toc ? getComputedStyle(toc).display : null,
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
          hlTopRight: document.querySelector('section.content-body > div.highlight')?.getBoundingClientRect().right ?? null,
          hlListRight: document.querySelector('section.content-body ul > li > div.highlight')?.getBoundingClientRect().right ?? null,
          tableScrollHeight: document.querySelector('section.content-body > table:not(.lntable)')?.scrollHeight ?? null,
          tableClientHeight: document.querySelector('section.content-body > table:not(.lntable)')?.clientHeight ?? null,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };

        return { before, after };
      })()`,
      { awaitPromise: true },
    );

    assert.equal(interaction.before.tocDesktopDisplay, 'none', 'Expected .toc-desktop hidden on mobile');
    assert.notEqual(interaction.before.tocMobileDisplay, 'none', 'Expected .toc-mobile visible on mobile');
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
      interaction.after.hlTopRight !== null &&
        interaction.after.hlListRight !== null &&
        Math.abs(interaction.after.hlListRight - interaction.after.hlTopRight) <= 2,
      `Expected mobile bullet-nested .highlight right edge to match top-level .highlight (hlList=${interaction.after.hlListRight}, hlTop=${interaction.after.hlTopRight})`,
    );
    assert.equal(
      interaction.after.tableScrollHeight,
      interaction.after.tableClientHeight,
      `Expected zero vertical scroll on mobile content table (scrollHeight=${interaction.after.tableScrollHeight}, clientHeight=${interaction.after.tableClientHeight})`,
    );
    assert.ok(
      interaction.after.scrollWidth <= 390 && interaction.after.scrollWidth <= interaction.after.innerWidth,
      `Expected zero overflow after mobile toggles, scrollWidth=${interaction.after.scrollWidth}`,
    );
  });

  it('uses collapsible TOC on tablet (1024x900) with .toc-desktop hidden', async () => {
    await browser.setViewport(TABLET);
    const nav = await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
    assert.deepEqual(nav.failedHttp, []);
    assert.deepEqual(nav.consoleErrors, []);

    const tablet = await browser.evaluate(
      `(async () => {
        const tocDesktop = document.querySelector('.toc-desktop');
        const tocMobile = document.querySelector('details.toc.toc-mobile');
        const summary = tocMobile?.querySelector('summary');
        const before = {
          tocDesktopDisplay: tocDesktop ? getComputedStyle(tocDesktop).display : null,
          tocMobileDisplay: tocMobile ? getComputedStyle(tocMobile).display : null,
          tocOpen: tocMobile?.open ?? null,
        };
        summary.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return {
          before,
          afterOpen: tocMobile?.open ?? null,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      })()`,
      { awaitPromise: true },
    );

    assert.equal(tablet.before.tocDesktopDisplay, 'none', 'Expected .toc-desktop hidden at 1024px');
    assert.notEqual(tablet.before.tocMobileDisplay, 'none', 'Expected .toc-mobile visible at 1024px');
    assert.equal(tablet.before.tocOpen, false, 'Expected tablet TOC closed initially');
    assert.equal(tablet.afterOpen, true, 'Expected tablet TOC to open on summary click');
    assert.ok(
      tablet.scrollWidth <= 1024 && tablet.scrollWidth <= tablet.innerWidth,
      `Expected zero overflow on tablet, scrollWidth=${tablet.scrollWidth}`,
    );
  });

  it('toggles dark mode, persists across reload, and follows prefers-color-scheme: dark', async () => {
    const readThemeState = () =>
      browser.evaluate(`(() => ({
        theme: document.documentElement.dataset.theme,
        bg: getComputedStyle(document.body).backgroundColor,
        fg: getComputedStyle(document.body).color,
        stored: localStorage.getItem('theme'),
        meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
        pressed: document.querySelector('.theme-toggle')?.getAttribute('aria-pressed'),
      }))()`);
    const clickThemeToggle = () =>
      browser.evaluate(
        `(async () => {
          document.querySelector('.theme-toggle').click();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        })()`,
        { awaitPromise: true },
      );

    await browser.setViewport(VIEWPORTS[0]);
    try {
      await browser.setEmulatedMedia({ features: [{ name: 'prefers-color-scheme', value: 'light' }] });
      await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
      await browser.evaluate(`localStorage.removeItem('theme')`);
      await browser.navigate(`${server.origin}/posts/kitchen-sink/`);

      const initial = await readThemeState();
      assert.equal(initial.theme, 'light');
      assert.equal(initial.bg, 'rgb(255, 255, 248)');
      assert.equal(initial.fg, 'rgb(17, 17, 17)');
      assert.equal(initial.stored, null);

      await clickThemeToggle();
      const afterDark = await readThemeState();
      assert.equal(afterDark.theme, 'dark');
      assert.equal(afterDark.bg, 'rgb(21, 21, 21)');
      assert.equal(afterDark.fg, 'rgb(221, 221, 221)');
      assert.equal(afterDark.stored, 'dark');
      assert.equal(afterDark.meta, '#151515');
      assert.equal(afterDark.pressed, 'true');

      // Reload persists dark mode
      await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
      const afterReload = await readThemeState();
      assert.equal(afterReload.theme, 'dark');
      assert.equal(afterReload.bg, 'rgb(21, 21, 21)');
      assert.equal(afterReload.fg, 'rgb(221, 221, 221)');
      assert.equal(afterReload.stored, 'dark');

      // Click again returns to light mode
      await clickThemeToggle();
      const afterLight = await readThemeState();
      assert.equal(afterLight.theme, 'light');
      assert.equal(afterLight.bg, 'rgb(255, 255, 248)');
      assert.equal(afterLight.fg, 'rgb(17, 17, 17)');
      assert.equal(afterLight.stored, 'light');

      // Emulated prefers-color-scheme: dark activates cleanly with empty localStorage
      await browser.evaluate(`localStorage.removeItem('theme')`);
      await browser.setEmulatedMedia({ features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      await browser.navigate(`${server.origin}/posts/kitchen-sink/`);
      const emulatedDark = await readThemeState();
      assert.equal(emulatedDark.theme, 'dark');
      assert.equal(emulatedDark.bg, 'rgb(21, 21, 21)');
      assert.equal(emulatedDark.fg, 'rgb(221, 221, 221)');
      assert.equal(emulatedDark.stored, null);
    } finally {
      await browser.evaluate(`localStorage.removeItem('theme')`).catch(() => {});
      await browser.setEmulatedMedia({ features: [] }).catch(() => {});
    }
  });
});
