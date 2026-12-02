# Contributing to Hugo-Tufte

Thanks for helping improve `cashpw/hugo-tufte`.

## Reporting bugs and requesting features

Open an issue at [github.com/cashpw/hugo-tufte/issues](https://github.com/cashpw/hugo-tufte/issues).

For bug reports, include:

1. Your Hugo version (`hugo version`).
2. Your operating system and architecture.
3. Minimal reproduction steps or front matter.
4. Expected vs. actual output (rendered HTML or screenshot).

## Submitting pull requests

1. Keep the theme plain CSS and standard-Hugo compatible (`extended = false`, `min = "0.158.0"`). Do not reintroduce SCSS or npm package dependencies.
2. Add or update coverage in `exampleSite/content/posts/kitchen-sink.md` and `tests/` for new layout or styling behavior.
3. Run the full test suite locally before opening a PR (requires standard Hugo `>= 0.158.0`, Node.js `>= 22`, Chrome/Chromium, and ImageMagick; no `npm install` needed):

   ```bash
   npm test
   ```

4. If your change intentionally modifies rendered visuals, regenerate the Linux goldens in `tests/goldens/` with `npm run test:visual:update` and inspect the diff images in `tmp/visual-diffs/`.
