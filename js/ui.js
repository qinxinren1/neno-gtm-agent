/* ============================================================================
   ui.js — reusable UI primitives: toasts, modals, popovers, loading overlay
   ============================================================================ */

(function () {
  const { escapeHtml } = window.helpers;

  let toastIdCounter = 0;

  window.ui = {

    // ─── toast notifications ──────────────────────────────────────────────
    toast(message, type = 'success', detail = '') {
      const id = 'toast-' + (++toastIdCounter);
      const variants = {
        success: { border: 'border-emerald-200', icon: '✓', iconBg: 'bg-emerald-100 text-emerald-700' },
        info:    { border: 'border-indigo-200',  icon: '🪄', iconBg: 'bg-indigo-100 text-indigo-700' },
        warn:    { border: 'border-amber-200',   icon: '⚠', iconBg: 'bg-amber-100 text-amber-700' },
        error:   { border: 'border-rose-200',    icon: '✕', iconBg: 'bg-rose-100 text-rose-700' },
      };
      const v = variants[type] || variants.success;
      document.getElementById('toastContainer').insertAdjacentHTML('beforeend', `
        <div id="${id}" class="toast-in pointer-events-auto bg-white border ${v.border} shadow-lg rounded-lg px-4 py-3 min-w-[280px] max-w-[400px] flex items-start gap-3">
          <div class="w-6 h-6 rounded-full ${v.iconBg} flex items-center justify-center text-xs font-bold flex-shrink-0">${v.icon}</div>
          <div class="flex-1 text-sm">
            <div class="font-semibold text-slate-900">${escapeHtml(message)}</div>
            ${detail ? `<div class="text-xs text-slate-500 mt-0.5">${escapeHtml(detail)}</div>` : ''}
          </div>
        </div>
      `);
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.replace('toast-in', 'toast-out');
          setTimeout(() => el.remove(), 300);
        }
      }, 3200);
    },

    // ─── loading overlay (used while an API call is in flight) ───────────
    loading(label) {
      const o = document.getElementById('loadingOverlay');
      const l = document.getElementById('loadingLabel');
      if (label) l.textContent = label;
      o.classList.remove('hidden');
    },

    loadingDone() {
      document.getElementById('loadingOverlay').classList.add('hidden');
    },

    // ─── modal ────────────────────────────────────────────────────────────
    openModal(innerHtml) {
      document.getElementById('modalContainer').innerHTML = `
        <div class="modal-overlay fixed inset-0 bg-slate-900/50 z-40 flex items-center justify-center p-6" onclick="ui.closeModal(event)">
          ${innerHtml}
        </div>
      `;
    },

    closeModal(e) {
      if (e && e.target !== e.currentTarget) return;
      document.getElementById('modalContainer').innerHTML = '';
    },

    // ─── popover ──────────────────────────────────────────────────────────
    openPopover(innerHtml) {
      document.getElementById('popoverContainer').innerHTML = `
        <div class="fixed inset-0 z-40" onclick="ui.closePopover(event)">
          ${innerHtml}
        </div>
      `;
    },

    closePopover(e) {
      if (e && e.target !== e.currentTarget) return;
      document.getElementById('popoverContainer').innerHTML = '';
    },

    // ─── update AMC counter ───────────────────────────────────────────────
    bumpAMC(minutes = 1) {
      state.amcMinutes += minutes;
      state.amcDelta = Math.max(0, state.amcDelta - 1);
      const e1 = document.getElementById('amcMinutes'); if (e1) e1.textContent = state.amcMinutes;
      const e2 = document.getElementById('amcDelta');    if (e2) e2.textContent = state.amcDelta;
    },

    // ─── pulse + remove a row (visual feedback for accept/reject) ────────
    pulseAndRemove(rowId, pulseClass, after) {
      const row = document.getElementById(rowId);
      if (!row) { if (after) after(); return; }
      row.classList.add(pulseClass);
      setTimeout(() => {
        row.classList.add('animate-leave');
        setTimeout(() => { if (after) after(); }, 400);
      }, 350);
    },

    // ─── flash a row (for non-removing operations) ────────────────────────
    flashRow(rowId, pulseClass) {
      const row = document.getElementById(rowId);
      if (!row) return;
      row.classList.add(pulseClass);
      setTimeout(() => row.classList.remove(pulseClass), 700);
    },
  };
})();
