# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Dark mode via semantic CSS custom properties, system `prefers-color-scheme: dark` support, zero-FOUC `<head>` initialization, a minimal header toggle (`.theme-toggle`) persisted to `localStorage`, adaptive GitHub Light / Dracula Dark Chroma syntax tokens, and forced-light `@media print` overrides.
- Sticky left-sidebar Table of Contents at viewports `>= 1200px` with scroll-spy (`IntersectionObserver` + scroll fallback) that collapses to `<details class="toc">` below `1200px`.
- Configurable `params.tocIgnoreHeadings` (site and page level, default `[]`) in `layouts/partials/has-toc.html` to omit headings such as `Bibliography` or `Backlinks` when deciding whether to render a TOC.
- Deferred, minified, SHA-256 SRI-fingerprinted `assets/js/tufte.js` adding automatic footnote-style link-backs (`↩` / `↩ 1 2`) and `:target` highlighting for CSL bibliographies (`.csl-bib-body` / `.csl-entry`).
- Dark-mode visual regression goldens (`home-dark__desktop`, `kitchen-sink-dark__desktop`, `kitchen-sink-dark__mobile`) and DOM assertions for sticky TOC, full-width centering, center-column non-overlap, font weights/smoothing, dark mode persistence, and bibliography backlinks.

### Changed
- Centered `.fullwidth` elements (`figure.fullwidth` with centered captions on desktop, `div.fullwidth`, `table.fullwidth`, `pre.fullwidth`) cleanly within the content column.
- Constrained post titles, subtitles, headings, and non-fullwidth content tables to the 55% desktop prose column with `overflow-wrap` guards on prose, links, and inline code so center-column content never overlaps right-margin sidenotes.

### Fixed
- Fixed macOS Chrome ET-Book font rendering by setting explicit `font-weight: 400` on `body`, `font-weight: 700` on `b, strong`, antialiased font smoothing, and removing global `:root * { text-align: left; text-rendering: optimizeLegibility; }`.
- Removed stray viewport-edge `>` prefix from `.highlight > .chroma .hl::before` on highlighted code lines.

## [1.0.0] - 2026-12-02

