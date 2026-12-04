import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, describe, it } from 'node:test';
import { PUBLIC_DIR, buildExampleSite } from './lib/runner.mjs';

const CORE_ROUTES = [
  '/index.html',
  '/posts/kitchen-sink/index.html',
  '/posts/no-math/index.html',
  '/posts/index.html',
  '/tags/index.html',
  '/a-book/index.html',
  '/404.html',
  '/index.xml',
];

function listHtmlFiles(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort();
}

function stripNonMarkup(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
}

function parseAttributes(attrStr) {
  const attrs = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = attrRe.exec(attrStr)) !== null) {
    const name = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[name] = val;
  }
  return attrs;
}

function extractTags(html) {
  const cleaned = stripNonMarkup(html);
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
  const tags = [];
  let m;
  while ((m = tagRe.exec(cleaned)) !== null) {
    tags.push({ tag: m[1].toLowerCase(), attrs: parseAttributes(m[2]) });
  }
  return tags;
}

function extractScriptAttrs(html) {
  const scriptAttrs = [];
  const scriptRe = /<script\b([^>]*)>[\s\S]*?<\/script>/gi;
  let sm;
  while ((sm = scriptRe.exec(html)) !== null) {
    scriptAttrs.push(parseAttributes(sm[1]));
  }
  return scriptAttrs;
}

function findThemeCss(tags) {
  return tags.find(
    ({ tag, attrs }) =>
      tag === 'link' &&
      attrs.rel === 'stylesheet' &&
      /^\/css\/hugo-tufte\.min\.[a-f0-9]+\.css$/.test(attrs.href || ''),
  );
}

function findThemeJs(html) {
  return extractScriptAttrs(html).find(
    (attrs) =>
      'defer' in attrs &&
      /^\/js\/tufte\.min\.[a-f0-9]+\.js$/.test(attrs.src || ''),
  );
}

function isInternalRef(url) {
  if (!url) return false;
  if (url.startsWith('#')) return false;
  if (/^(?:https?:|\/\/|mailto:|tel:|javascript:|data:)/i.test(url)) return false;
  return true;
}

function resolveInternalTarget(ref, htmlFilePath) {
  const withoutHash = ref.split('#')[0].split('?')[0];
  if (!withoutHash) return PUBLIC_DIR;
  let decoded;
  try {
    decoded = decodeURIComponent(withoutHash);
  } catch {
    decoded = withoutHash;
  }
  if (decoded.startsWith('/')) {
    return path.resolve(PUBLIC_DIR, decoded.replace(/^\/+/, ''));
  }
  return path.resolve(path.dirname(htmlFilePath), decoded);
}

function targetExists(filePath) {
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return false;
  }
  if (!fs.existsSync(filePath)) return false;
  const stat = fs.statSync(filePath);
  if (stat.isFile()) return true;
  if (stat.isDirectory()) return fs.existsSync(path.join(filePath, 'index.html'));
  return false;
}

