/* ============================================================================
   stages.js — stage-specific work panel renderers (v2 · simplified)
   ----------------------------------------------------------------------------
   v2 changes: headers, descriptions and counters were duplicating the
   Primary Action banner in views.js — removed here. Each panel now renders
   only the work list itself.
   ============================================================================ */

(function () {
  const { escapeHtml, fmtEur } = window.helpers;

  // Small reusable section wrapper
  function section(label, sub, body) {
    return `
      <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div class="px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">${escapeHtml(label)}</h3>
          ${sub ? `<span class="text-[11px] text-slate-500">${sub}</span>` : ''}
        </div>
        ${body}
      </div>
    `;
  }

  window.stages = {

    // Router
    render(c) {
      if (c.kickoff)                                return this.kickoff(c);
      if (c.docs && c.docs.length && c.stage === 2) return this.docs(c);
      if (c.transactions && c.transactions.length) return this.transactions(c);
      if (c.reconciliation)                         return this.reconciliation(c);
      if (c.closeChecklist)                         return this.close(c);
      if (c.vatReturn)                              return this.vat(c);
      if (c.expansionSignals)                       return this.expansion(c);
      return '';
    },

    // ─── STAGE 1 — Kickoff prep ──────────────────────────────────────────
    kickoff(c) {
      const done = c.kickoff.prep.filter(k => k.status === 'done' || k.status === 'auto').length;
      return section(
        'Kickoff prep',
        `${done} of ${c.kickoff.prep.length} ready · 🤖 Onboarding Agent`,
        `<div class="divide-y divide-slate-100">${c.kickoff.prep.map(k => this._kickoffItem(k)).join('')}</div>`
      );
    },

    _kickoffItem(k) {
      const done = k.status === 'done' || k.status === 'auto';
      const icon = k.status === 'done' ? '✓' : k.status === 'auto' ? '🤖' : '○';
      const iconClass = k.status === 'done' ? 'bg-emerald-500 text-white'
        : k.status === 'auto' ? 'bg-indigo-100 text-indigo-700'
        : 'bg-white border-2 border-slate-300 text-slate-400';
      return `
        <div id="kickoff-${k.id}" class="px-5 py-2.5 flex items-center gap-3 ${k.primary ? 'bg-indigo-50/40' : ''}">
          <div class="w-5 h-5 rounded-full ${iconClass} flex items-center justify-center text-xs font-bold flex-shrink-0">${icon}</div>
          <div class="flex-1 min-w-0">
            <div class="text-sm ${done ? 'text-slate-600' : 'text-slate-900 font-medium'}">${escapeHtml(k.name)}</div>
            ${k.detail ? `<div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(k.detail)}${k.agent ? ` · <span class="text-indigo-600 font-medium">🤖 ${escapeHtml(k.agent)}</span>` : ''}</div>` : ''}
          </div>
          ${!done && !k.primary
            ? `<button onclick="app.completeKickoffItem('${k.id}')" class="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Done</button>`
            : k.status === 'auto'
              ? '<span class="text-[10px] px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded font-semibold">READY</span>'
              : ''}
        </div>
      `;
    },

    // ─── STAGE 2 — Doc collection ────────────────────────────────────────
    docs(c) {
      const received = c.docs.filter(d => d.status === 'received').length;
      return section(
        'Documents',
        `${received}/${c.docs.length} received`,
        `<div class="divide-y divide-slate-100">${c.docs.map(d => this._docRow(d)).join('')}</div>`
      );
    },

    _docRow(d) {
      const isReceived = d.status === 'received';
      return `
        <div id="doc-${d.id}" class="px-5 py-2.5 flex items-center gap-3">
          <div class="flex-shrink-0">
            ${isReceived
              ? '<div class="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold">✓</div>'
              : '<div class="w-5 h-5 rounded-full border-2 border-slate-300"></div>'}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-sm ${isReceived ? 'text-slate-500 line-through' : 'text-slate-900 font-medium'}">${escapeHtml(d.name)}</span>
              <span class="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded">${escapeHtml(d.type)}</span>
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">
              ${isReceived ? `Received ${d.receivedDays}d ago` : `Requested ${d.requestedDays}d ago${d.reminders ? ` · ${d.reminders} reminder${d.reminders>1?'s':''} · last ${d.lastReminder}` : ''}`}
              ${d.agent && !isReceived ? ` · <span class="text-indigo-600 font-medium">🤖 ${escapeHtml(d.agent)}</span>` : ''}
            </div>
          </div>
          ${!isReceived ? `
            <div class="flex gap-1.5 flex-shrink-0">
              <button onclick="app.sendDocReminder('${d.id}')" class="px-2 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Remind</button>
              <button onclick="app.markDocReceived('${d.id}')" class="px-2 py-1 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700">Mark received</button>
            </div>` : '<span class="text-[11px] text-emerald-600 font-medium flex-shrink-0">Validated</span>'}
        </div>
      `;
    },

    // ─── STAGE 3 — Categorization ────────────────────────────────────────
    transactions(c) {
      const pending = c.transactions.filter(t => t.status === 'pending');
      const auto = c.transactions.filter(t => t.status === 'auto');
      const flagged = c.transactions.filter(t => t.suggestion.flagged);
      const sel = state.txFilter;
      const filtered = sel === 'pending' ? pending
        : sel === 'auto' ? auto
        : sel === 'flagged' ? flagged
        : c.transactions;
      const btn = (v, label, count) => `<button onclick="state.txFilter='${v}'; app.render()" class="px-2 py-0.5 rounded ${sel === v ? 'bg-slate-900 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'}">${label} (${count})</button>`;
      const sub = `<div class="flex gap-1 text-[11px]">${btn('pending', 'Pending', pending.length)} ${btn('auto', 'Auto', auto.length)} ${btn('flagged', 'Flagged', flagged.length)} ${btn('all', 'All', c.transactions.length)}</div>`;
      return section(
        'Transactions',
        sub,
        `<div class="divide-y divide-slate-100">${
          filtered.length
            ? filtered.map(t => this._txRow(t)).join('')
            : '<div class="px-5 py-10 text-center text-sm text-slate-400">No transactions match this filter 🎉</div>'
        }</div>`
      );
    },

    _txRow(tx) {
      const s = tx.suggestion;
      const cp = Math.round(s.confidence * 100);
      const confColor = cp >= 90 ? 'bg-emerald-500' : cp >= 70 ? 'bg-amber-500' : 'bg-rose-500';
      const confText = cp >= 90 ? 'text-emerald-600' : cp >= 70 ? 'text-amber-600' : 'text-rose-600';
      const isAuto = tx.status === 'auto';
      const isFlagged = s.flagged;
      return `
        <div id="tx-${tx.id}" class="px-5 py-3 ${isFlagged ? 'bg-rose-50/30' : ''}">
          <div class="flex items-start gap-4">
            <div class="flex-shrink-0 w-24 text-right">
              <div class="text-base font-bold text-slate-900">${fmtEur(tx.amount)}</div>
              <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(tx.date)}</div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-0.5">
                <div class="font-medium text-sm text-slate-900 truncate">${escapeHtml(tx.counterparty)}</div>
                ${isFlagged ? '<span class="text-[10px] font-bold px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded border border-rose-200">⚠ ANOMALY</span>' : ''}
              </div>
              <div class="text-xs text-slate-500 truncate mb-2">${escapeHtml(tx.description)}</div>
              <div class="ai-card border border-indigo-200 rounded-md p-2.5">
                <div class="flex items-center gap-2 mb-1.5">
                  <span class="text-[11px] font-bold text-indigo-700 flex items-center gap-1"><span class="text-sm">🪄</span> Categorization Agent</span>
                  <span class="text-[10px] px-1.5 py-0.5 bg-white border border-indigo-200 text-indigo-700 rounded font-semibold">${s.level === 'L3' ? 'L3 · auto' : 'L2 · review'}</span>
                  ${isAuto ? '<span class="text-[10px] text-emerald-600 font-semibold ml-auto">✓ posted · reversible</span>' : ''}
                </div>
                <div class="grid grid-cols-[1fr_auto] gap-3 items-start">
                  <div>
                    <div class="flex items-center gap-2 text-sm mb-1">
                      <span class="font-semibold text-slate-900">${escapeHtml(s.rgs)}</span>
                      <span class="font-mono text-[11px] px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded">${escapeHtml(s.btw)}</span>
                    </div>
                    <div class="text-[11px] text-slate-600 leading-snug">${escapeHtml(s.reasoning)}</div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    <div class="text-[10px] text-slate-500 font-semibold">CONF</div>
                    <div class="text-base font-bold ${confText}">${cp}%</div>
                    <div class="w-12 h-1 bg-slate-200 rounded-full mt-0.5 overflow-hidden"><div class="h-full ${confColor}" style="width: ${cp}%"></div></div>
                  </div>
                </div>
                ${!isAuto ? `
                  <div class="flex gap-1.5 mt-2.5 pt-2.5 border-t border-indigo-100">
                    <button onclick="app.acceptTx('${tx.id}')" class="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-700">✓ Accept</button>
                    <button onclick="app.openEditTx('${tx.id}')" class="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Edit</button>
                    <button onclick="app.rejectTx('${tx.id}')" class="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Reject</button>
                    <span class="ml-auto text-[10px] text-slate-400 self-center">trains future suggestions</span>
                  </div>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    },

    // ─── STAGE 4 — Reconciliation ────────────────────────────────────────
    reconciliation(c) {
      const r = c.reconciliation;
      const labels = { unmatched_bank: 'Bank · no ledger match', unmatched_ledger: 'Ledger · no bank match', amount_mismatch: 'Amount mismatch' };
      return section(
        'Reconciliation exceptions',
        `${escapeHtml(r.period)} · Swan ↔ Exact ↔ Mollie`,
        `<div class="divide-y divide-slate-100">${
          r.exceptions.length
            ? r.exceptions.map(e => this._reconRow(e, labels)).join('')
            : '<div class="px-5 py-10 text-center text-sm text-slate-400">All reconciled 🎉</div>'
        }</div>`
      );
    },

    _reconRow(e, labels) {
      return `
        <div id="recon-${e.id}" class="px-5 py-3">
          <div class="flex items-start gap-4 mb-2">
            <div class="flex-shrink-0 w-28">
              <div class="text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-0.5">${escapeHtml(labels[e.kind] || e.kind)}</div>
              <div class="text-base font-bold text-slate-900">${fmtEur(e.amount)}</div>
              <div class="text-[11px] text-slate-500">${escapeHtml(e.date)} · ${escapeHtml(e.source)}</div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-slate-900">${escapeHtml(e.counterparty)}</div>
              ${e.detail ? `<div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(e.detail)}</div>` : ''}
              <div class="mt-2 space-y-1">
                ${e.options.map(o => `
                  <button onclick="app.resolveRecon('${e.id}', '${o.id}', '${escapeHtml(o.label).replace(/'/g, "\\'")}')" class="w-full text-left flex items-center gap-3 px-2.5 py-1.5 rounded-md border ${o.primary ? 'border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}">
                    <div class="w-3 h-3 rounded-full border-2 ${o.primary ? 'border-indigo-500' : 'border-slate-300'} flex-shrink-0"></div>
                    <div class="flex-1 text-[12px] text-slate-700">${escapeHtml(o.label)}${o.detail ? `<div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(o.detail)}</div>` : ''}</div>
                    ${o.agent ? `<span class="text-[10px] text-indigo-700 font-semibold flex items-center gap-1 flex-shrink-0"><span>🪄</span>${Math.round(o.confidence * 100)}%</span>` : ''}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    },

    // ─── STAGE 5 — Close ─────────────────────────────────────────────────
    close(c) {
      const ck = c.closeChecklist;
      const passed = ck.items.filter(i => i.status === 'passed').length;
      return section(
        'Close checklist',
        `${escapeHtml(ck.period)} · ${passed}/${ck.items.length} auto-passed`,
        `<div class="divide-y divide-slate-100">${ck.items.map(i => this._closeItem(i)).join('')}</div>`
      );
    },

    _closeItem(i) {
      const passed = i.status === 'passed';
      return `
        <div id="close-${i.id}" class="px-5 py-2.5 flex items-center gap-3 ${i.urgent ? 'bg-amber-50/40' : ''}">
          <div class="flex-shrink-0">
            ${passed
              ? '<div class="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold">✓</div>'
              : '<div class="w-5 h-5 rounded-full bg-amber-100 border-2 border-amber-500 flex items-center justify-center text-amber-700 text-[10px] font-bold">⚠</div>'}
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm ${passed ? 'text-slate-600' : 'text-slate-900 font-medium'}">${escapeHtml(i.name)}</div>
            <div class="text-[11px] ${passed ? 'text-slate-500' : 'text-amber-700'} mt-0.5">${escapeHtml(i.detail)}</div>
          </div>
          ${passed
            ? '<span class="text-[10px] px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-semibold flex-shrink-0">AUTO</span>'
            : `<div class="flex gap-1.5 flex-shrink-0">
                <button onclick="app.resolveCloseItem('${i.id}', true)" class="px-2 py-1 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700">Accrue</button>
                <button onclick="app.resolveCloseItem('${i.id}', false)" class="px-2 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Skip</button>
              </div>`}
        </div>
      `;
    },

    // ─── STAGE 7 — VAT review ────────────────────────────────────────────
    vat(c) {
      const v = c.vatReturn;
      return `
        <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="px-5 py-2.5 border-b border-slate-100">
            <h3 class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">${escapeHtml(v.period)} BTW return · DRAFT</h3>
          </div>
          <div class="px-5 py-4">
            <table class="w-full text-sm">
              <thead><tr class="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th class="text-left pb-2 font-semibold w-10">Code</th>
                <th class="text-left pb-2 font-semibold">Description</th>
                <th class="text-right pb-2 font-semibold">Amount</th>
                <th class="text-right pb-2 font-semibold">BTW</th>
              </tr></thead>
              <tbody>
                ${v.lineItems.map(li => `
                  <tr class="border-b border-slate-100">
                    <td class="py-1.5 font-mono text-xs text-slate-500">${escapeHtml(li.code)}</td>
                    <td class="py-1.5 text-slate-700 text-[13px]">${escapeHtml(li.label)}</td>
                    <td class="py-1.5 text-right font-mono text-[13px] text-slate-700">${fmtEur(li.amount)}</td>
                    <td class="py-1.5 text-right font-mono ${li.vat < 0 ? 'text-emerald-600' : 'text-slate-900'} font-semibold text-[13px]">${fmtEur(li.vat)}</td>
                  </tr>`).join('')}
                <tr class="border-t-2 border-slate-300 bg-slate-50">
                  <td colspan="3" class="pt-2.5 pb-2.5 pl-2 text-right font-semibold text-slate-700">Net BTW te betalen</td>
                  <td class="pt-2.5 pb-2.5 pr-3 text-right font-mono text-base font-bold text-slate-900">${fmtEur(v.netDue)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          ${v.exceptions.length ? `
            <div class="px-5 pb-4">
              <div class="text-[11px] font-bold text-rose-700 uppercase tracking-wider mb-2">⚠ Exceptions to verify</div>
              <div class="space-y-2">
                ${v.exceptions.map(e => this._vatException(e)).join('')}
              </div>
            </div>
          ` : `
            <div class="px-5 pb-4">
              <div class="bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 text-sm text-emerald-700 font-medium">✓ All exceptions resolved · ready to submit</div>
            </div>
          `}
          <div class="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center gap-2 text-[11px] text-slate-500">
            <span class="font-semibold text-rose-700">${escapeHtml(v.trustLadder.split('·')[0].trim())}</span>
            <span class="text-slate-400">·</span>
            <span>SBR/XBRL package · sandbox-first by env flag</span>
            <button onclick="app.requestChangesVAT()" class="ml-auto px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Request changes</button>
          </div>
        </div>
      `;
    },

    _vatException(e) {
      return `
        <div id="vatExc-${e.id}" class="border ${e.severity === 'high' ? 'border-rose-200 bg-rose-50/40' : 'border-amber-200 bg-amber-50/40'} rounded-md p-2.5">
          <div class="flex items-start gap-2">
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${e.severity === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'} uppercase flex-shrink-0 mt-0.5">${e.severity}</span>
            <div class="flex-1">
              <div class="text-sm font-medium text-slate-900">${escapeHtml(e.text)}</div>
              <div class="text-[11px] text-slate-600 mt-1">${escapeHtml(e.detail)}</div>
              <button onclick="app.resolveVATException('${e.id}')" class="mt-2 px-2 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Mark verified</button>
            </div>
          </div>
        </div>
      `;
    },

    // ─── STAGE 9 — Notified + expansion ──────────────────────────────────
    expansion(c) {
      return `
        <div class="grid grid-cols-2 gap-4">
          ${section('Recent comms', '🤖 Comms Agent',
            `<div class="divide-y divide-slate-100">${c.commsLog.map(m => `
              <div class="px-5 py-2.5 flex items-start gap-3">
                <span class="text-base mt-0.5">${m.channel === 'email' ? '✉' : '💬'}</span>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium text-slate-900">${escapeHtml(m.subject)}</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(m.time)} · ${escapeHtml(m.channel)}</div>
                </div>
                <span class="text-[10px] px-1.5 py-0.5 rounded font-semibold flex-shrink-0 ${m.status === 'opened' ? 'bg-emerald-50 text-emerald-700' : m.status === 'replied' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}">${escapeHtml(m.status)}</span>
              </div>`).join('')}</div>`
          )}
          ${section('🌱 Expansion signals', 'CS handoff candidates',
            `<div class="divide-y divide-slate-100">${
              c.expansionSignals.length
                ? c.expansionSignals.map(x => this._expansionRow(x)).join('')
                : '<div class="px-5 py-10 text-center text-sm text-slate-400">No active signals</div>'
            }</div>`
          )}
        </div>
      `;
    },

    _expansionRow(x) {
      return `
        <div id="exp-${x.id}" class="px-5 py-3">
          <div class="flex items-start justify-between gap-3 mb-1">
            <span class="text-sm font-semibold text-slate-900">${escapeHtml(x.signal)}</span>
            <span class="text-[10px] text-indigo-700 font-semibold flex-shrink-0">conf ${Math.round(x.confidence * 100)}%</span>
          </div>
          <div class="text-[11px] text-slate-600 leading-snug mb-2">${escapeHtml(x.evidence)}</div>
          <div class="flex gap-1.5">
            <button onclick="app.draftExpansion('${x.id}', '${escapeHtml(x.signal)}')" class="px-2.5 py-1 text-xs font-semibold bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Draft proposal</button>
            <button onclick="app.dismissExpansion('${x.id}')" class="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Dismiss</button>
          </div>
        </div>
      `;
    },
  };
})();