Standalone fourth-generation fork at [cashpw/hugo-tufte](https://github.com/cashpw/hugo-tufte) targeting standard Hugo `>= 0.158.0`.

### Added
- Plain-CSS asset pipeline in `assets/css/` bundled via `resources.Concat`, `resources.Minify`, and SHA-256 Subresource Integrity (`integrity`) hashing.
- Vendored `modern-normalize` v1.1.0 inside the bundled CSS, eliminating external CDN CSS and Google Fonts requests by default.
- Hugo Pipes `<picture>` image pipeline in `figure` shortcodes (WebP + resized fallback, explicit `width`/`height`, lazy loading, smart `alt` fallback) plus subpath-safe `relURL` resolution for static and SVG figures.
- CSL bibliography hanging-indent styles (`.csl-bib-body`, `.csl-entry`) for Org 10 / `citeproc-el` output.
- Clean `rss.xml` template, RSS autodiscovery, OpenGraph/Twitter meta tags, cleaned meta descriptions, favicon/manifest wiring, and `print.css`.
- Self-contained `exampleSite/content/posts/kitchen-sink.md`, `no-math.md`, and deterministic local SVG fixtures under `exampleSite/static/img/`.
- Standalone fork packaging (`go.mod` module `github.com/cashpw/hugo-tufte`, updated `theme.toml`, `LICENSE.md`, `README.md`, `AGENTS.md`, `CONTRIBUTING.md`) and GitHub Actions workflows for CI, GitHub Pages demo deployment, and monthly `edwardtufte/tufte-css` release tracking.

### Changed
- Converted the 4 active ET-Book font faces to WOFF2 and removed legacy EOT/SVG/TTF/WOFF files plus the unused semi-bold face (-89.3% font payload).
- Synced `assets/css/tufte.css` to `edwardtufte/tufte-css` v1.9.0 (`sup { line-height: 0; }`, `img { height: auto; }`, `figure.fullwidth img { width: 100%; }`).
- Switched math loading to explicit `math: true` opt-in with KaTeX `0.16.27` default (and `math: false` per-page override).
- Improved accessibility and semantics: `<main>` landmark, skip link, keyboard-focusable sidenote toggles and `#` heading anchors, `:focus-visible` TOC styling, `sr-only` Published/Updated labels, semantic `h1` on Home and 404, empty-footer omission, AAA footer contrast, and removal of unused PureCSS classes.
- Gated Chroma syntax CSS behind `codeBlocksDark` or `markup.highlight.noClasses = false`.

### Fixed
- Fixed nested blockquotes, figures inside blockquotes, `class="fullwidth"` figures, wide code block horizontal scrolling, mobile content table scrolling, wrapped post table date alignment, same-day `lastmod` deduplication, trimmed sidenote/marginnote whitespace, and malformed HTML tags across header, footer, TOC, and taxonomy templates.
- Fixed subpath link resolution for the site title (`brand.html`), tag links (`content.header.html`), and static/SVG figure images (`figure-img.html`).

### Removed
- Removed deprecated SCSS/LibSass assets (`assets/scss/`), Hugo Extended requirement, unused `Makefile`, `netlify.toml`, stale `code_of_conduct.md`, and unreferenced `hugo-tufte-override.css`.

## [0.2.0] - 2021-11-03
### Fixed
- Fixed Two deprecation warnings for `_normalize-mixin.scss`

### Changed
- Replaced `normalize.scss` with a cdn link to `normalize.css`

## [0.1.2] - 2021-08-21
### Changed
- There is no css files anymore, all the css is generated from scss, except for the hugo-tufte-override.css of course (70c7b91) [#15](https://github.com/slashformotion/hugo-tufte/issues/15)

### Fixed
- An icon wasn't showing in the navbar menu (c8bc5f6) [#26](https://github.com/slashformotion/hugo-tufte/issues/26)

### Deprecated
- Some parts of Feather.js support remained in the code, they are now removed. (472bb3d) [#32](https://github.com/slashformotion/hugo-tufte/issues/32)

## [0.1.1] - 2021-08-15
### Added
- Markdown styling support in the following shortcodes
    - `marginnote` (4e38a13) [#18](https://github.com/slashformotion/hugo-tufte/issues/18)
    - `blockquote` (628637b) [#20](https://github.com/slashformotion/hugo-tufte/issues/20)
    - `epigraph` (628637b) [#20](https://github.com/slashformotion/hugo-tufte/issues/20)
    - `newthought` (628637b) [#20](https://github.com/slashformotion/hugo-tufte/issues/20)
    - `sidenote` (628637b) [#20](https://github.com/slashformotion/hugo-tufte/issues/20)

### Note
- The link to the repo in the footer is now pointing at https://github.com/slashformotion/hugo-tufte (ccb1ac0) [#22](https://github.com/slashformotion/hugo-tufte/issues/22)

## [0.1.0] - 2021-08-14
### Added
- All of the [Tufte-css](https://github.com/edwardtufte/tufte-css) feature via [shortcodes](https://github.com/slashformotion/hugo-tufte#shortcodes).
- Support out of the box for social media links (github, gitlab, twitter, patreon, youtube, medium, reddit, stackoverflow, instagram, mastodon, orcid, google_scholar).
- Support for custom navbar and footer links.
- Support for mathematical typesetting (LaTeX) via [katex](https://katex.org/) or [MathJax](https://www.mathjax.org).

[Unreleased]: https://github.com/cashpw/hugo-tufte/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/cashpw/hugo-tufte/releases/tag/v1.0.0
[0.2.0]: https://github.com/slashformotion/hugo-tufte/releases/tag/v0.2.0
[0.1.2]: https://github.com/slashformotion/hugo-tufte/releases/tag/v0.1.2
[0.1.1]: https://github.com/slashformotion/hugo-tufte/releases/tag/v0.1.1
[0.1.0]: https://github.com/slashformotion/hugo-tufte/releases/tag/v0.1.0
