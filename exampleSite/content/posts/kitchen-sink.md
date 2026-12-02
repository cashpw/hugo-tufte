---
title: "Kitchen Sink Showcase"
subtitle: "Typography, sidenotes, figures, code, math, and citations"
author: "Cash Prokop-Weaver"
date: 2025-01-15T09:00:00Z
lastmod: 2026-06-01T12:00:00Z
tags: ["showcase", "typography"]
categories: ["tufte"]
toc: true
math: true
---

{{< epigraph author="Edward Tufte" cite="The Visual Display of Quantitative Information" detail="p. 51" >}}
Graphical excellence is that which gives to the viewer the greatest number of ideas in the shortest time with the least ink in the smallest space.
{{< /epigraph >}}

{{< newthought >}}Self-contained verification pages{{< /newthought >}}{{< sidenote >}}Numbered sidenotes sit beside their reference on desktop and collapse on mobile.{{< /sidenote >}} keep typography, layout, and accessibility regressions visible using local assets, pinned timestamps, and zero external image hosts (<a href="#citeproc_bib_item_1">Tufte 2001</a>).

## Typography and `inline` elements

### Inline styling, `sup` parity, and lists

Links such as [Hugo](https://gohugo.io/) inherit the surrounding ink color with Tufte-style descender-clearing underlines. Inline emphasis supports **bold**, *italic*, <mark>highlighted passages</mark>, <del>deleted revisions</del>, <kbd>Ctrl</kbd>+<kbd>K</kbd> shortcuts, and inline `code` spans.

Superscripts such as x<sup>2</sup> + y<sup>2</sup> = z<sup>2</sup> and recursive indices a<sup>n+1</sup> must not inflate line-box height unevenly across consecutive lines of running prose; Markdown footnotes[^1] and secondary references[^2] share the same `sup { line-height: 0; }` baseline parity rule from `tufte-css` v1.9.0.

- Unordered list item with an inline `code` span
- Second unordered item nested cleanly in the 55% column
  - Nested child item verifying indentation

1. First ordered item
2. Second ordered item

Term (`dl` / `dt`)
:   Definition item rendered inside a semantic description list (`dd`).

- [x] Completed task list item
- [ ] Pending task list item

### Sidenotes and margin notes

Numbered sidenotes continue sequentially down the page and preserve zero stray whitespace before punctuation{{< sidenote >}}Second sidenote verifying counter value `2` and zero stray whitespace before the trailing period.{{< /sidenote >}}. Another sidenote confirms inline Markdown links such as [Tufte CSS](https://github.com/edwardtufte/tufte-css){{< sidenote >}}Third sidenote verifying counter value `3` and `inline code` inside marginalia.{{< /sidenote >}}.

Unnumbered margin notes omit counters on desktop and display their toggle symbol on narrow viewports{{< marginnote >}}Default margin note using `params.marginNoteInd` (`⊕`).{{< /marginnote >}}. Individual notes can also override the mobile indicator explicitly{{< marginnote ind="⊕" >}}Explicit `ind="⊕"` margin note matching the theme default symbol.{{< /marginnote >}} or choose a distinct glyph{{< marginnote ind="§" >}}Custom `ind="§"` margin note demonstrating per-note indicator overrides.{{< /marginnote >}}.

### Wrapping long prose, inline URLs, and citations beside marginalia

Unbroken links such as [https://example.org/typography/tufte-layout/unbroken-path-for-center-column-wrapping-verification-0123456789abcdef](https://example.org/typography/tufte-layout/unbroken-path-for-center-column-wrapping-verification-0123456789abcdef) and long inline code spans such as `tufte_center_column_overflow_guard_must_wrap_cleanly_before_right_margin` stay strictly inside the 55% measure alongside sidenotes{{< sidenote >}}Fourth sidenote verifying that long URLs, inline code, and headings never collide with right-margin notes.{{< /sidenote >}}, preserving readable marginalia as described in the original principles (<a href="#citeproc_bib_item_1">Tufte 2001</a>; <a href="#citeproc_bib_item_2">Liepmann &amp; Tufte 2026</a>).

## Blockquotes and nested `quote` layouts

Consecutive epigraphs verifying vertical rhythm between stacked epigraph blocks:

{{< epigraph author="Robert Bringhurst" cite="The Elements of Typographic Style" detail="ch. 2" >}}
Typography exists to honor content.
{{< /epigraph >}}

{{< epigraph author="Edward Tufte" cite="Envisioning Information" detail="p. 53" >}}
Clutter and confusion are failures of design, not attributes of information.
{{< /epigraph >}}

Standard Markdown multi-paragraph blockquote:

> Clarity and simplicity are completely opposite to simple-mindedness.
>
> Clear thinking becomes clear writing; one cannot exist without the other.

Shortcode blockquote with structured attribution footer:

{{< blockquote author="William Strunk Jr." cite="The Elements of Style" detail="ch. II" >}}
Vigorous writing is concise. A sentence should contain no unnecessary words, a paragraph no unnecessary sentences, for the same reason that a drawing should have no unnecessary lines and a machine no unnecessary parts.
{{< /blockquote >}}

Nested blockquote (`> >`, matching Org-mode `#+begin_quote2` output):

> Outer quoted passage introducing an embedded source:
>
> > Inner nested quotation confirming full-width alignment inside the 55% outer blockquote measure rather than shrinking to 55% of 55%.
>
> Returning cleanly to the outer quotation level.

Figure nested inside a blockquote (verifying `blockquote figure { max-width: 100%; }`):

> Quoted commentary paired directly with a figure:
>
> {{< figure src="/img/diagram-standard.svg" title="Quoted Range-Frame Chart" caption="Figure inside a blockquote verifying it fills the blockquote measure instead of shrinking to 55%." >}}

## Figures

Standard-width figure in the main column with margin caption:

{{< figure
  src="/img/diagram-standard.svg"
  title="Data-Ink Series"
  label="fig-standard"
  caption="Observed series plotted against a baseline trend with range-frame axes."
  attr="Local deterministic SVG fixture"
>}}

Margin figure paired with body prose: {{< figure
  src="/img/diagram-margin.svg"
  type="margin"
  label="fig-margin"
  title="Margin Sparklines"
  caption="Small multiples rendered directly in the right margin."
>}} Margin figures anchor to their paragraph on desktop and collapse behind the margin toggle on narrow screens, keeping small multiples tightly coupled to the sentences that discuss them.

Full-width figure using `type="full"`:

{{< figure
  src="/img/panorama-fullwidth.svg"
  type="full"
  label="fig-full-type"
  title="Panoramic Series (type=full)"
  caption="Twelve-period divergence chart spanning the full 90% Tufte measure via type='full'."
  attr="Local deterministic SVG fixture"
>}}

Full-width figure using `class="fullwidth"` (verifying `class`-to-full mapping in `figure.html`):

{{< figure
  src="/img/panorama-fullwidth.svg"
  class="fullwidth"
  label="fig-full-class"
  title="Panoramic Series (class=fullwidth)"
  caption="Identical panoramic fixture rendered via class='fullwidth' for Hugo and ox-hugo compatibility."
  attr="Local deterministic SVG fixture"
>}}

## Code blocks

Standard fenced code block containing a single unwrapped line exceeding 140 characters to verify internal horizontal scrolling without page overflow:

```text
const UNWRAPPED_LINE_FOR_OVERFLOW_VERIFICATION = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_horizontal_scroll_must_stay_inside_highlight_container_without_widening_body_at_390px";
```

Highlighted code block with table line numbers (`{linenos=table, hl_lines=["2-3"]}`):

```go {linenos=table, hl_lines=["2-3"]}
package main

func dataInkRatio(dataInk, totalInk float64) float64 {
	return dataInk / totalInk
}
```

Code block nested inside a bullet list item:

- Verify `ul > li > div.highlight` inherits readable spacing and scrolls horizontally on mobile:

  ```bash
  hugo -s exampleSite --themesDir ../.. --theme hugo-tufte --gc --minify --panicOnWarning --destination ../tmp/public
  ```

## Wide tables

| Metric | Desktop (`1280px`) | Mobile (`390px`) | Formula | Target Status |
| :--- | :---: | :---: | :---: | ---: |
| Main prose width | 55% | 100% | `$w_{\text{col}} = 0.55\,W$` | Verified |
| Full-width figure | 90% | 100% | `$w_{\text{full}} = 0.90\,W$` | Verified |
| Font payload (WOFF2) | 146 KB | 146 KB | `$-89.3\%$` vs. legacy | Verified |
| Superscript line-height | `0px` | `0px` | `$\Delta h = 0$` | Verified |

## Mathematical typesetting

Inline math renders seamlessly alongside ET-Book prose: `$E = mc^2$`, while custom theme macros such as `$\bigo{n \log n}$` and `$\bigtheta{n}$` expand automatically via `layouts/partials/math.html`.

Display equation:

`$$\sum_{k=1}^\infty \frac{1}{k^2} = \frac{\pi^2}{6}$$`

Multi-line `align` environment:

`\begin{align}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
\nabla \times \mathbf{B} - \mu_0 \varepsilon_0 \frac{\partial \mathbf{E}}{\partial t} &= \mu_0 \mathbf{J}
\end{align}`

## Multi-column layout

{{< cols "en,en" >}}
Left column inside the `cols` shortcode demonstrating side-by-side prose on desktop viewports.
||
Right column stacking neatly beneath the left column on mobile viewports.
{{< /cols >}}

## Bibliography

<div class="csl-bib-body">
  <div class="csl-entry"><a id="citeproc_bib_item_1"></a>Tufte, Edward R. 2001. <i>The Visual Display of Quantitative Information</i>. 2nd ed. Cheshire, CT: Graphics Press.</div>
  <div class="csl-entry"><a id="citeproc_bib_item_2"></a>Liepmann, Dave, and Edward R. Tufte. 2026. “Tufte CSS v1.9.0.” Reference archive: <a href="https://example.org/publications/2026/typography-and-information-design/very-long-unbroken-identifier-path-for-overflow-wrap-verification-0123456789abcdef">https://example.org/publications/2026/typography-and-information-design/very-long-unbroken-identifier-path-for-overflow-wrap-verification-0123456789abcdef</a>.</div>
</div>

[^1]: First Markdown footnote verifying `.footnotes` styling and backref alignment.
[^2]: Second Markdown footnote confirming sequential numbering at the bottom of the article.
