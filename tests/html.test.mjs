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

function walkFiles(dir, ext) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, ext));
    } else if (entry.isFile() && full.endsWith(ext)) {
      results.push(full);
    }
  }
  return results.sort();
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

function extractTags(html, tagName = null) {
  const cleaned = stripNonMarkup(html);
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
  const tags = [];
  let m;
  while ((m = tagRe.exec(cleaned)) !== null) {
    const name = m[1].toLowerCase();
    if (tagName && name !== tagName) continue;
    tags.push({ tag: name, attrs: parseAttributes(m[2]) });
  }
  return tags;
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
  if (fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    if (stat.isFile()) return true;
    if (stat.isDirectory()) return fs.existsSync(path.join(filePath, 'index.html'));
  }
  return fs.existsSync(path.join(filePath, 'index.html'));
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
    const htmlFiles = walkFiles(PUBLIC_DIR, '.html');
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

  it('renders kitchen-sink with SRI CSS, landmarks, features, and 5 local SVG refs (zero hotlinks)', () => {
    const ksPath = path.join(PUBLIC_DIR, 'posts/kitchen-sink/index.html');
    const html = fs.readFileSync(ksPath, 'utf8');

    const linkTags = extractTags(html, 'link');
    const themeCss = linkTags.find(
      ({ attrs }) =>
        attrs.rel === 'stylesheet' &&
        /^\/css\/hugo-tufte\.min\.[a-f0-9]+\.css$/.test(attrs.href || ''),
    );
    assert.ok(themeCss, 'Expected fingerprinted /css/hugo-tufte.min.<hash>.css stylesheet link');
    assert.match(
      themeCss.attrs.integrity || '',
      /^sha256-[A-Za-z0-9+/=]+$/,
      'Expected sha256 SRI integrity attribute on bundled theme CSS',
    );

    const mainTags = extractTags(html, 'main');
    assert.ok(
      mainTags.some(({ attrs }) => attrs.id === 'main'),
      'Expected <main id="main"> landmark',
    );

    const allTags = extractTags(html);
    assert.ok(
      allTags.some(({ attrs }) => (attrs.class || '').split(/\s+/).includes('skip-link')),
      'Expected .skip-link anchor',
    );

    for (const token of ['katex', 'csl-bib-body', 'sidenote', 'marginnote', 'epigraph', 'lntable']) {
      assert.ok(html.includes(token), `Expected kitchen-sink HTML to include "${token}"`);
    }

    const imgTags = extractTags(html, 'img');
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

  it('omits KaTeX completely on no-math control page', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'posts/no-math/index.html'), 'utf8');
    assert.doesNotMatch(html, /katex/i, 'Expected zero katex references on /posts/no-math/');
    assert.doesNotMatch(
      html,
      /renderMathInElement/,
      'Expected zero KaTeX auto-render calls on /posts/no-math/',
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
