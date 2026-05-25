/* ============================================================================
   helpers.js — pure utility functions
   No dependencies. Loaded first.
   ============================================================================ */

window.helpers = {
  escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  },

  fmtEur(n) {
    return '€' + Number(n).toLocaleString('nl-NL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  },

  // Risk style tokens (for dots / chips / borders)
  riskStyle: {
    red:   { dot: 'bg-rose-500',    chip: 'bg-rose-50 text-rose-700 border-rose-200' },
    amber: { dot: 'bg-amber-500',   chip: 'bg-amber-50 text-amber-700 border-amber-200' },
    green: { dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  },

  agentColor: {
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-700',  border: 'border-indigo-200' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200' },
    rose:    { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-200' },
    sky:     { bg: 'bg-sky-50',     text: 'text-sky-700',     border: 'border-sky-200' },
  },
};
