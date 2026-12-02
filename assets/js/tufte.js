(() => {
  'use strict';

  const STORAGE_KEY = 'theme';
  const THEME_COLORS = { light: '#fffff8', dark: '#151515' };

  function initThemeToggle() {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const toggles = Array.from(document.querySelectorAll('.theme-toggle'));
    const mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function getStoredTheme() {
      try {
        const val = localStorage.getItem(STORAGE_KEY);
        return val === 'light' || val === 'dark' ? val : null;
      } catch {
        return null;
      }
    }

    function setStoredTheme(theme) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors in strict privacy browsers.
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
        setStoredTheme(next);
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
    const links = Array.from(document.querySelectorAll('.toc-desktop a[href^="#"]'));
    if (links.length === 0) return;

    const items = [];
    for (const link of links) {
      const raw = link.getAttribute('href').slice(1);
      if (!raw) continue;
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // Keep raw fragment id.
      }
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
    const anchors = Array.from(document.querySelectorAll('a[href^="#"]'));

    for (const anchor of anchors) {
      if (anchor.closest('.csl-bib-body')) continue;
      const raw = anchor.getAttribute('href').slice(1);
      if (!raw) continue;
      let targetId = raw;
      try {
        targetId = decodeURIComponent(raw);
      } catch {
        // Keep raw target id.
      }
      const target = document.getElementById(targetId);
      if (!target) continue;
      const entry = target.closest('.csl-entry');
      if (!entry || !entry.closest('.csl-bib-body')) continue;

      let group = citationsByEntry.get(entry);
      if (!group) {
        group = { targetId, refs: [] };
        citationsByEntry.set(entry, group);
      }

      const n = group.refs.length + 1;
      if (!anchor.id) {
        anchor.id = `cite-ref-${targetId}-${n}`;
      }
      anchor.classList.add('cite-ref');
      group.refs.push(anchor.id);
    }

    for (const [entry, group] of citationsByEntry) {
      if (entry.querySelector('.bib-backref')) continue;
      const host =
        entry.lastElementChild && entry.lastElementChild.tagName === 'P'
          ? entry.lastElementChild
          : entry;

      host.appendChild(document.createTextNode(' '));

      if (group.refs.length === 1) {
        const back = document.createElement('a');
        back.className = 'bib-backref';
        back.href = `#${group.refs[0]}`;
        back.setAttribute('aria-label', 'Jump back to citation');
        back.textContent = '\u21a9\ufe0e';
        host.appendChild(back);
      } else {
        const wrap = document.createElement('span');
        wrap.className = 'bib-backrefs';
        wrap.setAttribute('aria-label', 'Jump back to citations');
        wrap.appendChild(document.createTextNode('\u21a9\ufe0e'));

        group.refs.forEach((refId, idx) => {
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

  function init() {
    initThemeToggle();
    initTocScrollSpy();
    initBibBacklinks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
