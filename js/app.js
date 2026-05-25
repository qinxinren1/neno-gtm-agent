/* ============================================================================
   app.js — Entry point + router + interaction handlers
   Loaded last; assumes helpers, api, state, ui, stages, views are ready.
   ============================================================================ */

(function () {
  const { escapeHtml, fmtEur } = window.helpers;
  const STAGES = api.metadata.stages();
  const RGS_CODES = api.metadata.rgsCodes();
  const BTW_TREATMENTS = api.metadata.btwTreatments();

  window.app = {

    // ─── ROUTER ───────────────────────────────────────────────────────────
    async render() {
      this._renderTopBar();
      if (state.view === 'queue')    await views.myQueue();
      else if (state.view === 'all') await views.allCustomers();
      else if (state.view === 'calendar') await views.calendar();
      else if (state.view === 'agents')   await views.agents();
    },

    switchView(v) {
      state.view = v;
      ui.closeModal(); ui.closePopover();
      this.render();
    },

    async selectCustomer(id) {
      state.selectedId = id;
      state.view = 'queue';
      ui.closeModal(); ui.closePopover();
      await this.render();
      const m = document.getElementById('mainContent'); if (m) m.scrollTop = 0;
    },

    selectCustomerByName(name) {
      const id = Object.entries(api._db.customers).find(([_, c]) => c.name === name)?.[0];
      if (id) this.selectCustomer(id);
    },

    // ─── TOP BAR ──────────────────────────────────────────────────────────
    _renderTopBar() {
      const navBtn = (v, label) => `<a onclick="app.switchView('${v}')" class="px-3 py-1.5 rounded-md ${state.view === v ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'} cursor-pointer text-sm">${label}</a>`;
      const topBar = document.getElementById('topBar');
      topBar.className = "h-14 border-b border-slate-200 bg-white flex items-center px-5 sticky top-0 z-20";
      topBar.innerHTML = `
        <div class="flex items-center gap-2.5">
          <div class="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">A</div>
          <span class="font-bold text-slate-900 tracking-tight">Atlas Ops</span>
          <span class="ml-2 text-[10px] px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md font-semibold uppercase tracking-wider">Demo · synthetic data</span>
        </div>

        <nav class="ml-8 flex items-center gap-1">
          ${navBtn('queue', 'My queue')}
          ${navBtn('all', 'All customers')}
          ${navBtn('calendar', 'Close calendar')}
          ${navBtn('agents', 'Agents')}
        </nav>

        <div class="ml-6 flex items-center gap-3 text-[11px] text-slate-500">
          <span class="flex items-center gap-1.5"><span class="live-dot"></span>Swan</span>
          <span class="flex items-center gap-1.5"><span class="live-dot"></span>Exact <span class="text-slate-400">· 2m</span></span>
          <span class="flex items-center gap-1.5"><span class="live-dot"></span>Mollie</span>
          <span class="flex items-center gap-1.5"><span class="live-dot"></span>HubSpot</span>
        </div>

        <div class="ml-auto flex items-center gap-3">
          <div class="relative">
            <input id="globalSearch" oninput="app.onSearch(this.value)" value="${escapeHtml(state.searchQuery)}" class="w-64 h-8 pl-8 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:border-indigo-300 placeholder-slate-400" placeholder="Search customers…">
            <svg class="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"/></svg>
          </div>
          <button onclick="app.openNotifications()" class="relative w-8 h-8 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-600">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
            <span class="absolute top-0.5 right-0.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
          </button>
          <button onclick="app.openUserMenu()" class="w-8 h-8 rounded-full bg-amber-200 hover:ring-2 hover:ring-amber-300 flex items-center justify-center text-xs font-bold text-amber-800" title="Lieke">L</button>
        </div>
      `;
      // Restore focus on search if user is typing
      const s = document.getElementById('globalSearch');
      if (s && state.searchQuery && document.activeElement?.id !== 'globalSearch') {
        s.focus(); s.setSelectionRange(s.value.length, s.value.length);
      }
    },

    // ─── debounced search (avoid re-render on every keystroke) ────────────
    _searchTimer: null,
    onSearch(value) {
      state.searchQuery = value;
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => this.render(), 200);
    },

    // ═══════════════════════════════════════════════════════════════════════
    // ─── TRANSACTION HANDLERS ─────────────────────────────────────────────
    // ═══════════════════════════════════════════════════════════════════════

    async acceptTx(txId) {
      const tx = (await api.customers.get(state.selectedId)).transactions.find(t => t.id === txId);
      if (!tx) return;
      ui.pulseAndRemove('tx-' + txId, 'pulse-green', async () => {
        try {
          await api.transactions.accept(state.selectedId, txId);
          await this.render();
          ui.toast('Posted to Exact Online', 'success',
            `${tx.suggestion.rgs.split(' — ')[0]} · ${tx.suggestion.btw} · human_decision = accepted`);
          ui.bumpAMC(2);
        } catch (e) { ui.toast('Failed to post', 'error', e.message); }
      });
    },

    async rejectTx(txId) {
      ui.pulseAndRemove('tx-' + txId, 'pulse-rose', async () => {
        try {
          await api.transactions.reject(state.selectedId, txId);
          await this.render();
          ui.toast('Suggestion rejected', 'warn', 'Negative signal · acceptance rate recomputed');
          ui.bumpAMC(1);
        } catch (e) { ui.toast('Failed', 'error', e.message); }
      });
    },

    async openEditTx(txId) {
      const c = await api.customers.get(state.selectedId);
      const tx = c.transactions.find(t => t.id === txId);
      if (!tx) return;
      state._selectedRGS = tx.suggestion.rgs.split(' ')[0];
      ui.openModal(`
        <div class="modal-content bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" onclick="event.stopPropagation()">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Edit categorization</div>
              <h3 class="text-base font-bold text-slate-900 mt-0.5">${escapeHtml(tx.counterparty)} · ${fmtEur(tx.amount)} · ${escapeHtml(tx.date)}</h3>
            </div>
            <button onclick="ui.closeModal()" class="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500">✕</button>
          </div>
          <div class="px-6 py-4 overflow-y-auto">
            <div class="ai-card border border-indigo-200 rounded-lg p-3 mb-4">
              <div class="text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-1">🪄 Agent's original suggestion</div>
              <div class="text-sm text-slate-700">${escapeHtml(tx.suggestion.rgs)} · <span class="font-mono">${escapeHtml(tx.suggestion.btw)}</span> · ${Math.round(tx.suggestion.confidence * 100)}% conf</div>
              <div class="text-[11px] text-slate-500 mt-1">${escapeHtml(tx.suggestion.reasoning)}</div>
            </div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">RGS code</label>
            <input id="rgsSearch" type="text" placeholder="Search RGS codes…" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-md mb-2" oninput="app.filterRGS(this.value, '${txId}')">
            <div id="rgsList" class="max-h-44 overflow-y-auto scrollbar-thin border border-slate-200 rounded-md mb-4">
              ${this._renderRGSOptions('')}
            </div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">BTW treatment</label>
            <select id="btwSelect" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-md mb-4 bg-white">
              ${BTW_TREATMENTS.map(b => `<option value="${b}" ${b === tx.suggestion.btw ? 'selected' : ''}>${b}</option>`).join('')}
            </select>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Reason <span class="text-slate-400 font-normal">(optional · trains future)</span></label>
            <textarea id="reasonField" rows="2" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-md resize-none" placeholder="e.g. customer treats Bol.com IT purchases as software (6300), not office supplies"></textarea>
          </div>
          <div class="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center gap-2">
            <button onclick="app.saveEditTx('${txId}')" class="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Save & post to Exact</button>
            <button onclick="ui.closeModal()" class="px-4 py-2 text-sm font-semibold bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Cancel</button>
            <span class="ml-auto text-[11px] text-slate-500">Logs to events.agent_run.human_decision = edited</span>
          </div>
        </div>
      `);
    },

    _renderRGSOptions(filter) {
      const q = (filter || '').toLowerCase();
      const filtered = RGS_CODES.filter(r => r.code.includes(q) || r.label.toLowerCase().includes(q));
      if (!filtered.length) return '<div class="px-3 py-4 text-center text-xs text-slate-400">No matches</div>';
      return filtered.map(r => `
        <div onclick="state._selectedRGS='${r.code}'; document.querySelectorAll('.rgs-row').forEach(el => el.classList.remove('bg-indigo-50','border-l-indigo-500')); this.classList.add('bg-indigo-50','border-l-indigo-500');" class="rgs-row px-3 py-2 border-l-2 ${r.code === state._selectedRGS ? 'bg-indigo-50 border-l-indigo-500' : 'border-l-transparent'} cursor-pointer hover:bg-slate-50 flex items-center gap-2">
          <span class="font-mono text-xs font-bold text-slate-700">${escapeHtml(r.code)}</span>
          <span class="text-sm text-slate-700">${escapeHtml(r.label)}</span>
        </div>
      `).join('');
    },

    filterRGS(value, txId) {
      document.getElementById('rgsList').innerHTML = this._renderRGSOptions(value);
    },

    async saveEditTx(txId) {
      const newRgs = state._selectedRGS;
      const newBtw = document.getElementById('btwSelect').value;
      const reason = document.getElementById('reasonField').value;
      const rgsLabel = RGS_CODES.find(r => r.code === newRgs)?.label || '';
      try {
        await api.transactions.edit(state.selectedId, txId, { rgsCode: newRgs, rgsLabel, btw: newBtw, reason });
        ui.closeModal();
        ui.toast('Posted to Exact Online (edited)', 'success', `${newRgs} ${rgsLabel} · ${newBtw}${reason ? ' · reason logged' : ''}`);
        await this.render();
        ui.bumpAMC(3);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    // ═══════════════════════════════════════════════════════════════════════
    // ─── TASK / KICKOFF / DOC / RECONCILIATION / CLOSE / VAT / EXPANSION ─
    // ═══════════════════════════════════════════════════════════════════════

    async completeTask(taskId) {
      const c = await api.customers.get(state.selectedId);
      const t = c.openTasks.find(x => x.id === taskId);
      if (!t) return;
      ui.pulseAndRemove('task-' + taskId, 'pulse-green', async () => {
        try {
          await api.tasks.complete(state.selectedId, taskId);
          await this.render();
          ui.toast('Task completed', 'success', t.label.slice(0, 60));
          ui.bumpAMC(1);
        } catch (e) { ui.toast('Failed', 'error', e.message); }
      });
    },

    async completeKickoffItem(itemId) {
      try {
        await api.kickoff.completeItem(state.selectedId, itemId);
        await this.render();
        ui.toast('Prep item completed', 'success');
        ui.bumpAMC(1);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async scheduleKickoff() {
      try {
        const c = await api.kickoff.schedule(state.selectedId);
        await this.render();
        ui.toast('Calendar invite sent', 'success', `45-min kickoff with ${c.name} · Janneke + customer UBO · WhatsApp confirmation requested`);
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async markDocReceived(docId) {
      const c = await api.customers.get(state.selectedId);
      const d = c.docs.find(x => x.id === docId);
      ui.flashRow('doc-' + docId, 'pulse-green');
      try {
        await api.documents.markReceived(state.selectedId, docId);
        setTimeout(() => this.render(), 600);
        ui.toast('Document marked received', 'success', `${d.name} · doc_received event · validated by Lieke`);
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async sendDocReminder(docId) {
      const c = await api.customers.get(state.selectedId);
      const d = c.docs.find(x => x.id === docId);
      try {
        await api.documents.sendReminder(state.selectedId, docId);
        await this.render();
        ui.toast('Reminder sent via WhatsApp', 'info', `${d.name} · drafted by Comms Agent`);
        ui.bumpAMC(1);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async sendAllReminders() {
      try {
        const r = await api.documents.sendAllReminders(state.selectedId);
        await this.render();
        ui.toast(`${r.count} reminders sent`, 'info', 'Comms Agent batched · WhatsApp + email · personalized per customer history');
        ui.bumpAMC(3);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async resolveRecon(exceptionId, optionId, optionLabel) {
      try {
        await api.reconciliation.resolve(state.selectedId, exceptionId, optionId);
        await this.render();
        ui.toast('Exception resolved', 'success', optionLabel + ' · ledger_match_human event logged');
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async resolveCloseItem(itemId, accrue) {
      try {
        await api.close.resolveException(state.selectedId, itemId, accrue);
        await this.render();
        ui.toast('Exception resolved', 'success', accrue ? 'Accrual posted · close unblocked' : 'Skip recorded · close unblocked');
        ui.bumpAMC(4);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async finalizePeriod() {
      try {
        const c = await api.close.finalize(state.selectedId);
        await this.render();
        ui.toast('Period closed', 'success', `${c.closeChecklist.period} · period_closed event · customer notification queued`);
        ui.bumpAMC(5);
      } catch (e) {
        ui.toast('Cannot finalize', 'warn', e.message);
      }
    },

    async resolveVATException(exceptionId) {
      try {
        await api.vat.resolveException(state.selectedId, exceptionId);
        await this.render();
        ui.toast('Exception verified', 'success', 'vat_exception_resolved event · 1 down · review continues');
        ui.bumpAMC(3);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async approveVAT() {
      try {
        const c = await api.vat.approve(state.selectedId);
        await this.render();
        ui.toast('Submitted to Digipoort', 'success', `${c.vatReturn.period} · SBR/XBRL generated · vat_submitted_digipoort event`);
        ui.bumpAMC(6);
      } catch (e) {
        ui.toast('Cannot submit', 'warn', e.message);
      }
    },

    async requestChangesVAT() {
      try {
        await api.vat.requestChanges(state.selectedId);
        ui.toast('Sent back to junior', 'info', 'review_completed_changes event · VAT Agent will redraft');
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async draftExpansion(signalId, signal) {
      try {
        await api.expansion.draft(state.selectedId, signalId);
        ui.toast('Proposal drafted', 'info', `${signal} · Comms Agent + pricing model · in your outbox`);
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async dismissExpansion(signalId) {
      try {
        await api.expansion.dismiss(state.selectedId, signalId);
        await this.render();
        ui.toast('Signal dismissed', 'warn', 'Negative feedback to expansion model');
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async advanceStage() {
      try {
        const c = await api.customers.advanceStage(state.selectedId);
        await this.render();
        ui.toast(`Advanced to ${STAGES[c.stage - 1].full}`, 'success', `workflow_event written · stage ${c.stage}`);
        ui.bumpAMC(3);
      } catch (e) {
        ui.toast('Cannot advance', 'warn', e.message);
      }
    },

    async promoteAgent(key) {
      try {
        const a = await api.agents.promote(key);
        await this.render();
        ui.toast(`${a.name} promoted to L3`, 'success', 'New runs above 90% conf will auto-apply · accountant notified async');
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    // ═══════════════════════════════════════════════════════════════════════
    // ─── MODALS ───────────────────────────────────────────────────────────
    // ═══════════════════════════════════════════════════════════════════════

    async openEventLog(stageId) {
      const c = await api.customers.get(state.selectedId);
      const stage = STAGES[stageId - 1];
      const events = (c.events && c.events[stageId]) || [];
      ui.openModal(`
        <div class="modal-content bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col" onclick="event.stopPropagation()">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Event log · stage ${stageId}</div>
              <h3 class="text-base font-bold text-slate-900 mt-0.5">${escapeHtml(stage.full)} · ${escapeHtml(c.name)}</h3>
            </div>
            <button onclick="ui.closeModal()" class="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500">✕</button>
          </div>
          <div class="px-6 py-4 overflow-y-auto scrollbar-thin flex-1">
            <div class="text-xs text-slate-500 mb-3">All page state derives from these append-only events. Query: <code class="font-mono px-1.5 py-0.5 bg-slate-100 rounded text-[11px]">SELECT * FROM events.workflow_event WHERE customer_id = '${state.selectedId}' AND stage = ${stageId} ORDER BY occurred_at DESC</code></div>
            ${events.length ? `
              <div class="space-y-1.5 font-mono text-[12px]">
                ${events.map((e, i) => `
                  <div class="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex items-start gap-2">
                    <span class="text-slate-400">${String(i+1).padStart(2, '0')}</span>
                    <span class="text-slate-800">${escapeHtml(e)}</span>
                  </div>`).join('')}
              </div>
            ` : `<div class="py-8 text-center text-sm text-slate-400">No events recorded for this stage yet.<br><span class="text-xs">(stage not yet reached for this customer)</span></div>`}
          </div>
          <div class="px-6 py-3 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Event-sourced model · §6.3 of proposal</span>
            <span>7-year audit retention · S3 object lock</span>
          </div>
        </div>
      `);
    },

    async openMessageComposer() {
      const c = await api.customers.get(state.selectedId);
      ui.openModal(`
        <div class="modal-content bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" onclick="event.stopPropagation()">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Message customer · drafting…</div>
              <h3 class="text-base font-bold text-slate-900 mt-0.5">To: ${escapeHtml(c.name)}</h3>
            </div>
            <button onclick="ui.closeModal()" class="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500">✕</button>
          </div>
          <div class="px-6 py-8 text-center text-sm text-slate-500">
            <div class="loading-spinner mx-auto mb-3"></div>
            🪄 Comms Agent drafting… (calling Claude · 800ms simulated)
          </div>
        </div>
      `);
      try {
        const draft = await api.messages.draft(state.selectedId);
        ui.openModal(`
          <div class="modal-content bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" onclick="event.stopPropagation()">
            <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Message customer · drafted by 🤖 Comms Agent</div>
                <h3 class="text-base font-bold text-slate-900 mt-0.5">To: ${escapeHtml(c.name)}</h3>
              </div>
              <button onclick="ui.closeModal()" class="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500">✕</button>
            </div>
            <div class="px-6 py-4 space-y-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Channel</label>
                <div class="flex gap-2">
                  <button onclick="app._pickChannel(this, 'email')" class="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-slate-900 text-white">✉ Email</button>
                  <button onclick="app._pickChannel(this, 'whatsapp')" class="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 text-slate-700">💬 WhatsApp</button>
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
                <input id="msgSubject" type="text" value="${escapeHtml(draft.subject)}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-md">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Body <span class="text-slate-400 font-normal">(NL · learned formal tone for this customer)</span></label>
                <textarea id="msgBody" rows="10" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono text-[13px]">${escapeHtml(draft.body)}</textarea>
              </div>
              <div class="ai-card border border-indigo-200 rounded-lg p-2.5 text-[11px] text-slate-600 flex items-start gap-2">
                <span class="text-base">🪄</span>
                <span>Drafted by <span class="font-semibold text-indigo-700">Comms Agent</span> · only references events present in workflow_event · no hallucinated facts · edit freely before sending</span>
              </div>
            </div>
            <div class="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center gap-2">
              <button onclick="app.sendMessage()" class="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-md hover:bg-indigo-700">Send</button>
              <button onclick="ui.closeModal()" class="px-4 py-2 text-sm font-semibold bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50">Cancel</button>
              <button onclick="app.regenerateDraft()" class="px-3 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md ml-auto">🪄 Regenerate</button>
            </div>
          </div>
        `);
      } catch (e) { ui.toast('Failed to draft', 'error', e.message); }
    },

    _pickChannel(btn, channel) {
      btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('bg-slate-900', 'text-white'));
      btn.classList.add('bg-slate-900', 'text-white');
    },

    async sendMessage() {
      const subject = document.getElementById('msgSubject').value;
      const body = document.getElementById('msgBody').value;
      try {
        await api.messages.send(state.selectedId, { subject, body });
        ui.closeModal();
        ui.toast('Message sent', 'success', 'customer_notified_status event · Comms Agent learns from your edits');
        ui.bumpAMC(2);
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async regenerateDraft() {
      ui.toast('Regenerating with Claude', 'info', 'Pulling latest events + tone profile · ~1.2s');
      try {
        const newBody = await api.messages.regenerate(state.selectedId);
        const el = document.getElementById('msgBody');
        if (el) el.value = newBody;
      } catch (e) { ui.toast('Failed', 'error', e.message); }
    },

    async openHealthDrivers() {
      const c = await api.customers.get(state.selectedId);
      ui.openModal(`
        <div class="modal-content bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col" onclick="event.stopPropagation()">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Health score breakdown</div>
              <h3 class="text-base font-bold text-slate-900 mt-0.5">${escapeHtml(c.name)} · ${c.healthScore}/100</h3>
            </div>
            <button onclick="ui.closeModal()" class="w-7 h-7 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-500">✕</button>
          </div>
          <div class="px-6 py-4 space-y-3">
            ${c.healthDrivers.map(d => {
              const contribution = (d.score * d.weight / 100).toFixed(1);
              const barColor = d.score >= 80 ? 'bg-emerald-500' : d.score >= 60 ? 'bg-amber-500' : 'bg-rose-500';
              return `
                <div>
                  <div class="flex items-baseline justify-between mb-1">
                    <span class="text-sm font-medium text-slate-700">${escapeHtml(d.name)}</span>
                    <span class="text-xs text-slate-500"><span class="font-mono font-semibold text-slate-700">${d.score}</span> × ${d.weight}% = <span class="font-mono font-semibold text-slate-700">${contribution} pts</span></span>
                  </div>
                  <div class="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div class="h-full ${barColor}" style="width: ${d.score}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
            <div class="border-t border-slate-100 pt-3 mt-3 text-[11px] text-slate-500">
              Score is recomputed nightly · §9 of proposal · workflow timeliness weighted heaviest because it's the most controllable lever
            </div>
          </div>
        </div>
      `);
    },

    async openNotifications() {
      const notifs = await api.notifications.list();
      ui.openPopover(`
        <div class="pop-in absolute top-14 right-16 bg-white border border-slate-200 rounded-xl shadow-2xl w-[380px] max-h-[500px] flex flex-col" onclick="event.stopPropagation()">
          <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900">Agent activity feed</h3>
            <span class="text-[10px] text-slate-500">${notifs.length} in last 4h</span>
          </div>
          <div class="overflow-y-auto scrollbar-thin flex-1 divide-y divide-slate-100">
            ${notifs.map(n => `
              <button onclick="ui.closePopover(); app.selectCustomerByName('${escapeHtml(n.customer)}')" class="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-3 ${n.urgent ? 'bg-rose-50/40' : ''}">
                <span class="text-base mt-0.5">${n.icon}</span>
                <div class="flex-1 min-w-0">
                  <div class="text-[13px] text-slate-700 leading-snug">${escapeHtml(n.text)}</div>
                  <div class="text-[11px] text-slate-500 mt-1 flex items-center gap-2"><span class="font-medium">${escapeHtml(n.customer)}</span> · ${escapeHtml(n.time)}</div>
                </div>
                ${n.urgent ? '<span class="text-[9px] font-bold px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded uppercase">Urgent</span>' : ''}
              </button>
            `).join('')}
          </div>
          <div class="px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Cross-customer agent firehose</span>
            <button onclick="ui.closePopover(); app.switchView('agents')" class="text-indigo-600 font-medium hover:underline">View agents →</button>
          </div>
        </div>
      `);
    },

    openUserMenu() {
      ui.openPopover(`
        <div class="pop-in absolute top-14 right-4 bg-white border border-slate-200 rounded-xl shadow-2xl w-56 py-1.5" onclick="event.stopPropagation()">
          <div class="px-3 py-2 border-b border-slate-100">
            <div class="text-sm font-semibold text-slate-900">Lieke van der Berg</div>
            <div class="text-[11px] text-slate-500">Senior accountant · NL VAT certified</div>
          </div>
          <button onclick="ui.closePopover(); ui.toast('Profile would open', 'info')" class="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700">Profile & preferences</button>
          <button onclick="ui.closePopover(); ui.toast('Trust Ladder settings', 'info', 'Configure agent rungs per workflow')" class="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700">Trust Ladder settings</button>
          <button onclick="ui.closePopover(); ui.toast('Notifications', 'info', 'Slack + email + in-app')" class="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700">Notification settings</button>
          <div class="border-t border-slate-100 mt-1 pt-1">
            <button onclick="ui.closePopover(); ui.toast('Goodbye 👋', 'info')" class="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 text-slate-700">Sign out</button>
          </div>
        </div>
      `);
    },
  };

  // ─── BOOT ─────────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', async () => {
    await app.render();
    setTimeout(() => {
      ui.toast('Good morning, Lieke', 'info', '7 customers in your queue · 1 red · 47 min of work today');
    }, 600);
  });
})();
