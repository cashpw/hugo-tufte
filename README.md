# Hugo-Tufte

Hugo-Tufte is a plain-CSS, minimalist blog theme for [Hugo](https://gohugo.io/) based on [Tufte CSS](https://github.com/edwardtufte/tufte-css) (v1.9.0). It runs on standard Hugo (`>= 0.158.0`) with zero Sass or extended-edition dependencies, ships self-hosted ET-Book WOFF2 fonts and vendored `modern-normalize`, and makes zero external network requests by default unless a page opts into KaTeX math.

Live demo: [cashpw.github.io/hugo-tufte](https://cashpw.github.io/hugo-tufte/)

## Install

Requires standard [Hugo](https://gohugo.io/installation/) `>= 0.158.0` (Hugo Extended is not required).

### Option 1: Hugo Module (recommended)

Initialize your site as a Hugo module (if you have not already) and import this repository in `hugo.yaml`:

```bash
hugo mod init github.com/<you>/<your-site>
```

```yaml
module:
  imports:
    - path: github.com/cashpw/hugo-tufte
```

### Option 2: Git submodule

```bash
git submodule add https://github.com/cashpw/hugo-tufte themes/hugo-tufte
```

Set `theme: hugo-tufte` in your site configuration.

## Configuration

### Site parameters

```yaml
params:
  # Displayed under the site title in the header.
  subtitle: "A plain-CSS Tufte theme for Hugo."

  # Fallback meta description for the home page and pages without body text.
  description: "Notes and essays."

  # Optional icon paths relative to static/.
  favicon: "favicon.ico"
  # touchicon: "apple-touch-icon.png"

  # Home page post listing: "list" (compact table), "preview" (paginated excerpts), or false.
  showPostsOnHome: "list"
  showSummary: true
  mainSections: ["posts"]

  # Footer options.
  showPoweredBy: true
  showPreviousNextPost: false
  copyrightHolder: "Author Name"
  # copyright: "&copy; 2026 Author Name"

  # Math rendering via KaTeX. Off by default; opt in per page with `math: true`
  # or enable site-wide here (individual pages can still opt out with `math: false`).
  math: false
  # KaTeXVersion: "0.16.27"
  # KaTeXCDN: "//cdn.jsdelivr.net/npm"

  # Visual options.
  codeBlocksDark: false       # Force dark Dracula syntax theme even in light mode.
  sansSubtitle: false         # Render h2/h3 headings in upright sans-serif.
  marginNoteInd: "⊕"          # Mobile / multi-column toggle indicator for margin notes.
  toc: false                  # Show table of contents on all single pages (sticky sidebar >= 1200px, collapsible < 1200px).
  # tocIgnoreHeadings: ["Bibliography", "Backlinks"]  # Exclude headings when deciding whether a page has TOC content.

  # Metadata visibility.
  hideAuthor: false
  hideTags: false

  # Default target attribute for external links in the `button` shortcode (default: "_blank").
  # externalLinkTarget: "_blank"

  # Set to "production" (or run Hugo in production env) to allow crawling in robots.txt.
  # env: "production"

  # Optional social links rendered in the footer.
  github: "cashpw"
  # gitlab: ""
  # twitter: ""
  # linkedin: ""
  # patreon: ""
  # youtube: ""
  # medium: ""
  # reddit: ""
  # stackoverflow: ""
  # instagram: ""
  # mastodon: ""
  # orcid: ""
  # google_scholar: ""
```

### Page parameters

- `subtitle` (string): Subtitle shown beneath the post `h1`.
- `author` (string): Author name shown in page metadata unless `params.hideAuthor: true`.
- `date` / `lastmod` (ISO-8601 timestamp): Published date and, when on a different day, updated date with inline Heroicons.
- `tags` / `categories` (string lists): Taxonomy links; hide tags in page headers with `params.hideTags: true`.
- `description` (string): Overrides the auto-generated meta description (which strips sidenotes and heading anchors).
- `math` (boolean): Set `math: true` to load KaTeX on a page, or `math: false` to suppress KaTeX when `params.math: true` is set site-wide.
- `toc` (boolean): Show the table of contents when non-ignored headings exist (sticky left sidebar at `>= 1200px` with scroll-spy, collapsible `<details class="toc">` below `1200px`). Set `toc: false` to opt out when `params.toc: true` is enabled site-wide.
- `tocIgnoreHeadings` (string list): Per-page override for `params.tocIgnoreHeadings`.
- `hideDate` (boolean): Omit published and updated dates from the page metadata bar.
- `hideReadTime` (boolean): Omit the reading-time estimate from the page metadata bar.
- `type` / `layout` (strings): Set `type: book` with `layout: all`, `volumes`, or `chapters` to use the templates in [layouts/book/](https://github.com/cashpw/hugo-tufte/tree/main/layouts/book).

## Features

### Plain CSS, dark mode, and offline-hermetic assets

`layouts/partials/header_includes.html` concatenates plain CSS from `assets/css/` (including vendored `modern-normalize` v1.1.0, `tufte.css` v1.9.0, component styles, adaptive syntax styles, and `print.css`), minifies the bundle, and attaches a SHA-256 Subresource Integrity (`integrity`) hash alongside deferred `assets/js/tufte.js` (also minified and SHA-256 SRI-fingerprinted). ET-Book loads from self-hosted WOFF2 files in `static/css/et-book/` with explicit `400`/`700` weights and antialiased font smoothing for consistent rendering across macOS and Linux browsers.

Dark mode follows `prefers-color-scheme: dark` automatically and includes a minimal header toggle (`.theme-toggle`) persisted in `localStorage` with an inline `<head>` script to prevent flash of unstyled content. When `codeBlocksDark: false` and `markup.highlight.noClasses: false`, Chroma syntax tokens adapt between GitHub Light and Dracula Dark automatically. Print styles force a light theme and hide navigation, theme controls, and the TOC sidebar.

### Sticky table of contents and layout

Single pages with `toc: true` (or site-wide `params.toc: true`) and at least one heading outside `params.tocIgnoreHeadings` render a sticky left-sidebar table of contents with scroll-spy at viewports `>= 1200px`, collapsing to an inline `<details class="toc">` drawer below `1200px`. Titles, headings, inline links, inline code, and standard content tables stay constrained to the 55% prose column so center-column content never overlaps right-margin sidenotes, while `.fullwidth` figures, tables, containers, and code blocks center cleanly inside the content area.

### Math via KaTeX

Enable KaTeX per page with `math: true` in front matter (or globally with `params.math: true`). Wrap LaTeX expressions in backticks (for example `` `$E = mc^2$` `` or `` `$$...$$` ``) so Goldmark leaves underscores and backslashes intact; bundled `assets/latex-fix.js` unwraps the code tags before KaTeX auto-render runs. Custom macros include `\bigo`, `\littleo`, `\bigtheta`, `\bigomega`, `\eqref`, `\ref`, and `\label`. LaTeX inside page titles is not supported.

See [exampleSite/content/posts/kitchen-sink.md](https://github.com/cashpw/hugo-tufte/blob/main/exampleSite/content/posts/kitchen-sink.md) for working examples.

### Figures and bibliographies

- Raster images placed under `assets/` render through Hugo Pipes as `<picture>` elements with a WebP source, a resized fallback (max width 1800 px), explicit `width`/`height`, and `loading="lazy"`.
- Static images and SVGs under `static/` resolve cleanly with `relURL` on both root and subpath deployments.
- Raw CSL bibliography HTML (`.csl-bib-body` / `.csl-entry`, as produced by Org 10 / `citeproc-el`) receives hanging-indent typography, `overflow-wrap: anywhere` for long URLs, `:target` highlight feedback, and automatic footnote-style link-backs (`↩` for a single citation, `↩ 1 2` for repeated citations) via `assets/js/tufte.js`. Enable `markup.goldmark.renderer.unsafe: true` when embedding raw HTML.

## Shortcodes

Every shortcode in [layouts/shortcodes/](https://github.com/cashpw/hugo-tufte/tree/main/layouts/shortcodes) is documented below. See [exampleSite/content/posts/kitchen-sink.md](https://github.com/cashpw/hugo-tufte/blob/main/exampleSite/content/posts/kitchen-sink.md) and [exampleSite/content/posts/tufte-features.md](https://github.com/cashpw/hugo-tufte/blob/main/exampleSite/content/posts/tufte-features.md) for live usage.

| Shortcode | Purpose | Key parameters |
| :--- | :--- | :--- |
| `blockquote` | Styled blockquote with attribution footer | `author`, `cite`, `detail` |
| `button` | Inline action button or styled link | `href`, `style`, `color`, `icon`, `iconposition`, `title`, `target`, `type` |
| `cite` | Wraps inner text in `<cite>` | none |
| `cols` | Multi-column block split on `\|\|` | `lang` (or positional comma-separated BCP-47 list) |
| `div` | Opens or closes a `<div>` wrapper | `begin` / `end` (positional), or `class`, `id` |
| `epigraph` | Section-opening Tufte epigraph | `author`, `cite`, `detail` |
| `figure` | Normal, margin, or full-width figure | `src`, `type` (`normal`, `margin`, `full`), `class="fullwidth"`, `title`, `caption`, `attr`, `alt`, `label`, `link`, `ind` |
| `marginnote` | Unnumbered margin note with mobile toggle | `ind`, `lang` |
| `newthought` | Small-caps section lead-in (`<span class="newthought">`) | none |
| `section` | Opens or closes a `<section>` wrapper | `begin` / `end` (positional), or `class`, `id` |
| `sidenote` | Auto-numbered Tufte sidenote with mobile toggle | `lang` |
| `tag` | Emits an arbitrary opening or closing HTML tag | `name`, `class`, `id` (or positional tag string) |
| `youtube` | Privacy-enhanced `youtube-nocookie.com` embed | `id` (or positional ID), `title`, `4x3`, `start`, `end` |

## Development

Prerequisites: standard Hugo (`>= 0.158.0`, extended not required), Node.js (`>= 22`), Google Chrome or Chromium, and ImageMagick (`magick` or `convert`). This repository has zero npm dependencies, so no `npm install` step is needed.

```bash
# Preview exampleSite locally at http://localhost:1313/
npm run dev

# Strict production build of exampleSite (--gc --minify --panicOnWarning)
npm run build

# Run the full verification suite (build + HTML + DOM + visual diffs)
npm test
```

Individual test commands:

```bash
npm run test:html           # Static HTML and internal-link assertions
npm run test:dom            # Headless Chrome computed-style, overflow, and interaction checks
npm run test:visual         # Chrome CDP screenshot diffs against tests/goldens/
npm run test:visual:update  # Refresh Linux visual goldens in tests/goldens/
npm run test:screenshots    # Regenerate Hugo gallery images/screenshot.png and images/tn.png
```

### Visual regression testing

`npm run test:visual` captures desktop (`1280x900`) and mobile (`390x844`) full-page screenshots of `exampleSite/` routes (including `/posts/kitchen-sink/`) in headless Chrome over CDP and compares them with ImageMagick against committed goldens in `tests/goldens/`.

- `npm run test:html` and `npm run test:dom` are OS-independent and pass identically on macOS, Linux, and CI.
- Failed visual runs write baseline, actual, and diff PNGs plus an HTML review report to `tmp/visual-diffs/`.
- Committed goldens in `tests/goldens/` are anchored to GitHub Actions `ubuntu-latest` font rasterization. After intentional visual changes, run the **Update Visual Goldens** workflow (`.github/workflows/update-goldens.yml`) in GitHub Actions to commit canonical CI goldens, or run `npm run test:visual:update` locally for before/after diffs on your own machine.

## History

This repository is the fourth-generation fork of the Hugo Tufte theme lineage:

1. [shawnohare/hugo-tufte](https://github.com/shawnohare/hugo-tufte) (original theme)
2. [slashformotion/hugo-tufte](https://github.com/slashformotion/hugo-tufte) (second generation)
3. [loikein/hugo-tufte](https://github.com/loikein/hugo-tufte) (third generation)
4. [cashpw/hugo-tufte](https://github.com/cashpw/hugo-tufte) (this plain-CSS, Hugo `>= 0.158.0` standalone fork)
