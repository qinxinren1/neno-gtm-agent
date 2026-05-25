/* ============================================================================
   views.js — top-level view renderers (v3 · 2-column refined)

   v3 changes (from v2):
   - Dropped the right rail. Persistent right-side panel was paying 25% screen
     width for content users only glance at once per customer (active agent,
     health, events). Better solution: agent context is already inline in
     stage work panels; health collapses to a header chip; events stay
     reachable via journey-ribbon click.
   - Single wide center column with all customer content stacked vertically.
   - Compact header now includes a clickable Health chip.
   - Activity + Advance moved back to bottom of center.

   v2 wins kept:
   - Primary Action banner at top of center
   - Compact 1-strip header with journey ribbon
   - Simplified header-less stage panels (in stages.js)
   - AMC progress bar in left rail
   - Trust Ladder status footer in left rail
   ============================================================================ */

(function () {
  const { escapeHtml, fmtEur, riskStyle, agentColor } = window.helpers;
  const STAGES = api.metadata.stages();

  window.views = {

    // ════════════════════════════════════════════════════════════════════════
    // MY QUEUE VIEW (2-column · accountant workbench)
    // ════════════════════════════════════════════════════════════════════════

    async myQueue() {
      const body = document.getElementById('appBody');
      body.className = 'flex';
      body.style.cssText = 'height: calc(100vh - 56px);';

      const [customers, all, agents] = await Promise.all([
        api.customers.list({ risk: state.filterRisk, search: state.searchQuery }),
        api.customers.list(),
        api.agents.list(),
      ]);
      const c = await api.customers.get(state.selectedId);
      const trustOK = agents.every(a => a.acceptanceRate >= 0.85);

      body.innerHTML = `
        ${this._leftRail(customers, all, trustOK)}
        <main id="mainContent" class="flex-1 overflow-y-auto scrollbar-thin bg-slate-50">
          ${this._compactHeader(c)}
          <div class="max-w-[1000px] mx-auto px-8 py-5">
            ${this._primaryActionBanner(c)}
            ${stages.render(c)}
            ${this._tasksInline(c)}
            ${this._activityAndAdvance(c)}
            <div class="text-[11px] text-slate-400 text-center pt-2 pb-6">
              All state derives from <code class="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-600">events.workflow_event</code>
              · proposal §6.3
            </div>
          </div>
        </main>
      `;
    },

    // ─── LEFT RAIL ────────────────────────────────────────────────────────
    _leftRail(customers, all, trustOK) {
      const progress = Math.min(100, Math.round(60 / state.amcMinutes * 100));
      const onTrack = state.amcMinutes <= 60;
      return `
        <aside class="w-[280px] border-r border-slate-200 bg-white flex flex-col flex-shrink-0">

          <!-- AMC North-Star (top, prominent) -->
          <div class="px-4 pt-4 pb-3 border-b border-slate-100">
            <div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">AMC · north star</div>
            <div class="flex items-baseline gap-1 mb-1">
              <span id="amcMinutes" class="text-2xl font-bold text-slate-900">${state.amcMinutes}</span>
              <span class="text-sm text-slate-500">/ 60 min target</span>
            </div>
            <div class="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1">
              <div class="h-full ${onTrack ? 'bg-emerald-500' : 'bg-amber-500'} rounded-full" style="width: ${progress}%"></div>
            </div>
            <div class="text-[10px] ${onTrack ? 'text-emerald-700' : 'text-amber-700'} font-medium">
              ↓ <span id="amcDelta">${state.amcDelta}</span>% vs last wk · ${onTrack ? 'on track' : 'over target'}
            </div>
          </div>

          <!-- Filter pills -->
          <div class="px-4 py-3 border-b border-slate-100">
            <div class="flex items-center justify-between mb-2">
              <div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Queue · today</div>
              <div class="text-[10px] text-slate-400">${customers.length}/${all.length}</div>
            </div>
            <div class="flex gap-1 text-[11px]">
              ${this._filterPill(null, 'All')}
              ${this._filterPill('red', '🔴')}
              ${this._filterPill('amber', '🟡')}
              ${this._filterPill('green', '🟢')}
            </div>
          </div>

          <!-- Customer queue -->
          <div class="flex-1 overflow-y-auto scrollbar-thin">
            ${customers.length ? customers.map(c => this._queueRow(c)).join('')
              : '<div class="px-4 py-10 text-center text-sm text-slate-400">No customers match your filters</div>'}
          </div>

          <!-- Trust Ladder status (footer) -->
          <div class="border-t border-slate-100 px-4 py-3 bg-slate-50 text-[11px] flex items-center gap-2 cursor-pointer hover:bg-slate-100" onclick="app.switchView('agents')">
            <span class="${trustOK ? 'text-emerald-600' : 'text-amber-600'}">●</span>
            <span class="text-slate-700 font-medium">Trust Ladder · ${trustOK ? 'all agents healthy' : 'review needed'}</span>
            <span class="ml-auto text-slate-400">→</span>
          </div>
        </aside>
      `;
    },

    _filterPill(value, label) {
      const isActive = state.filterRisk === value;
      const arg = value === null ? 'null' : `'${value}'`;
      return `<button onclick="state.filterRisk = ${arg}; app.render()" class="flex-1 py-1 rounded-md ${isActive ? 'bg-slate-900 text-white font-medium' : 'text-slate-600 hover:bg-slate-100'}">${label}</button>`;
    },

    _queueRow(c) {
      const style = riskStyle[c.risk];
      const isActive = c.id === state.selectedId;
      const pendingTx = (c.transactions || []).filter(t => t.status === 'pending').length;
      const urgent = (c.openTasks || []).filter(t => t.urgent).length;
      return `
        <button onclick="app.selectCustomer('${c.id}')" class="w-full text-left px-4 py-2.5 border-b border-slate-100 hover:bg-slate-50 ${isActive ? 'bg-indigo-50/60 border-l-2 border-l-indigo-500' : 'border-l-2 border-l-transparent'}">
          <div class="flex items-center gap-2 mb-0.5">
            <span class="w-2 h-2 rounded-full ${style.dot} flex-shrink-0"></span>
            <div class="font-semibold text-[13px] text-slate-900 truncate flex-1">${escapeHtml(c.name)}</div>
            ${urgent ? `<span class="text-[10px] font-bold text-rose-600">●${urgent}</span>` : ''}
          </div>
          <div class="text-[11px] text-slate-500 flex items-center justify-between">
            <span>Stage ${c.stage} · ${escapeHtml(STAGES[c.stage-1].short)}</span>
            ${pendingTx ? `<span class="text-indigo-600 font-medium">🪄 ${pendingTx}</span>` : `<span>${escapeHtml(c.slaNote.length > 18 ? c.slaNote.slice(0,16)+'…' : c.slaNote)}</span>`}
          </div>
        </button>
      `;
    },

    // ─── CENTER: compact header strip ─────────────────────────────────────
    _compactHeader(c) {
      const style = riskStyle[c.risk];
      const riskLabel = c.risk === 'green' ? 'healthy' : c.risk === 'amber' ? 'watch' : 'at risk';
      const healthColor = c.healthScore >= 80 ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
        : c.healthScore >= 60 ? 'text-amber-700 bg-amber-50 border-amber-200'
        : 'text-rose-700 bg-rose-50 border-rose-200';
      const trendIcon = c.healthTrend > 0 ? '↑' : c.healthTrend < 0 ? '↓' : '→';
      return `
        <div class="bg-white border-b border-slate-200 px-8 py-4">
          <div class="flex items-start gap-3 mb-3">
            <div class="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-base flex-shrink-0">${escapeHtml(c.name.charAt(0))}</div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h1 class="text-lg font-bold text-slate-900">${escapeHtml(c.name)}</h1>
                <span class="text-[11px] px-1.5 py-0.5 rounded border ${style.chip} font-medium capitalize">${riskLabel}</span>
                <span class="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">${escapeHtml(c.tier)}</span>
                <button onclick="app.openHealthDrivers()" title="Click for driver breakdown" class="text-[11px] px-1.5 py-0.5 rounded border ${healthColor} font-medium hover:opacity-80">
                  Health ${c.healthScore} ${trendIcon}${Math.abs(c.healthTrend)}
                </button>
                <span class="text-[11px] text-slate-500 font-mono">${fmtEur(c.mrr)}/mo</span>
                <span class="text-slate-300">·</span>
                <span class="text-[11px] text-slate-500">${escapeHtml(c.industry)}</span>
                <span class="text-slate-300">·</span>
                <span class="text-[11px] text-slate-500">Owner <span class="font-medium text-slate-700">${escapeHtml(c.owner)}</span></span>
              </div>
            </div>
            <div class="flex gap-1.5 flex-shrink-0">
              <button onclick="app.openMessageComposer()" class="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50">✉ Message</button>
              <button onclick="ui.toast('Opening in Exact Online', 'info', 'OAuth SSO · new tab')" class="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50">Exact ↗</button>
            </div>
          </div>
          ${this._journeyRibbon(c)}
        </div>
      `;
    },

    _journeyRibbon(c) {
      return `
        <div class="relative">
          <div class="absolute top-2.5 left-2.5 right-2.5 h-0.5 bg-slate-200"></div>
          <div class="absolute top-2.5 left-2.5 h-0.5 bg-indigo-500" style="width: calc(${(c.stage - 1) / 8 * 100}% - 5px); max-width: calc(100% - 5px);"></div>
          <div class="relative flex justify-between">
            ${STAGES.map(s => {
              const done = s.id < c.stage;
              const active = s.id === c.stage;
              const dotClass = done ? 'bg-indigo-500 border-indigo-500 text-white'
                : active ? 'bg-white border-indigo-500 ring-4 ring-indigo-100 text-indigo-700'
                : 'bg-white border-slate-300 text-slate-400';
              const textClass = active ? 'text-indigo-700 font-semibold' : done ? 'text-slate-500' : 'text-slate-400';
              return `
                <button onclick="app.openEventLog(${s.id})" class="flex flex-col items-center group" style="width: 11.1%;">
                  <div class="w-5 h-5 rounded-full border-2 ${dotClass} flex items-center justify-center text-[9px] font-bold group-hover:ring-4 group-hover:ring-indigo-100 transition">
                    ${done ? '✓' : s.id}
                  </div>
                  <div class="mt-1 text-[9px] ${textClass} text-center leading-tight group-hover:text-indigo-700">${escapeHtml(s.short)}</div>
                </button>`;
            }).join('')}
          </div>
        </div>
      `;
    },

    // ─── CENTER: primary action banner (the "what to do now" CTA) ─────────
    _primaryActionBanner(c) {
      const action = this._computePrimaryAction(c);
      if (!action) return '';
      const severity = {
        critical: { bg: 'bg-rose-50',    border: 'border-rose-200',    icon: '🚨', iconBg: 'bg-rose-100 text-rose-700' },
        warn:     { bg: 'bg-amber-50',   border: 'border-amber-200',   icon: '⚠',  iconBg: 'bg-amber-100 text-amber-700' },
        info:     { bg: 'bg-indigo-50',  border: 'border-indigo-200',  icon: '🪄', iconBg: 'bg-indigo-100 text-indigo-700' },
        success:  { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: '✓',  iconBg: 'bg-emerald-100 text-emerald-700' },
      }[action.severity] || { bg: 'bg-slate-50', border: 'border-slate-200', icon: 'ⓘ', iconBg: 'bg-slate-100 text-slate-700' };
      return `
        <div class="${severity.bg} border ${severity.border} rounded-xl p-4 mb-5 flex items-start gap-3">
          <div class="w-8 h-8 rounded-lg ${severity.iconBg} flex items-center justify-center text-base flex-shrink-0">${severity.icon}</div>
          <div class="flex-1 min-w-0">
            <div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Primary action · stage ${c.stage}</div>
            <div class="text-base font-bold text-slate-900">${escapeHtml(action.headline)}</div>
            <div class="text-[13px] text-slate-600 mt-0.5">${escapeHtml(action.sub)}</div>
            ${action.kpi ? `
              <div class="text-[11px] mt-2 flex items-center gap-2">
                <span class="${action.kpi.met ? 'text-emerald-600' : 'text-amber-700'} font-semibold">${action.kpi.met ? '✓' : '⚠'}</span>
                <span class="text-slate-600">${escapeHtml(action.kpi.label)}</span>
              </div>` : ''}
            ${action.actions && action.actions.length ? `
              <div class="flex gap-2 mt-3">
                ${action.actions.map(a => `
                  <button onclick="${a.onClick}" class="px-3 py-1.5 text-xs font-semibold rounded-md ${a.primary ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}">${escapeHtml(a.label)}</button>
                `).join('')}
              </div>` : ''}
          </div>
        </div>
      `;
    },

    _computePrimaryAction(c) {
      // Stage 1 — Kickoff
      if (c.stage === 1 && c.kickoff) {
        const pending = c.kickoff.prep.filter(k => k.status === 'pending').length;
        return {
          severity: 'warn',
          headline: 'Schedule kickoff call',
          sub: `Contract signed ${c.kickoff.contractSigned}. Onboarding Agent has prepped ${c.kickoff.prep.length - pending} of ${c.kickoff.prep.length} items.`,
          kpi: { label: 'Contract → go-live target: ≤ 10 business days', met: false },
          actions: [{ label: '📅 Schedule call', onClick: 'app.scheduleKickoff()', primary: true }],
        };
      }

      // Stage 2 — Doc collection
      if (c.stage === 2 && c.docs) {
        const missing = c.docs.filter(d => d.status !== 'received').length;
        const total = c.docs.length;
        const rate = Math.round((total - missing) / total * 100);
        return {
          severity: c.risk === 'red' ? 'critical' : 'warn',
          headline: `${missing} of ${total} documents outstanding`,
          sub: `${escapeHtml(c.slaNote)}. Comms Agent has chased — Lieke may need to step in.`,
          kpi: { label: `Doc receipt within 7d: ${rate}% · target ≥ 85% (§3)`, met: rate >= 85 },
          actions: [
            { label: '✉ Send batch reminders', onClick: 'app.sendAllReminders()', primary: true },
            { label: '📞 Call script', onClick: "ui.toast('Call script drafted', 'info', 'Comms Agent · 3-min talking points · references existing event log')" },
          ],
        };
      }

      // Stage 3 — Categorization
      if (c.stage === 3 && c.transactions && c.transactions.length) {
        const pending = c.transactions.filter(t => t.status === 'pending').length;
        const auto = c.transactions.filter(t => t.status === 'auto').length;
        const flagged = c.transactions.filter(t => t.suggestion.flagged).length;
        const total = pending + auto;
        const autoRate = total ? Math.round(auto / total * 100) : 0;
        return {
          severity: flagged ? 'warn' : 'info',
          headline: `${pending} transactions awaiting your review`,
          sub: `Categorization Agent auto-applied ${auto}/${total}${flagged ? ` · ${flagged} anomaly forced L2` : ''}. Work the queue below.`,
          kpi: { label: `Auto-suggest acceptance: ${autoRate}% · target ≥ 75% at ≥90% conf (§3)`, met: autoRate >= 75 },
          actions: [],
        };
      }

      // Stage 4 — Reconciliation
      if (c.stage === 4 && c.reconciliation) {
        const r = c.reconciliation;
        const rate = Math.round(r.matched / r.total * 100);
        return {
          severity: r.exceptions.length ? 'warn' : 'success',
          headline: r.exceptions.length ? `${r.exceptions.length} reconciliation exceptions` : 'All reconciled · ready to advance',
          sub: `${r.matched} of ${r.total} entries auto-matched · Categorization Agent suggests resolution for each below.`,
          kpi: { label: `Swan↔Exact auto-match: ${rate}% · target ≥ 90% (§3)`, met: rate >= 90 },
          actions: [],
        };
      }

      // Stage 5 — Close
      if (c.stage === 5 && c.closeChecklist) {
        const review = c.closeChecklist.items.filter(i => i.status === 'review').length;
        return {
          severity: review ? 'warn' : 'success',
          headline: review ? `${review} exception blocking close` : `${c.closeChecklist.period} ready to finalize`,
          sub: review
            ? `Close Agent auto-passed ${c.closeChecklist.items.length - review}/${c.closeChecklist.items.length}. Resolve the exception below to unblock.`
            : `All ${c.closeChecklist.items.length} checks passed. One click finalizes the period.`,
          kpi: { label: 'Period-end → close-complete: 5d · target ≤ 5d (§3)', met: true },
          actions: review ? [] : [{ label: `✓ Finalize ${c.closeChecklist.period}`, onClick: 'app.finalizePeriod()', primary: true }],
        };
      }

      // Stage 7 — VAT review
      if (c.stage === 7 && c.vatReturn) {
        const exc = c.vatReturn.exceptions.length;
        return {
          severity: exc ? 'critical' : 'warn',
          headline: exc ? `VAT blocked by ${exc} exception${exc > 1 ? 's' : ''}` : 'Q1 VAT ready for your sign-off',
          sub: `VAT Agent drafted Q1 BTW return — net due ${fmtEur(c.vatReturn.netDue)}. ${c.vatReturn.trustLadder.split('·')[0].trim()}.`,
          kpi: { label: 'Senior review time: ≤ 15 min (§3)', met: true },
          actions: exc ? [] : [{ label: 'Approve & Submit to Digipoort', onClick: 'app.approveVAT()', primary: true }],
        };
      }

      // Stage 9 — Notified + expansion
      if (c.stage === 9) {
        return {
          severity: 'success',
          headline: 'All clear · expansion signals detected',
          sub: `Customer notified. ${(c.expansionSignals || []).length} signal${(c.expansionSignals || []).length !== 1 ? 's' : ''} surfaced for CS handoff.`,
          kpi: { label: 'On-time filing rate: 100% (§3)', met: true },
          actions: [],
        };
      }

      return null;
    },

    // ─── CENTER: inline tasks (compact, only if there are any) ────────────
    _tasksInline(c) {
      if (!c.openTasks || !c.openTasks.length) return '';
      return `
        <div class="mt-6">
          <div class="flex items-baseline justify-between mb-2">
            <h3 class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tasks for this customer</h3>
            <span class="text-[10px] text-slate-400">${c.openTasks.length} open</span>
          </div>
          <div class="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            ${c.openTasks.map(t => `
              <div id="task-${t.id}" class="px-4 py-2.5 flex items-center gap-3">
                <button onclick="app.completeTask('${t.id}')" class="w-4 h-4 rounded border border-slate-300 hover:bg-emerald-100 hover:border-emerald-500 flex-shrink-0"></button>
                <div class="flex-1 min-w-0">
                  <div class="text-sm ${t.urgent ? 'text-slate-900 font-medium' : 'text-slate-700'}">${escapeHtml(t.label)}</div>
                  <div class="text-[11px] text-slate-500">${t.source.includes('Agent') ? '🤖 ' : ''}${escapeHtml(t.source)}</div>
                </div>
                <div class="text-[11px] flex-shrink-0 ${t.due === 'OVERDUE' ? 'text-rose-600 font-bold' : t.due === 'Today' ? 'text-amber-600 font-semibold' : 'text-slate-500'}">${escapeHtml(t.due)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    // ─── CENTER BOTTOM: Activity + Advance stage ─────────────────────────
    _activityAndAdvance(c) {
      const nextStage = c.stage < 9 ? STAGES[c.stage] : null;
      const blocking = (c.openTasks || []).filter(t => t.urgent).length;

      // Compact recent activity (4 most recent items)
      const activity = (c.activity || []).slice(0, 4);

      return `
        <div class="grid grid-cols-2 gap-4 mt-6">
          <!-- Recent activity -->
          <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div class="px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
              <h3 class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Recent activity</h3>
              <button onclick="app.openEventLog(${c.stage})" class="text-[11px] text-indigo-600 font-medium hover:underline">View event log →</button>
            </div>
            <div class="divide-y divide-slate-100">
              ${activity.length ? activity.map(a => `
                <div class="px-5 py-2.5 flex items-start gap-3">
                  <span class="text-base leading-5">${a.icon}</span>
                  <div class="flex-1 min-w-0">
                    <div class="text-[13px] text-slate-700 leading-snug">${escapeHtml(a.text)}</div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(a.time)}</div>
                  </div>
                </div>
              `).join('') : '<div class="px-5 py-6 text-center text-sm text-slate-400">No activity yet</div>'}
            </div>
          </div>

          <!-- Advance stage -->
          <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div class="px-5 py-2.5 border-b border-slate-100">
              <h3 class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Workflow progression</h3>
            </div>
            <div class="px-5 py-4">
              ${nextStage ? `
                <div class="text-[12px] text-slate-600 mb-2">
                  Current: <span class="font-semibold text-slate-900">Stage ${c.stage} · ${escapeHtml(STAGES[c.stage-1].full)}</span>
                </div>
                <div class="text-[12px] text-slate-600 mb-3">
                  Next: <span class="font-semibold text-slate-900">Stage ${nextStage.id} · ${escapeHtml(nextStage.full)}</span>
                </div>
                <button onclick="app.advanceStage()" class="w-full px-3 py-2 text-xs font-semibold ${blocking ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-900 text-white hover:bg-slate-800'} rounded-md" ${blocking ? 'disabled' : ''}>
                  ${blocking ? `${blocking} urgent task${blocking>1?'s':''} blocking advance` : `Advance → Stage ${nextStage.id}`}
                </button>
              ` : `
                <div class="bg-emerald-50 border border-emerald-200 rounded-md px-3 py-3 text-[13px] text-emerald-700 font-medium text-center">
                  ✓ Customer journey complete
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    },

    // ════════════════════════════════════════════════════════════════════════
    // ALL CUSTOMERS VIEW (unchanged from v1 — already clean)
    // ════════════════════════════════════════════════════════════════════════
    async allCustomers() {
      const body = document.getElementById('appBody');
      body.className = '';
      body.style.cssText = '';
      const customers = await api.customers.list({ risk: state.filterRisk, search: state.searchQuery });
      const kpis = await api.metrics.kpiSummary();
      body.innerHTML = `
        <div class="max-w-[1400px] mx-auto px-8 py-6">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h1 class="text-2xl font-bold text-slate-900">All customers</h1>
              <p class="text-sm text-slate-500 mt-1">${customers.length} active · single source of truth pushed to HubSpot via Hightouch</p>
            </div>
            <div class="flex gap-2 text-xs">
              ${this._filterPill(null, 'All')}
              ${this._filterPill('red', 'Red')}
              ${this._filterPill('amber', 'Watch')}
              ${this._filterPill('green', 'Healthy')}
            </div>
          </div>

          <div class="grid grid-cols-4 gap-4 mb-6">
            ${this._kpiCard('Total customers', kpis.totalCustomers, 'active in Atlas')}
            ${this._kpiCard('Total MRR', fmtEur(kpis.totalMRR), 'subscription table')}
            ${this._kpiCard('Avg health', kpis.avgHealth + '/100', 'computed nightly')}
            ${this._kpiCard('Red count', kpis.redCount, 'need attention')}
          </div>

          <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table class="w-full text-sm">
              <thead class="bg-slate-50 border-b border-slate-200">
                <tr class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                  <th class="text-left px-5 py-3">Customer</th>
                  <th class="text-left px-3 py-3">Tier</th>
                  <th class="text-left px-3 py-3">Services</th>
                  <th class="text-left px-3 py-3">Stage</th>
                  <th class="text-right px-3 py-3">MRR</th>
                  <th class="text-center px-3 py-3">Health</th>
                  <th class="text-left px-3 py-3">Owner</th>
                  <th class="text-left px-3 py-3">SLA</th>
                  <th class="text-right px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                ${customers.length ? customers.map(c => this._allCustomerRow(c)).join('') : '<tr><td colspan="9" class="px-5 py-10 text-center text-sm text-slate-400">No customers match your filters</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    },

    _allCustomerRow(c) {
      const style = riskStyle[c.risk];
      const healthColor = c.healthScore >= 80 ? 'text-emerald-600' : c.healthScore >= 60 ? 'text-amber-600' : 'text-rose-600';
      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="px-5 py-3">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full ${style.dot}"></span>
              <span class="font-semibold text-slate-900">${escapeHtml(c.name)}</span>
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(c.industry)}</div>
          </td>
          <td class="px-3 py-3 text-slate-700">${escapeHtml(c.tier)}</td>
          <td class="px-3 py-3 text-[11px] text-slate-500">${c.services.map(s => `<span class="inline-block px-1.5 py-0.5 mr-1 bg-slate-100 rounded">${escapeHtml(s)}</span>`).join('')}</td>
          <td class="px-3 py-3"><div class="text-xs text-slate-700">${c.stage} · ${escapeHtml(STAGES[c.stage-1].short)}</div></td>
          <td class="px-3 py-3 text-right font-mono text-slate-700">${fmtEur(c.mrr)}</td>
          <td class="px-3 py-3 text-center">
            <span class="font-bold ${healthColor}">${c.healthScore}</span>
            <span class="text-[10px] text-slate-400">${c.healthTrend > 0 ? '↑' : c.healthTrend < 0 ? '↓' : '→'}${Math.abs(c.healthTrend)}</span>
          </td>
          <td class="px-3 py-3 text-slate-700">${escapeHtml(c.owner)}</td>
          <td class="px-3 py-3 text-[11px] text-slate-500">${escapeHtml(c.slaNote)}</td>
          <td class="px-5 py-3 text-right">
            <button onclick="app.selectCustomer('${c.id}')" class="text-xs font-semibold text-indigo-600 hover:underline">Open →</button>
          </td>
        </tr>
      `;
    },

    _kpiCard(label, value, sub) {
      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5">
          <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">${escapeHtml(label)}</div>
          <div class="text-2xl font-bold text-slate-900 mt-2">${value}</div>
          <div class="text-[11px] text-slate-500 mt-1">${escapeHtml(sub)}</div>
        </div>
      `;
    },

    // ════════════════════════════════════════════════════════════════════════
    // CLOSE CALENDAR VIEW
    // ════════════════════════════════════════════════════════════════════════
    async calendar() {
      const body = document.getElementById('appBody');
      body.className = '';
      body.style.cssText = '';
      const customers = await api.customers.list();

      const today = [], tomorrow = [], thisWeek = [], nextWeek = [];
      customers.forEach(c => {
        const ev = { customer: c, label: '', urgency: 'low' };
        if (c.stage === 2 && c.risk === 'red')        { ev.label = 'Doc collection overdue';      ev.urgency = 'urgent'; today.push(ev); }
        else if (c.stage === 7)                       { ev.label = 'VAT review due';              ev.urgency = 'high';   tomorrow.push(ev); }
        else if (c.stage === 5)                       { ev.label = 'Feb close finalize';          ev.urgency = 'med';    thisWeek.push(ev); }
        else if (c.stage === 3)                       { ev.label = 'Categorization in progress';  ev.urgency = 'low';    thisWeek.push(ev); }
        else if (c.stage === 4)                       { ev.label = 'Reconciliation exceptions';   ev.urgency = 'med';    thisWeek.push(ev); }
        else if (c.stage === 1)                       { ev.label = 'Kickoff call to schedule';    ev.urgency = 'med';    nextWeek.push(ev); }
        else if (c.stage === 9)                       { ev.label = 'Customer notified · summary sent'; ev.urgency = 'done'; thisWeek.push(ev); }
      });

      const section = (title, list) => `
        <div class="mb-6">
          <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">${escapeHtml(title)}</h3>
          ${list.length ? `<div class="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
            ${list.map(ev => this._calendarRow(ev)).join('')}
          </div>` : '<div class="text-sm text-slate-400 italic">Nothing scheduled</div>'}
        </div>
      `;

      body.innerHTML = `
        <div class="max-w-[1100px] mx-auto px-8 py-6">
          <h1 class="text-2xl font-bold text-slate-900 mb-1">Close calendar</h1>
          <p class="text-sm text-slate-500 mb-6">Cross-customer view of upcoming deadlines · derived from <code class="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">mart.ops_queue</code></p>
          ${section('Today · ' + new Date().toDateString().slice(4, 11), today)}
          ${section('Tomorrow', tomorrow)}
          ${section('This week', thisWeek)}
          ${section('Next week', nextWeek)}
        </div>
      `;
    },

    _calendarRow(ev) {
      const c = ev.customer;
      const style = riskStyle[c.risk];
      const chip = {
        urgent: 'bg-rose-100 text-rose-700',
        high:   'bg-amber-100 text-amber-700',
        med:    'bg-slate-100 text-slate-700',
        low:    'bg-slate-50 text-slate-500',
        done:   'bg-emerald-50 text-emerald-700',
      }[ev.urgency];
      return `
        <button onclick="app.selectCustomer('${c.id}')" class="w-full text-left px-5 py-3.5 hover:bg-slate-50 flex items-center gap-4">
          <span class="w-2 h-2 rounded-full ${style.dot} flex-shrink-0"></span>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-slate-900">${escapeHtml(c.name)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(ev.label)} · stage ${c.stage} · owner ${escapeHtml(c.owner)}</div>
          </div>
          <span class="text-[10px] px-2 py-0.5 rounded font-semibold uppercase tracking-wider ${chip}">${ev.urgency === 'done' ? 'done' : ev.urgency}</span>
          <span class="text-xs font-semibold text-indigo-600">Open →</span>
        </button>
      `;
    },

    // ════════════════════════════════════════════════════════════════════════
    // AGENTS VIEW
    // ════════════════════════════════════════════════════════════════════════
    async agents() {
      const body = document.getElementById('appBody');
      body.className = '';
      body.style.cssText = '';
      const agents = await api.agents.list();
      const totalCost = agents.reduce((s, a) => s + a.costToday, 0);
      const avgAccept = Math.round(agents.reduce((s, a) => s + a.acceptanceRate, 0) / agents.length * 100);
      body.innerHTML = `
        <div class="max-w-[1400px] mx-auto px-8 py-6">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h1 class="text-2xl font-bold text-slate-900">Agents · Trust Ladder</h1>
              <p class="text-sm text-slate-500 mt-1">All AI activity · acceptance & cost · L2/L3/L4 progression · proposal §7</p>
            </div>
            <div class="flex gap-3 text-[11px] text-slate-500">
              <span>Today's cost: <span class="font-mono font-semibold text-slate-900">${fmtEur(totalCost)}</span></span>
              <span>·</span>
              <span>Avg acceptance: <span class="font-mono font-semibold text-slate-900">${avgAccept}%</span></span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 mb-6">
            ${agents.map(a => this._agentCard(a)).join('')}
          </div>

          <div class="bg-white border border-slate-200 rounded-xl">
            <div class="px-5 py-3.5 border-b border-slate-100">
              <h2 class="text-sm font-bold text-slate-900">Global agent activity · last 24h</h2>
              <p class="text-[11px] text-slate-500 mt-0.5">Cross-customer firehose · every row writes <code class="font-mono text-[10px] bg-slate-100 px-1 py-0.5 rounded">events.agent_run</code></p>
            </div>
            <div class="divide-y divide-slate-100">
              ${agents.flatMap(a => a.recentDecisions.map(d => ({ agent: a, ...d }))).slice(0, 12).map(d => `
                <button onclick="app.selectCustomerByName('${escapeHtml(d.customer)}')" class="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center gap-3">
                  <span class="text-base flex-shrink-0">${d.agent.emoji}</span>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm text-slate-700">${escapeHtml(d.action)}</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(d.time)} · ${escapeHtml(d.agent.name)} · <span class="font-medium text-slate-700">${escapeHtml(d.customer)}</span></div>
                  </div>
                  <span class="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold">${escapeHtml(d.outcome)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    },

    _agentCard(a) {
      const color = agentColor[a.color];
      return `
        <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 ${color.bg}">
            <div class="flex items-start justify-between mb-1">
              <div class="flex items-center gap-2">
                <span class="text-xl">${a.emoji}</span>
                <h3 class="text-base font-bold text-slate-900">${escapeHtml(a.name)}</h3>
              </div>
              <span class="text-[10px] px-2 py-1 ${color.bg} ${color.text} border ${color.border} rounded-md font-bold uppercase tracking-wider">${escapeHtml(a.trustLevel)}</span>
            </div>
            <p class="text-[12px] text-slate-600">${escapeHtml(a.description)}</p>
          </div>
          <div class="grid grid-cols-4 gap-2 px-5 py-4 border-b border-slate-100">
            <div><div class="text-[10px] text-slate-500 font-semibold">RUNS TODAY</div><div class="text-lg font-bold text-slate-900">${a.runsToday}</div></div>
            <div><div class="text-[10px] text-slate-500 font-semibold">RUNS WEEK</div><div class="text-lg font-bold text-slate-900">${a.runsWeek}</div></div>
            <div><div class="text-[10px] text-slate-500 font-semibold">ACCEPT RATE</div><div class="text-lg font-bold ${a.acceptanceRate >= 0.9 ? 'text-emerald-600' : 'text-amber-600'}">${Math.round(a.acceptanceRate * 100)}%</div></div>
            <div><div class="text-[10px] text-slate-500 font-semibold">COST TODAY</div><div class="text-lg font-bold text-slate-900 font-mono">${fmtEur(a.costToday)}</div></div>
          </div>
          <div class="px-5 py-3 border-b border-slate-100">
            <div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Recent decisions</div>
            <div class="space-y-2">
              ${a.recentDecisions.slice(0, 3).map(d => `
                <div class="text-[12px]">
                  <div class="text-slate-700">${escapeHtml(d.action)}</div>
                  <div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(d.time)} · ${escapeHtml(d.customer)} · <span class="font-medium">${escapeHtml(d.outcome)}</span></div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="px-5 py-3 bg-slate-50 flex items-center justify-between">
            <span class="text-[11px] text-slate-500">avg conf <span class="font-mono font-semibold text-slate-700">${Math.round(a.avgConfidence * 100)}%</span></span>
            <div class="flex gap-2">
              <button onclick="ui.toast('Trust Ladder editor', 'info', 'Configure per-vendor / per-category rungs')" class="text-xs font-medium text-slate-600 hover:text-slate-900">Configure</button>
              ${a.acceptanceRate >= 0.9 && a.trustLevel.includes('L2') && !a.trustLevel.includes('only') && !a.trustLevel.includes('permanent')
                ? `<button onclick="app.promoteAgent('${a.key}')" class="text-xs font-semibold text-indigo-600 hover:underline">Promote → L3</button>` : ''}
            </div>
          </div>
        </div>
      `;
    },
  };
})();
