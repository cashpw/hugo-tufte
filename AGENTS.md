# `hugo-tufte` Agent Guidelines

Plain-CSS Tufte theme for standard Hugo (`>= 0.158.0`, no Hugo Extended or Sass required), maintained as a standalone public fork at `github.com/cashpw/hugo-tufte`.

## Repository layout

- `assets/css/`: Plain CSS bundled via `resources.Concat | resources.Minify | resources.Fingerprint "sha256"` in `layouts/partials/header_includes.html` (`modern-normalize.css`, `tufte.css`, `general.css`, `print.css`, `components/`, `pages/`, `syntax/`).
- `layouts/`: Hugo templates (`_default/`, `book/`, `partials/`, `shortcodes/`, `index.html`, `404.html`, `robots.txt`).
- `static/css/et-book/`: Self-hosted ET-Book WOFF2 fonts (4 active faces; referenced via relative CSS URLs so root and subpath deploys both resolve).
- `exampleSite/`: Self-contained showcase and test fixture site (local SVG fixtures in `exampleSite/static/img/`; `kitchen-sink.md` and `no-math.md` cover theme features without external hotlinks).
- `tests/`: Zero-dependency Node (`>= 22`) HTML, Chrome CDP DOM, and ImageMagick visual regression suite with Linux goldens in `tests/goldens/`.

## Invariants and hygiene

- **Plain CSS only**: Keep `config.toml` at `extended = false` (`min = "0.158.0"`). Never reintroduce SCSS or LibSass pipelines.
- **Zero npm dependencies**: Never add runtime/dev npm dependencies or commit `node_modules/` or `package-lock.json`.
- **Public repo & Git identity**: Keep repo-local Git identity set to `Cash Prokop-Weaver <cashbweaver@gmail.com>` and commit zero proprietary, employer, or internal registry strings.
- **Upstream pin**: Keep line 1 of `assets/css/tufte.css` formatted as `/* Based on edwardtufte/tufte-css vX.Y.Z */` (parsed by `.github/workflows/check-tufte-css.yml`).

## Verification commands

Run before committing any layout, shortcode, or CSS change:

```bash
npm run build        # Strict exampleSite build (standard Hugo, --panicOnWarning)
npm run test:html    # Static HTML and internal-link checks
npm run test:dom     # Headless Chrome computed-style, overflow, and toggle checks
npm run test:visual  # Chrome CDP screenshot diffs against tests/goldens/
npm test             # Full suite (build + html + dom + visual)
```

For local preview or intentional visual updates:

```bash
npm run dev                 # Local Hugo server for exampleSite
npm run test:visual:update  # Refresh local goldens in tests/goldens/ for local diffs
npm run test:screenshots    # Regenerate images/screenshot.png and images/tn.png
```

Committed `tests/goldens/` match GitHub Actions `ubuntu-latest` rasterization; run `.github/workflows/update-goldens.yml` (`workflow_dispatch`) to refresh canonical CI goldens from non-Ubuntu hosts (macOS/Debian).

## Downstream submodule push order (`cashpw.com`)

When `cashpw.com` consumes `hugo-tufte` as a git submodule, push `hugo-tufte` `main` to origin before committing and pushing the updated submodule pointer in `cashpw.com`.
