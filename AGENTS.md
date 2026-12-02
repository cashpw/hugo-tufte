# `hugo-tufte` Agent Guidelines

Plain-CSS Tufte theme for standard Hugo (`>= 0.158.0`, no Hugo Extended or Sass required), maintained as a standalone public fork at `github.com/cashpw/hugo-tufte`.

## Repository layout

- `assets/css/`: Plain CSS bundled via `resources.Concat | resources.Minify | resources.Fingerprint "sha256"` in `layouts/partials/header_includes.html` (light/dark tokens, `modern-normalize.css`, `tufte.css`, `general.css`, `print.css`, `components/`, `pages/`, adaptive `syntax/`).
- `assets/js/tufte.js`: Deferred, SHA-256 SRI script for dark-mode toggle/persistence, sticky TOC scroll-spy, and CSL bibliography backlinks.
- `layouts/`: Templates (`_default/`, `book/`, `partials/` incl. `has-toc.html` with `params.tocIgnoreHeadings`, `shortcodes/`, `index.html`, `404.html`, `robots.txt`).
- `static/css/et-book/`: Self-hosted ET-Book WOFF2 fonts (4 active faces; relative CSS URLs for root and subpath deploys).
- `exampleSite/`: Self-contained showcase and fixture site (local SVGs in `exampleSite/static/img/`; `kitchen-sink.md` and `no-math.md`, zero external hotlinks).
- `tests/`: Zero-dependency Node (`>= 22`) HTML, Chrome CDP DOM, and 14-shot ImageMagick visual regression suite (`tests/goldens/`).

## Invariants and hygiene

- **Plain CSS only**: Keep `config.toml` at `extended = false` (`min = "0.158.0"`). Never reintroduce SCSS or LibSass.
- **Zero npm dependencies**: Never add npm dependencies or commit `node_modules/` or `package-lock.json`.
- **Public repo & Git identity**: Keep repo-local Git identity as `Cash Prokop-Weaver <cashbweaver@gmail.com>` with zero proprietary, employer, or internal strings.
- **Upstream pin**: Keep line 1 of `assets/css/tufte.css` as `/* Based on edwardtufte/tufte-css vX.Y.Z */` (parsed by `.github/workflows/check-tufte-css.yml`).

## Verification commands

Run before committing any layout, shortcode, JS, or CSS change:

```bash
npm run build        # Strict exampleSite build (--panicOnWarning)
npm run test:html    # Static HTML and internal-link checks
npm run test:dom     # Chrome CDP style, overflow, TOC, dark mode, and backlink checks
npm run test:visual  # Chrome CDP screenshot diffs against tests/goldens/
npm test             # Full suite (build + html + dom + visual)
```

For local preview or intentional visual updates:

```bash
npm run dev                 # Local Hugo server for exampleSite
npm run test:visual:update  # Refresh local goldens in tests/goldens/
npm run test:screenshots    # Regenerate images/screenshot.png and images/tn.png
```

Committed `tests/goldens/` match GitHub Actions `ubuntu-latest`; run `.github/workflows/update-goldens.yml` (`workflow_dispatch`) to refresh canonical CI goldens from non-Ubuntu hosts.

## Downstream submodule push order (`cashpw.com`)

Push `hugo-tufte` `main` to origin before committing and pushing the updated submodule pointer in `cashpw.com`.
