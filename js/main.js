/**
 * Main interactive behaviors for Abdillah Pangcatan Moti's portfolio.
 * Covers navigation drawer, section scroll-spy, case-study tabs,
 * stack project filtering, clipboard copy actions, and reduced-motion reveals.
 */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initScrollSpy();
  initCaseStudyTabs();
  initStackFilter();
  initCopyButtons();
  initScrollReveals();
});

function initMobileNav() {
  const toggle = document.querySelector('.menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (!toggle || !drawer) return;

  const setOpen = (isOpen) => {
    toggle.setAttribute('aria-expanded', String(isOpen));
    drawer.hidden = !isOpen;
    drawer.classList.toggle('is-open', isOpen);
  };

  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    setOpen(!expanded);
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
}

function initScrollSpy() {
  const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  if (!navLinks.length || !('IntersectionObserver' in window)) return;

  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  const setActive = (id) => {
    navLinks.forEach((link) => {
      const matches = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', matches);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible.length) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
  );

  sections.forEach((section) => observer.observe(section));
}

function initCaseStudyTabs() {
  const studies = document.querySelectorAll('[data-case-study]');
  studies.forEach((study) => {
    const tabs = Array.from(study.querySelectorAll('[role="tab"]'));
    const panels = Array.from(study.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;

    const activateTab = (targetTab, focusTab = false) => {
      const targetPanelId = targetTab.getAttribute('aria-controls');

      tabs.forEach((tab) => {
        const selected = tab === targetTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });

      panels.forEach((panel) => {
        const isTarget = panel.id === targetPanelId;
        panel.hidden = !isTarget;
        panel.classList.remove('is-entering');
        if (isTarget) {
          void panel.offsetWidth;
          panel.classList.add('is-entering');
        }
      });

      if (focusTab) {
        targetTab.focus();
      }
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(tab));

      tab.addEventListener('keydown', (event) => {
        let nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = tabs.length - 1;

        if (nextIndex !== null) {
          event.preventDefault();
          activateTab(tabs[nextIndex], true);
        }
      });
    });
  });
}

function initStackFilter() {
  const buttons = Array.from(document.querySelectorAll('[data-stack-filter]'));
  const chips = Array.from(document.querySelectorAll('.tech-chip[data-projects]'));
  const note = document.getElementById('stack-filter-note');
  if (!buttons.length || !chips.length) return;

  const labels = {
    all: 'all',
    provms: 'ProVMS',
    phishcatch: 'PhishCatch',
    workflow: 'core & workflow'
  };

  const applyFilter = (filterKey) => {
    let matchedCount = 0;

    buttons.forEach((btn) => {
      const active = btn.dataset.stackFilter === filterKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    chips.forEach((chip) => {
      const projects = (chip.dataset.projects || '').split(/\s+/);
      const isMatch = filterKey === 'all' || projects.includes(filterKey);
      chip.classList.toggle('is-dimmed', !isMatch);
      chip.classList.toggle('is-matched', filterKey !== 'all' && isMatch);
      if (isMatch) matchedCount++;
    });

    if (note) {
      note.textContent =
        filterKey === 'all'
          ? `Showing all ${chips.length} core technologies`
          : `Highlighting ${matchedCount} technologies used in ${labels[filterKey] || filterKey}`;
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.stackFilter));
  });
}

function initCopyButtons() {
  const buttons = document.querySelectorAll('[data-copy]');
  const toast = document.getElementById('toast-status');
  let toastTimer = null;

  const showToast = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2400);
  };

  const copyText = async (value) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const helper = document.createElement('textarea');
    helper.value = value;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  };

  buttons.forEach((button) => {
    button.addEventListener('click', async () => {
      const value = button.dataset.copy;
      if (!value) return;
      try {
        await copyText(value);
        showToast(`Copied to clipboard: ${value}`);
      } catch {
        showToast(`Copy unavailable — value: ${value}`);
      }
    });
  });
}

function initScrollReveals() {
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!targets.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
}