describe('exampleSite HTML verification', () => {
  before(() => {
    buildExampleSite();
  });

  it('generates all core routes', () => {
    for (const route of CORE_ROUTES) {
      const fullPath = path.join(PUBLIC_DIR, route.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Expected built route to exist: ${route}`);
    }
  });

  it('has zero broken internal href/src links and zero leftover PureCSS classes across all HTML files', () => {
    const htmlFiles = listHtmlFiles(PUBLIC_DIR);
    assert.ok(htmlFiles.length >= 10, `Expected at least 10 HTML files, found ${htmlFiles.length}`);

    const brokenLinks = [];
    const pureHits = [];

    for (const file of htmlFiles) {
      const relFile = path.relative(PUBLIC_DIR, file);
      const html = fs.readFileSync(file, 'utf8');
      const tags = extractTags(html);

      for (const { tag, attrs } of tags) {
        if (attrs.class) {
          const classes = attrs.class.split(/\s+/);
          for (const cls of classes) {
            if (cls === 'pure-g' || cls === 'pure-u-1' || cls === 'pure-table') {
              pureHits.push(`${relFile}: <${tag} class="${attrs.class}">`);
            }
          }
        }

        for (const attr of ['href', 'src']) {
          const val = attrs[attr];
          if (!isInternalRef(val)) continue;
          const resolved = resolveInternalTarget(val, file);
          if (!targetExists(resolved)) {
            brokenLinks.push(`${relFile}: <${tag} ${attr}="${val}"> -> missing ${path.relative(PUBLIC_DIR, resolved)}`);
          }
        }
      }
    }

    assert.deepEqual(brokenLinks, [], `Broken internal links found:\n${brokenLinks.join('\n')}`);
    assert.deepEqual(pureHits, [], `Leftover PureCSS classes found:\n${pureHits.join('\n')}`);
  });

  it('renders kitchen-sink with SRI CSS/JS, dark-mode FOUC guard, sticky TOC markup, landmarks, features, and 5 local SVG refs (zero hotlinks)', () => {
    const ksPath = path.join(PUBLIC_DIR, 'posts/kitchen-sink/index.html');
    const html = fs.readFileSync(ksPath, 'utf8');
    const tags = extractTags(html);

    const themeCss = findThemeCss(tags);
    assert.ok(themeCss, 'Expected fingerprinted /css/hugo-tufte.min.<hash>.css stylesheet link');
    assert.match(
      themeCss.attrs.integrity || '',
      /^sha256-[A-Za-z0-9+/=]+$/,
      'Expected sha256 SRI integrity attribute on bundled theme CSS',
    );

    const themeJs = findThemeJs(html);
    assert.ok(themeJs, 'Expected deferred fingerprinted /js/tufte.min.<hash>.js script tag');
    assert.match(
      themeJs.integrity || '',
      /^sha256-[A-Za-z0-9+/=]+$/,
      'Expected sha256 SRI integrity attribute on bundled theme JS',
    );
    assert.ok(
      targetExists(resolveInternalTarget(themeJs.src, ksPath)),
      `Expected built JS bundle to exist: ${themeJs.src}`,
    );

    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
    assert.ok(headMatch, 'Expected <head> section');
    const headHtml = headMatch[1];
    const foucIdx = headHtml.indexOf('dataset.theme');
    const cssIdx = headHtml.indexOf(themeCss.attrs.href);
    assert.ok(
      foucIdx >= 0 && cssIdx >= 0 && foucIdx < cssIdx,
      'Expected zero-FOUC inline theme script in <head> before bundled CSS link',
    );

    assert.ok(
      tags.some(
        ({ tag, attrs }) =>
          tag === 'button' && (attrs.class || '').split(/\s+/).includes('theme-toggle'),
      ),
      'Expected .theme-toggle button in header',
    );

    assert.ok(
      tags.some(
        ({ tag, attrs }) =>
          tag === 'article' && (attrs.class || '').split(/\s+/).includes('has-toc'),
      ),
      'Expected <article class="has-toc"> on kitchen-sink',
    );

    assert.ok(
      tags.some(
        ({ tag, attrs }) =>
          tag === 'aside' && (attrs.class || '').split(/\s+/).includes('toc-sidebar'),
      ),
      'Expected <aside class="toc-sidebar"> on kitchen-sink',
    );

    assert.ok(
      tags.some(({ tag, attrs }) => tag === 'main' && attrs.id === 'main'),
      'Expected <main id="main"> landmark',
    );

    assert.ok(
      tags.some(({ attrs }) => (attrs.class || '').split(/\s+/).includes('skip-link')),
      'Expected .skip-link anchor',
    );

    for (const token of ['katex', 'csl-bib-body', 'sidenote', 'marginnote', 'epigraph', 'lntable']) {
      assert.ok(html.includes(token), `Expected kitchen-sink HTML to include "${token}"`);
    }

    const imgTags = tags.filter(({ tag }) => tag === 'img');
    const localSvgs = imgTags.filter(({ attrs }) => /^\/img\/[^/]+\.svg$/.test(attrs.src || ''));
    assert.equal(
      localSvgs.length,
      5,
      `Expected 5 local /img/*.svg refs in kitchen-sink, found ${localSvgs.length}: ${localSvgs.map((t) => t.attrs.src).join(', ')}`,
    );

    const externalImgs = imgTags.filter(({ attrs }) => /^(?:https?:)?\/\//i.test(attrs.src || ''));
    assert.deepEqual(
      externalImgs.map((t) => t.attrs.src),
      [],
      'Expected zero external <img src> hotlinks in kitchen-sink',
    );
  });

  it('bundles .prompt and .prompt-copy styling and JS handler in theme assets', () => {
    const ksHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'posts/kitchen-sink/index.html'), 'utf8');
    const tags = extractTags(ksHtml);
    const themeCss = findThemeCss(tags);
    assert.ok(themeCss, 'Expected bundled theme CSS stylesheet link');

    const bundledCss = fs.readFileSync(
      path.join(PUBLIC_DIR, themeCss.attrs.href.replace(/^\/+/, '')),
      'utf8',
    );
    assert.match(
      bundledCss,
      /section>div\.prompt,div\.prompt\{[^}]*position:\s*relative/,
      'Expected position: relative on .prompt in bundled CSS',
    );
    assert.match(
      bundledCss,
      /section>div\.prompt,div\.prompt\{[^}]*width:\s*55%/,
      'Expected desktop 55% width rule for .prompt in bundled CSS',
    );
    assert.match(
      bundledCss,
      /section>div\.prompt,div\.prompt\{[^}]*border:\s*1px dashed var\(--border-strong\)/,
      'Expected dashed --border-strong frame for .prompt in bundled CSS',
    );
    assert.match(
      bundledCss,
      /div\.prompt::?before\{[^}]*content:\s*"Prompt"[^}]*padding-right:\s*4\.5rem/,
      'Expected div.prompt::before "Prompt" label with padding-right: 4.5rem in bundled CSS',
    );
    assert.match(
      bundledCss,
      /\.prompt-copy\{[^}]*position:\s*absolute[^}]*top:\s*0?\.7rem[^}]*right:\s*0?\.85rem/,
      'Expected .prompt-copy absolute top-right corner positioning in bundled CSS',
    );
    assert.match(
      bundledCss,
      /\.prompt-copy:hover,\.prompt-copy\[data-copied=["']?true["']?\]\{[^}]*color:\s*var\(--fg\)[^}]*background-color:\s*var\(--surface-hover\)/,
      'Expected .prompt-copy hover and copied state colors in bundled CSS',
    );
    assert.match(
      bundledCss,
      /\.prompt-copy:focus-visible\{[^}]*outline:\s*2px solid currentColor/,
      'Expected .prompt-copy:focus-visible outline rule in bundled CSS',
    );
    assert.match(
      bundledCss,
      /div\.prompt>:first-child,div\.prompt>\.prompt-copy\+\*\{margin-top:\s*0\}/,
      'Expected first content child after .prompt-copy to reset margin-top: 0 in bundled CSS',
    );
    assert.match(
      bundledCss,
      /@media\(max-width:760px\)\{[^}]*section>div\.prompt,div\.prompt\{width:\s*100%\}/,
      'Expected mobile 100% width rule for .prompt in bundled CSS',
    );
    assert.match(
      bundledCss,
      /@media print\{[\s\S]*\.prompt-copy[^{]*\{display:\s*none\s*!important\}[\s\S]*section>div\.prompt,div\.prompt[\s\S]*width:\s*100%[\s\S]*div\.prompt[\s\S]*break-inside:\s*avoid/,
      'Expected print hide for .prompt-copy plus .prompt width and break-inside: avoid rules in bundled CSS',
    );

    const themeJs = findThemeJs(ksHtml);
    assert.ok(themeJs, 'Expected bundled theme JS script tag');
    const bundledJs = fs.readFileSync(
      path.join(PUBLIC_DIR, themeJs.src.replace(/^\/+/, '')),
      'utf8',
    );
    for (const token of ['prompt-copy', 'Copy prompt', 'Copied', 'writeText', 'execCommand', 'dataset.copied']) {
      assert.ok(
        bundledJs.includes(token),
        `Expected bundled theme JS to include "${token}" for prompt copy buttons`,
      );
    }
  });

  it('omits KaTeX and TOC sidebar completely on no-math control page', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'posts/no-math/index.html'), 'utf8');
    assert.doesNotMatch(html, /katex/i, 'Expected zero katex references on /posts/no-math/');
    assert.doesNotMatch(
      html,
      /renderMathInElement/,
      'Expected zero KaTeX auto-render calls on /posts/no-math/',
    );
    assert.doesNotMatch(
      html,
      /toc-sidebar|has-toc/,
      'Expected no TOC sidebar or has-toc class on /posts/no-math/',
    );
  });

  it('emits valid RSS XML without checkbox or heading-anchor leaks', () => {
    const xml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.xml'), 'utf8');
    assert.match(xml, /<rss\b/, 'Expected <rss> root element');
    assert.match(xml, /<channel>/, 'Expected <channel> element');
    assert.match(xml, /<item>/, 'Expected at least one <item> element');
    assert.doesNotMatch(
      xml,
      /(?:<|&lt;)input\b[^>]*checkbox/i,
      'Expected zero raw or escaped checkbox <input> leaks in /index.xml',
    );
    assert.doesNotMatch(
      xml,
      /heading-anchor/i,
      'Expected zero heading-anchor leaks in /index.xml',
    );
  });
});
