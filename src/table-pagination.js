/** Paginación de tablas. En automático calcula cuántas filas caben en la ventana. */

export class TablePaginator {
  constructor({
    containerId = 'tablePagination',
    onPageChange = () => {},
    storageKey = null,
    estimatedRowHeight = 44,
    chromeHeight = 310,
    overflowAllowance = 0,
  }) {
    this.containerId = containerId;
    this.onPageChange = onPageChange;
    this.storageKey = storageKey;
    this.estimatedRowHeight = estimatedRowHeight;
    this.chromeHeight = chromeHeight;
    this.overflowAllowance = overflowAllowance;
    this.currentPage = 1;
    this.totalItems = 0;
    this.mode = 'auto';
    this.fixedRows = 15;
    this._appliedRows = null;
    this._viewportCap = null;
    this._rowHeight = 0;
    this._fitCeiling = null;
    this._overflowPasses = 0;
    this._fitting = false;
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved === 'auto') this.mode = 'auto';
        else if (saved && Number(saved) > 0) {
          this.mode = 'fixed';
          this.fixedRows = Number(saved);
        }
      } catch { /* sin almacenamiento */ }
    }
    this._resizeHandler = () => {
      if (this.mode !== 'auto') return;
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        this._appliedRows = null;
        this._viewportCap = null;
        this._rowHeight = 0;
        this._fitCeiling = null;
        this.update(this.totalItems, true);
      }, 120);
    };
    window.addEventListener('resize', this._resizeHandler);
  }

  destroy() {
    clearTimeout(this._resizeTimer);
    window.removeEventListener('resize', this._resizeHandler);
  }

  fallbackRows() {
    const available = (window.innerHeight || 800) - this.chromeHeight;
    return Math.max(1, Math.min(Math.floor(available / this.estimatedRowHeight), 60));
  }

  getRowsPerPage() {
    if (this._appliedRows) return this._appliedRows;
    if (this.mode === 'fixed') return this.fixedRows;
    return this.fallbackRows();
  }

  pageOffsetTop(el) {
    let top = 0;
    let node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      top += node.offsetTop || 0;
      node = node.offsetParent;
    }
    return top;
  }

  findTable() {
    const pag = document.getElementById(this.containerId);
    const scope = pag?.closest('.records-container-card, .panel') || document.querySelector('main.app-main') || document;
    const tables = scope.querySelectorAll('table.records-table');
    for (const table of tables) {
      if (table.offsetParent === null) continue;
      return table;
    }
    return null;
  }

  measureRowHeight(table) {
    const rows = [...(table.tBodies[0]?.rows || [])].filter((row) => row.cells.length > 1 && row.getBoundingClientRect().height > 0);
    if (!rows.length) return this.estimatedRowHeight;
    const heights = rows.map((row) => row.getBoundingClientRect().height).sort((a, b) => a - b);
    return Math.max(this.estimatedRowHeight, Math.ceil(heights[Math.floor((heights.length - 1) / 2)]));
  }

  spaceBelowTable(table) {
    const pag = document.getElementById(this.containerId);
    let below = (pag && pag.offsetHeight >= 8 ? pag.offsetHeight : 54) + 8;
    const card = table.closest('.records-container-card, .panel');
    if (card) {
      const cs = getComputedStyle(card);
      below += parseFloat(cs.paddingBottom) || 0;
      below += parseFloat(cs.marginBottom) || 0;
    }
    return below;
  }

  computeFittedRows() {
    const table = this.findTable();
    if (!table) return null;
    const rowH = this.measureRowHeight(table);
    this._rowHeight = rowH;
    const theadH = table.tHead?.offsetHeight || this.estimatedRowHeight;
    const budget = window.innerHeight - this.pageOffsetTop(table) - theadH - this.spaceBelowTable(table) + this.overflowAllowance;
    if (budget <= 0) return 1;
    let rows = Math.max(1, Math.min(Math.floor(budget / rowH), 80));
    if (this._fitCeiling && rows > this._fitCeiling) return this._fitCeiling;
    return rows;
  }

  overflowAmount() {
    const pag = document.getElementById(this.containerId);
    if (!pag || pag.offsetHeight < 8) return 0;
    let bottom = this.pageOffsetTop(pag) + pag.offsetHeight;
    const card = pag.closest('.records-container-card, .panel');
    if (card) {
      const cs = getComputedStyle(card);
      bottom += parseFloat(cs.paddingBottom) || 0;
      bottom += parseFloat(cs.marginBottom) || 0;
    }
    return bottom - window.innerHeight;
  }

  refit() {
    this._fitting = true;
    try { this.onPageChange(this.currentPage); } finally { this._fitting = false; }
  }

  getTotalPages() {
    return Math.max(1, Math.ceil(this.totalItems / this.getRowsPerPage()));
  }

  resetPage() {
    this.currentPage = 1;
  }

  update(total, triggerChange = false) {
    this.totalItems = total;
    if (!this._fitting) {
      const fitted = this.computeFittedRows();
      if (fitted) this._viewportCap = fitted;
      let target = this.mode === 'fixed'
        ? Math.min(this.fixedRows, this._viewportCap || this.fixedRows)
        : (this._viewportCap || this.fallbackRows());
      if (this._fitCeiling) target = Math.min(target, this._fitCeiling);
      target = Math.max(1, target);
      if (target !== this._appliedRows) {
        this._appliedRows = target;
        const pages = this.getTotalPages();
        if (this.currentPage > pages) this.currentPage = pages;
        this.refit();
        return;
      }
    }
    const container = document.getElementById(this.containerId);
    if (!container) return;
    const rpp = this.getRowsPerPage();
    const totalPages = this.getTotalPages();
    if (this.currentPage > totalPages) this.currentPage = totalPages;
    if (this.currentPage < 1) this.currentPage = 1;
    const start = total === 0 ? 0 : (this.currentPage - 1) * rpp + 1;
    const end = Math.min(this.currentPage * rpp, total);
    let buttons = '';
    const maxButtons = 5;
    let startPage = Math.max(1, this.currentPage - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);
    if (endPage - startPage + 1 < maxButtons) startPage = Math.max(1, endPage - maxButtons + 1);
    for (let p = startPage; p <= endPage; p += 1) {
      buttons += `<button type="button" class="pagination-btn pagination-num${p === this.currentPage ? ' active' : ''}" data-page="${p}">${p}</button>`;
    }
    container.innerHTML = `
      <div class="pagination-info">Mostrando <strong>${start}–${end}</strong> de <strong>${total}</strong> registros</div>
      <div class="pagination-controls">
        <button type="button" class="pagination-btn pagination-nav" id="${this.containerId}_prev" ${this.currentPage <= 1 ? 'disabled' : ''}>‹ Anterior</button>
        <div class="pagination-pages-group">${buttons}</div>
        <button type="button" class="pagination-btn pagination-nav" id="${this.containerId}_next" ${this.currentPage >= totalPages ? 'disabled' : ''}>Siguiente ›</button>
      </div>`;
    document.getElementById(`${this.containerId}_prev`).onclick = () => {
      if (this.currentPage > 1) {
        this.currentPage -= 1;
        this.onPageChange(this.currentPage);
      }
    };
    document.getElementById(`${this.containerId}_next`).onclick = () => {
      if (this.currentPage < totalPages) {
        this.currentPage += 1;
        this.onPageChange(this.currentPage);
      }
    };
    container.querySelectorAll('.pagination-num').forEach((btn) => {
      btn.onclick = () => {
        const page = Number(btn.dataset.page);
        if (page !== this.currentPage) {
          this.currentPage = page;
          this.onPageChange(this.currentPage);
        }
      };
    });
    if (this.mode === 'auto' && this._overflowPasses < 3) {
      const overflow = this.overflowAmount();
      if (overflow > this.overflowAllowance + 2 && rpp > 1) {
        const drop = Math.max(1, Math.ceil((overflow - this.overflowAllowance) / Math.max(this._rowHeight || this.estimatedRowHeight, 1)));
        const next = Math.max(1, rpp - drop);
        if (next < rpp) {
          this._appliedRows = next;
          this._fitCeiling = next;
          this._overflowPasses += 1;
          this.refit();
          return;
        }
      }
    }
    this._overflowPasses = 0;
    if (triggerChange) this.onPageChange(this.currentPage);
  }
}
