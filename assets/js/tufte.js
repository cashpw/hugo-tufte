(() => {
  'use strict';

  const STORAGE_KEY = 'theme';
  const THEME_COLORS = { light: '#fffff8', dark: '#151515' };

  function getFragmentId(anchor) {
    const raw = anchor.getAttribute('href').slice(1);
    if (!raw) return '';
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  function initThemeToggle() {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const toggles = document.querySelectorAll('.theme-toggle');
    const mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function getStoredTheme() {
      try {
        const val = localStorage.getItem(STORAGE_KEY);
        return val === 'light' || val === 'dark' ? val : null;
      } catch {
        return null;
      }
    }

    function applyTheme(theme) {
      root.dataset.theme = theme;
      if (meta) {
        meta.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.light);
      }
      const isDark = theme === 'dark';
      const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
      for (const btn of toggles) {
        btn.setAttribute('aria-pressed', String(isDark));
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
      }
    }

    const initial = getStoredTheme() || (mql && mql.matches ? 'dark' : 'light');
    applyTheme(initial);

    for (const btn of toggles) {
      btn.addEventListener('click', () => {
        const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Ignore storage errors in strict privacy browsers.
        }
        applyTheme(next);
      });
    }

    if (mql && typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', (e) => {
        if (!getStoredTheme()) {
          applyTheme(e.matches ? 'dark' : 'light');
        }
      });
    }
  }

  function initTocScrollSpy() {
    const links = document.querySelectorAll('.toc-desktop a[href^="#"]');
    if (links.length === 0) return;

    const items = [];
    for (const link of links) {
      const id = getFragmentId(link);
      if (!id) continue;
      const heading = document.getElementById(id);
      if (heading) {
        items.push({ link, heading });
      }
    }
    if (items.length === 0) return;

    let activeLink = null;
    function setActive(link) {
      if (link === activeLink) return;
      if (activeLink) {
        activeLink.classList.remove('is-active');
        activeLink.removeAttribute('aria-current');
      }
      activeLink = link;
      if (activeLink) {
        activeLink.classList.add('is-active');
        activeLink.setAttribute('aria-current', 'true');
      }
    }

    function updateActive() {
      const docHeight = document.documentElement.scrollHeight;
      if (window.innerHeight + window.scrollY >= docHeight - 2 && window.scrollY > 0) {
        setActive(items[items.length - 1].link);
        return;
      }
      const threshold = Math.min(120, window.innerHeight * 0.25);
      let chosen = items[0].link;
      for (const item of items) {
        if (item.heading.getBoundingClientRect().top <= threshold) {
          chosen = item.link;
        } else {
          break;
        }
      }
      setActive(chosen);
    }

    let ticking = false;
    function scheduleUpdate() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateActive();
      });
    }

    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(scheduleUpdate, {
        rootMargin: '0px 0px -75% 0px',
        threshold: 0,
      });
      for (const item of items) {
        observer.observe(item.heading);
      }
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('hashchange', scheduleUpdate);
    updateActive();
  }

  function initBibBacklinks() {
    if (!document.querySelector('.csl-bib-body')) return;

    const citationsByEntry = new Map();
    const anchors = document.querySelectorAll('a[href^="#"]');

    for (const anchor of anchors) {
      if (anchor.closest('.csl-bib-body')) continue;
      const targetId = getFragmentId(anchor);
      if (!targetId) continue;
      const target = document.getElementById(targetId);
      if (!target) continue;
      const entry = target.closest('.csl-entry');
      if (!entry || !entry.closest('.csl-bib-body')) continue;

      let refs = citationsByEntry.get(entry);
      if (!refs) {
        refs = [];
        citationsByEntry.set(entry, refs);
      }

      const n = refs.length + 1;
      if (!anchor.id) {
        anchor.id = `cite-ref-${targetId}-${n}`;
      }
      anchor.classList.add('cite-ref');
      refs.push(anchor.id);
    }

    for (const [entry, refs] of citationsByEntry) {
      if (entry.querySelector('.bib-backref')) continue;
      const host =
        entry.lastElementChild && entry.lastElementChild.tagName === 'P'
          ? entry.lastElementChild
          : entry;

      host.appendChild(document.createTextNode(' '));

      if (refs.length === 1) {
        const back = document.createElement('a');
        back.className = 'bib-backref';
        back.href = `#${refs[0]}`;
        back.setAttribute('aria-label', 'Jump back to citation');
        back.textContent = '\u21a9\ufe0e';
        host.appendChild(back);
      } else {
        const wrap = document.createElement('span');
        wrap.className = 'bib-backrefs';
        wrap.setAttribute('aria-label', 'Jump back to citations');
        wrap.appendChild(document.createTextNode('\u21a9\ufe0e'));

        refs.forEach((refId, idx) => {
          wrap.appendChild(document.createTextNode(' '));
          const back = document.createElement('a');
          back.className = 'bib-backref';
          back.href = `#${refId}`;
          back.setAttribute('aria-label', `Jump back to citation ${idx + 1}`);
          back.textContent = String(idx + 1);
          wrap.appendChild(back);
        });
        host.appendChild(wrap);
      }
    }
  }

  function cleanInlineText(raw) {
    return raw
      .replace(/ *\n */g, '\n')
      .replace(/ {2,}/g, ' ')
      .trim();
  }

  function collectInlineText(node) {
    let out = '';
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        out += child.nodeValue.replace(/\s+/g, ' ');
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.classList.contains('prompt-copy')) continue;
        if (child.tagName === 'BR') {
          out += '\n';
        } else {
          out += collectInlineText(child);
        }
      }
    }
    return out;
  }

  function normalizeInlineText(node) {
    return cleanInlineText(collectInlineText(node));
  }

  function serializeListItem(li, indent) {
    const parts = [];
    let inline = '';

    function flushInline() {
      const text = cleanInlineText(inline);
      inline = '';
      if (text) parts.push(text);
    }

    for (const child of li.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        inline += child.nodeValue.replace(/\s+/g, ' ');
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName;
        if (tag === 'OL' || tag === 'UL') {
          flushInline();
          const nested = serializeList(child, `${indent}  `);
          if (nested) parts.push(nested);
        } else if (
          tag === 'P' ||
          tag === 'DIV' ||
          tag === 'BLOCKQUOTE' ||
          tag === 'PRE' ||
          tag === 'DL'
        ) {
          flushInline();
          const block = serializeBlockElement(child);
          if (block) parts.push(block);
        } else if (tag === 'BR') {
          inline += '\n';
        } else {
          inline += collectInlineText(child);
        }
      }
    }
    flushInline();
    return parts.join('\n');
  }

  function serializeList(listEl, indent = '') {
    const isOrdered = listEl.tagName === 'OL';
    const lines = [];
    let index = 1;
    for (const child of listEl.children) {
      if (child.tagName !== 'LI') continue;
      const text = serializeListItem(child, indent);
      if (!text) continue;
      const prefix = isOrdered ? `${index++}. ` : '- ';
      lines.push(`${indent}${prefix}${text}`);
    }
    return lines.join('\n');
  }

  function serializeBlockElement(el) {
    const tag = el.tagName;
    if (tag === 'P' || /^H[1-6]$/.test(tag)) {
      return normalizeInlineText(el);
    }
    if (tag === 'OL' || tag === 'UL') {
      return serializeList(el);
    }
    if (tag === 'PRE' || el.classList.contains('highlight')) {
      const codeTarget =
        el.querySelector('td.lntd:last-child pre') ||
        el.querySelector('pre') ||
        el;
      return (codeTarget.textContent || '').replace(/^\n+|\n+$/g, '');
    }
    if (tag === 'DL') {
      const lines = [];
      for (const item of el.children) {
        if (item.tagName === 'DT' || item.tagName === 'DD') {
          const text = normalizeInlineText(item);
          if (text) lines.push(item.tagName === 'DD' ? `  ${text}` : text);
        }
      }
      return lines.join('\n');
    }
    if (tag === 'BLOCKQUOTE') {
      const inner = serializePromptText(el);
      return inner
        ? inner
            .split('\n')
            .map((line) => (line ? `> ${line}` : '>'))
            .join('\n')
        : '';
    }
    return normalizeInlineText(el);
  }

  function serializePromptText(promptEl) {
    if (!promptEl) return '';
    const blocks = [];
    let hasContentElement = false;

    for (const child of promptEl.children) {
      if (child.classList.contains('prompt-copy')) continue;
      hasContentElement = true;
      const text = serializeBlockElement(child);
      if (text) blocks.push(text);
    }

    if (!hasContentElement) {
      const text = normalizeInlineText(promptEl);
      if (text) blocks.push(text);
    }

    return blocks.join('\n\n');
  }

  function fallbackCopyText(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    const active = document.activeElement;
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    let copied = false;
    try {
      copied = typeof document.execCommand === 'function' && document.execCommand('copy');
    } catch {
      copied = false;
    }
    textarea.remove();
    if (active && typeof active.focus === 'function') {
      try {
        active.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration failures.
      }
    }
    return copied;
  }

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall back to execCommand when clipboard API is unavailable or blocked.
      }
    }
    return fallbackCopyText(text);
  }

  function initPromptCopyButtons() {
    const prompts = document.querySelectorAll('.prompt');
    if (prompts.length === 0) return;

    for (const promptEl of prompts) {
      if (promptEl.querySelector('.prompt-copy')) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prompt-copy';
      btn.setAttribute('aria-label', 'Copy prompt');
      btn.setAttribute('title', 'Copy prompt');
      btn.textContent = 'Copy';

      let resetTimer = null;
      btn.addEventListener('click', async () => {
        const text = serializePromptText(promptEl);
        if (!text) return;
        const copied = await copyText(text);
        if (!copied) return;

        if (resetTimer) {
          clearTimeout(resetTimer);
        }
        btn.textContent = 'Copied';
        btn.dataset.copied = 'true';
        btn.setAttribute('aria-label', 'Copied');
        resetTimer = setTimeout(() => {
          resetTimer = null;
          btn.textContent = 'Copy';
          delete btn.dataset.copied;
          btn.setAttribute('aria-label', 'Copy prompt');
        }, 1800);
      });

      promptEl.prepend(btn);
    }
  }

  function init() {
    initThemeToggle();
    initTocScrollSpy();
    initBibBacklinks();
    initPromptCopyButtons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
