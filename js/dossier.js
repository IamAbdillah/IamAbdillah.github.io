/**
 * Section-aware A4 Pagination, Print Reflow, and Editable Persistence
 * for the CAED 500c Career Portfolio Dossier.
 */
'use strict';

const STORAGE_KEY = 'caed500c_dossier_pages_v3';
const LEGACY_KEYS = ['caed500c_dossier_content_v1', 'caed500c_dossier_pages_v2'];

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('dossier-document');
  if (!container) return;

  clearLegacyStorage();
  restoreSavedPages(container);
  lockPageFooters(container);

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  paginateDossier(container);
  initTocNavigation(container);
  initToolbar(container);
  initAutosave(container);
});

function clearLegacyStorage() {
  try {
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}

function lockPageFooters(container) {
  container.querySelectorAll('.page-footer').forEach((footer) => {
    footer.setAttribute('contenteditable', 'false');
  });
}

function initTocNavigation(container) {
  container.addEventListener('click', (event) => {
    const link = event.target.closest('a.toc-link[href^="#"]');
    if (!link) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;

    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function isHeadingElement(el) {
  if (!el) return false;
  if (/^H[1-6]$/.test(el.tagName)) return true;
  return el.classList.contains('sub-heading') || el.classList.contains('section-title');
}

function isSplittableList(el) {
  return (el.tagName === 'UL' || el.tagName === 'OL') && el.children.length > 1;
}

function isSplittableTable(el) {
  if (el.tagName !== 'TABLE') return false;
  const tbody = el.tBodies[0];
  return Boolean(tbody && tbody.rows.length > 1);
}

function isSplittableGrid(el) {
  return (el.classList.contains('goals-grid') || el.classList.contains('samples-grid')) && el.children.length > 1;
}

function overflows(contentEl) {
  return contentEl.scrollHeight - contentEl.clientHeight > 2;
}

function createContinuationPage(templatePage) {
  const clone = templatePage.cloneNode(false);
  clone.removeAttribute('data-section-page');
  clone.setAttribute('data-overflow-page', 'true');

  const content = templatePage.querySelector(':scope > .page-content').cloneNode(false);
  clone.appendChild(content);

  const footer = templatePage.querySelector(':scope > .page-footer');
  if (footer) {
    const clonedFooter = footer.cloneNode(true);
    clonedFooter.setAttribute('contenteditable', 'false');
    clone.appendChild(clonedFooter);
  }

  templatePage.parentNode.insertBefore(clone, templatePage.nextSibling);
  return clone;
}

/**
 * Merges any dynamically created overflow pages back into their preceding
 * intentional section page before re-checking overflow.
 */
function mergeOverflowPagesIntoSectionPages(container) {
  const pages = Array.from(container.querySelectorAll(':scope > .page'));
  let activeSectionContent = null;

  pages.forEach((page) => {
    if (page.hasAttribute('data-overflow-page') && activeSectionContent) {
      const overflowContent = page.querySelector(':scope > .page-content');
      if (overflowContent) {
        while (overflowContent.firstElementChild) {
          activeSectionContent.appendChild(overflowContent.firstElementChild);
        }
      }
      page.remove();
      return;
    }
    activeSectionContent = page.querySelector(':scope > .page-content');
  });
}

function splitTableIntoNext(contentEl, tableEl, nextContentEl) {
  const tbody = tableEl.tBodies[0];
  if (!tbody || tbody.rows.length <= 1) return false;

  const nextTable = tableEl.cloneNode(false);
  if (tableEl.tHead) {
    nextTable.appendChild(tableEl.tHead.cloneNode(true));
  }
  const nextBody = tbody.cloneNode(false);
  nextTable.appendChild(nextBody);

  let moved = 0;
  while (overflows(contentEl) && tbody.rows.length > 1) {
    const lastRow = tbody.rows[tbody.rows.length - 1];
    nextBody.insertBefore(lastRow, nextBody.firstChild);
    moved++;
  }

  if (moved > 0) {
    nextContentEl.insertBefore(nextTable, nextContentEl.firstChild);
    return true;
  }
  return false;
}

function splitListIntoNext(contentEl, listEl, nextContentEl) {
  if (listEl.children.length <= 1) return false;

  const nextList = listEl.cloneNode(false);
  let moved = 0;

  while (overflows(contentEl) && listEl.children.length > 1) {
    nextList.insertBefore(listEl.lastElementChild, nextList.firstChild);
    moved++;
  }

  if (moved > 0) {
    if (listEl.tagName === 'OL') {
      const start = parseInt(listEl.getAttribute('start') || '1', 10);
      nextList.setAttribute('start', String(start + listEl.children.length));
    }
    nextContentEl.insertBefore(nextList, nextContentEl.firstChild);
    return true;
  }
  return false;
}

function splitGridIntoNext(contentEl, gridEl, nextContentEl) {
  if (gridEl.children.length <= 1) return false;

  const nextGrid = gridEl.cloneNode(false);
  let moved = 0;

  while (overflows(contentEl) && gridEl.children.length > 1) {
    nextGrid.insertBefore(gridEl.lastElementChild, nextGrid.firstChild);
    moved++;
  }

  if (moved > 0) {
    nextContentEl.insertBefore(nextGrid, nextContentEl.firstChild);
    return true;
  }
  return false;
}

function paginateDossier(container) {
  mergeOverflowPagesIntoSectionPages(container);

  const firstPage = container.querySelector(':scope > .page');
  if (!firstPage) return;

  // Skip splitting on narrow mobile screens where pages expand vertically
  const pageStyle = window.getComputedStyle(firstPage);
  if (pageStyle.overflow !== 'hidden') {
    updateFooters(container);
    return;
  }

  let pageIndex = 0;
  const maxPages = 30;

  while (pageIndex < maxPages) {
    const pages = Array.from(container.querySelectorAll(':scope > .page'));
    const currentPage = pages[pageIndex];
    if (!currentPage) break;

    const content = currentPage.querySelector(':scope > .page-content');
    if (!content || !overflows(content) || content.children.length === 0) {
      pageIndex++;
      continue;
    }

    const nextPage = createContinuationPage(currentPage);
    const nextContent = nextPage.querySelector(':scope > .page-content');
    let movedAnything = false;

    for (let guard = 0; guard < 400 && overflows(content) && content.children.length > 0; guard++) {
      const last = content.lastElementChild;
      if (!last) break;

      if (isSplittableTable(last) && splitTableIntoNext(content, last, nextContent)) {
        movedAnything = true;
        break;
      }

      if (isSplittableList(last) && splitListIntoNext(content, last, nextContent)) {
        movedAnything = true;
        break;
      }

      if (isSplittableGrid(last) && splitGridIntoNext(content, last, nextContent)) {
        movedAnything = true;
        break;
      }

      if (content.children.length === 1) {
        break;
      }

      nextContent.insertBefore(last, nextContent.firstChild);
      movedAnything = true;

      while (content.children.length > 1 && isHeadingElement(content.lastElementChild)) {
        nextContent.insertBefore(content.lastElementChild, nextContent.firstChild);
      }
    }

    if (!movedAnything || nextContent.children.length === 0) {
      nextPage.remove();
    }

    pageIndex++;
  }

  updateFooters(container);
}

function updateFooters(container) {
  const pages = Array.from(container.querySelectorAll(':scope > .page'));
  const total = pages.length;

  pages.forEach((page, index) => {
    const counter = page.querySelector('.page-footer [data-page-counter]');
    if (counter) {
      counter.textContent = `Page ${index + 1} of ${total}`;
    }
  });
}

function serializeSectionPages(container) {
  const temp = container.cloneNode(true);
  mergeOverflowPagesIntoSectionPages(temp);
  return Array.from(temp.querySelectorAll(':scope > .page')).map((page) => {
    const content = page.querySelector(':scope > .page-content');
    return content ? content.innerHTML : '';
  });
}

function restoreSavedPages(container) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const savedPages = JSON.parse(raw);
    if (!Array.isArray(savedPages)) return;

    const sectionPages = Array.from(container.querySelectorAll(':scope > .page[data-section-page]'));
    if (savedPages.length !== sectionPages.length) return;

    sectionPages.forEach((page, idx) => {
      const content = page.querySelector(':scope > .page-content');
      if (content && typeof savedPages[idx] === 'string') {
        content.innerHTML = savedPages[idx];
      }
    });
  } catch {
    // Ignore invalid saved state
  }
}

function initAutosave(container) {
  let timer = null;
  container.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const snapshot = serializeSectionPages(container);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore storage quota errors
      }
    }, 450);
  });
}

function initToolbar(container) {
  const printBtn = document.getElementById('btn-print-dossier');
  const reflowBtn = document.getElementById('btn-reflow-dossier');
  const resetBtn = document.getElementById('btn-reset-dossier');

  if (reflowBtn) {
    reflowBtn.addEventListener('click', () => {
      paginateDossier(container);
    });
  }

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      paginateDossier(container);
      window.print();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      window.location.reload();
    });
  }

  window.addEventListener('beforeprint', () => {
    paginateDossier(container);
  });
}
