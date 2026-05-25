/* ============================================================================
   api.js — Mock backend for Atlas Ops
   ----------------------------------------------------------------------------
   This file is the "backend" of the demo. It exposes a REST-like API surface
   on `window.api`, with Promise-based methods and simulated network latency.

   In a real deployment, this file would be replaced by a thin client wrapper
   around fetch() calls to a real backend — the API surface stays the same.

   Every call is logged to the DevTools console so you can see what's happening.
   ============================================================================ */

(function () {
  'use strict';

  // ─────────────────────────────────────────────────────────────────────────
  // The 9-stage workflow (single source of truth)
  // ─────────────────────────────────────────────────────────────────────────
  const STAGES = [
    { id: 1, short: 'Onboard', full: 'Onboarding' },
    { id: 2, short: 'Docs',    full: 'Doc collection' },
    { id: 3, short: 'Categ.',  full: 'Categorization' },
    { id: 4, short: 'Recon.',  full: 'Reconciliation' },
    { id: 5, short: 'Close',   full: 'Month-end close' },
    { id: 6, short: 'VAT',     full: 'VAT preparation' },
    { id: 7, short: 'Review',  full: 'Review & approval' },
    { id: 8, short: 'Filing',  full: 'Filing' },
    { id: 9, short: 'Notify',  full: 'Customer notification' },
  ];

  // ─────────────────────────────────────────────────────────────────────────
  // The in-memory database
  // ─────────────────────────────────────────────────────────────────────────
  const db = {
    customers: {

      'verbeek-it': {
        id: 'verbeek-it', name: 'Verbeek IT B.V.', industry: 'IT consulting · Eindhoven',
        tier: 'Pro', owner: 'Janneke', services: ['Bookkeeping', 'VAT'],
        mrr: 320, stage: 1,
        healthScore: 65, healthTrend: 0, risk: 'amber', slaNote: 'Kickoff to schedule',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 70, weight: 30 },
          { name: 'Document hygiene',    score: 50, weight: 20 },
          { name: 'Transaction health',  score: 60, weight: 20 },
          { name: 'Payment behavior',    score: 80, weight: 15 },
          { name: 'Product engagement',  score: 70, weight: 10 },
          { name: 'NPS / sentiment',     score: 0,  weight: 5 },
        ],
        kickoff: {
          contractSigned: '2 days ago',
          prep: [
            { id: 'k1', name: 'Auto-fetch KvK extract', status: 'done', detail: 'Pulled from kvk.nl · founded 2019 · 4 employees · SBI 6202', agent: 'Onboarding Agent' },
            { id: 'k2', name: 'Identify prior accountant for data migration', status: 'done', detail: 'Customer indicated "Tellow" via app intake · API export possible', agent: 'Onboarding Agent' },
            { id: 'k3', name: 'Generate doc request list (NL Bookkeeping + VAT)', status: 'auto', detail: '11 items queued · ready to send post-kickoff', agent: 'Onboarding Agent' },
            { id: 'k4', name: 'Schedule 45-min kickoff call', status: 'pending', primary: true },
            { id: 'k5', name: 'Confirm services bundle with customer', status: 'pending' },
          ],
        },
        openTasks: [
          { id: 't1', label: 'Schedule kickoff call with M. Verbeek', due: 'Today', urgent: true, source: 'Onboarding Agent' },
        ],
        transactions: [], docs: [],
        activity: [
          { time: '08:42', text: 'Onboarding Agent generated doc checklist (11 items, Pro tier)', icon: '🤖' },
          { time: 'Yesterday', text: 'Auto-fetched KvK extract · prior accountant identified as Tellow', icon: '🤖' },
          { time: '2 days ago', text: 'Contract signed · Pro plan · monthly €320', icon: '✓' },
        ],
        events: {
          1: ['customer_created (2d ago)', 'contract_signed (2d ago)', 'services_confirmed_intake (2d ago)', 'kvk_fetched (1d ago)', 'prior_accountant_identified (1d ago)', 'doc_checklist_generated (today 08:42)'],
        },
      },

      'bakker-tulpen': {
        id: 'bakker-tulpen', name: 'Bakker Tulpen B.V.', industry: 'Floriculture · Aalsmeer',
        tier: 'Starter', owner: 'Lieke', services: ['Bookkeeping'],
        mrr: 145, stage: 2,
        healthScore: 42, healthTrend: -8, risk: 'red', slaNote: 'Overdue 6 days',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 28, weight: 30 },
          { name: 'Document hygiene',    score: 35, weight: 20 },
          { name: 'Transaction health',  score: 65, weight: 20 },
          { name: 'Payment behavior',    score: 70, weight: 15 },
          { name: 'Product engagement',  score: 40, weight: 10 },
          { name: 'NPS / sentiment',     score: 0,  weight: 5 },
        ],
        docs: [
          { id: 'd1', name: 'KvK uittreksel', type: 'Identity', status: 'received', requestedDays: 12, receivedDays: 12 },
          { id: 'd2', name: 'Contract signed', type: 'Legal', status: 'received', requestedDays: 12, receivedDays: 12 },
          { id: 'd3', name: 'ID UBO (M. Bakker)', type: 'Identity', status: 'received', requestedDays: 10, receivedDays: 10 },
          { id: 'd4', name: 'Bank mandate', type: 'Banking', status: 'reminded', requestedDays: 6, reminders: 2, lastReminder: '2 days ago', agent: 'Comms Agent' },
          { id: 'd5', name: 'Prior year financials (2024)', type: 'Financial', status: 'reminded', requestedDays: 6, reminders: 3, lastReminder: 'today 06:00', agent: 'Comms Agent' },
          { id: 'd6', name: 'Opening balance', type: 'Financial', status: 'pending', requestedDays: 6 },
          { id: 'd7', name: 'Vendor master list', type: 'Operational', status: 'pending', requestedDays: 6 },
          { id: 'd8', name: 'Q4 2025 invoices (batch)', type: 'Operational', status: 'pending', requestedDays: 4 },
        ],
        openTasks: [
          { id: 't1', label: 'Document collection — 6 days overdue', due: 'OVERDUE', urgent: true, source: 'Onboarding Agent' },
          { id: 't2', label: 'Phone customer about missing docs', due: 'Today', source: 'Manual' },
          { id: 't3', label: 'Verify UBO documents', due: 'Tomorrow', source: 'Onboarding Agent' },
        ],
        transactions: [],
        activity: [
          { time: 'Today 06:00', text: 'Comms Agent sent doc-request reminder #3', icon: '🤖' },
          { time: '6 days ago', text: 'Onboarding Agent created doc checklist (8 items)', icon: '🤖' },
          { time: '10 days ago', text: 'Kickoff call completed', icon: '✓' },
          { time: '12 days ago', text: 'Contract signed · Starter plan', icon: '✓' },
        ],
        events: {
          1: ['contract_signed (12d ago)', 'kickoff_completed (10d ago)'],
          2: ['doc_checklist_generated by Onboarding Agent (8d ago)', 'doc_requested × 8 (6d ago)', 'doc_received × 3 (6–10d ago)', 'doc_reminder_sent × 3 (last 3d)'],
        },
      },

      'de-vries': {
        id: 'de-vries', name: 'De Vries Consultancy B.V.', industry: 'Strategy consulting · Amsterdam',
        tier: 'Pro', owner: 'Lieke', services: ['Bookkeeping', 'Banking'],
        mrr: 380, stage: 3,
        healthScore: 71, healthTrend: -4, risk: 'amber', slaNote: 'On track',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 78, weight: 30 },
          { name: 'Document hygiene',    score: 90, weight: 20 },
          { name: 'Transaction health',  score: 62, weight: 20 },
          { name: 'Payment behavior',    score: 80, weight: 15 },
          { name: 'Product engagement',  score: 55, weight: 10 },
          { name: 'NPS / sentiment',     score: 70, weight: 5 },
        ],
        transactions: [
          { id: 'tx1', amount: 847.50, counterparty: 'Bol.com Retail B.V.', description: 'IBAN NL12RABO… · REF: office chair + printer', date: '11 Mar', suggestion: { rgs: '6400 — Kantoorbenodigdheden', btw: 'BTW_21', confidence: 0.92, level: 'L3', reasoning: 'Matches 14 prior postings with Bol.com — all to 6400 at BTW 21%. Above auto-threshold.' }, status: 'auto' },
          { id: 'tx2', amount: 2400.00, counterparty: 'Microsoft Ireland Operations Ltd.', description: 'Azure subscription — March invoice', date: '10 Mar', suggestion: { rgs: '6300 — Software & abonnementen', btw: 'REVERSE_CHARGE', confidence: 0.88, level: 'L2', reasoning: 'EU B2B SaaS supplier (IE). Reverse charge applies. Customer VAT-ID NL859284756B01 on file.' }, status: 'pending' },
          { id: 'tx3', amount: 145.00, counterparty: 'Albert Heijn 1023', description: 'POS · app note: "lunch w/ client De Bruin"', date: '10 Mar', suggestion: { rgs: '4310 — Representatiekosten', btw: 'BTW_9', confidence: 0.79, level: 'L2', reasoning: 'App note mentions client name — possible representation cost. Below auto-threshold; needs human.' }, status: 'pending' },
          { id: 'tx4', amount: 12400.00, counterparty: 'Schmidt Beteiligungen GmbH (DE)', description: 'IBAN DE89370400… · REF: "Beratung Q1"', date: '09 Mar', suggestion: { rgs: '4100 — Inkopen diensten', btw: 'ICP_CANDIDATE', confidence: 0.41, level: 'L2', reasoning: '⚠ Anomaly: new counterparty, no prior history; amount > 2σ above customer mean. Possible intra-community service (ICP) — must verify counterparty VAT-ID before posting.', flagged: true }, status: 'pending' },
          { id: 'tx5', amount: 68.50, counterparty: 'NS Reizigers', description: 'OV-chipkaart oplaadbeurt', date: '09 Mar', suggestion: { rgs: '4710 — Reiskosten OV', btw: 'BTW_9', confidence: 0.96, level: 'L3', reasoning: 'Recurring vendor (NS) — 47 prior matches at this category.' }, status: 'auto' },
          { id: 'tx6', amount: 3200.00, counterparty: 'Salaris uitbetaling — M. de Vries', description: 'Maandelijkse loonbetaling', date: '08 Mar', suggestion: { rgs: '4000 — Loonkosten', btw: 'OUT_OF_SCOPE', confidence: 0.99, level: 'L3', reasoning: 'Matches Loonjournaalpost from payroll module.' }, status: 'auto' },
        ],
        openTasks: [
          { id: 't1', label: 'Confirm 3 missing Dec invoices with customer', due: 'Today', urgent: true, source: 'Onboarding Agent' },
          { id: 't2', label: 'Verify VAT-ID of new vendor Schmidt GmbH', due: 'Today', source: 'Categorization Agent' },
          { id: 't3', label: 'Q1 payroll reconciliation', due: 'Tomorrow', source: 'Close Agent' },
        ],
        docs: [],
        activity: [
          { time: '09:42', text: 'Categorization Agent processed 24 transactions · 18 auto · 6 in queue', icon: '🤖' },
          { time: '08:17', text: 'Customer uploaded 4 documents (Dec invoices)', icon: '✉' },
          { time: 'Yesterday', text: 'Comms Agent sent Q1 status update to customer', icon: '✉' },
          { time: '2 days ago', text: 'February reconciliation completed (Swan ↔ Exact)', icon: '✓' },
        ],
        events: {
          3: ['bank_tx_received × 24 (today)', 'tx_categorized_auto × 18 (today 09:42)', 'tx_categorized_pending × 6 (today 09:42)', 'agent_run × 24 (today, Categorization)'],
        },
      },

      'hoogeveen-logistics': {
        id: 'hoogeveen-logistics', name: 'Hoogeveen Logistics V.O.F.', industry: 'Logistics · Groningen',
        tier: 'Pro', owner: 'Lieke', services: ['Bookkeeping', 'Banking'],
        mrr: 410, stage: 4,
        healthScore: 78, healthTrend: 1, risk: 'amber', slaNote: 'Reconciling',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 85, weight: 30 },
          { name: 'Document hygiene',    score: 88, weight: 20 },
          { name: 'Transaction health',  score: 72, weight: 20 },
          { name: 'Payment behavior',    score: 78, weight: 15 },
          { name: 'Product engagement',  score: 75, weight: 10 },
          { name: 'NPS / sentiment',     score: 60, weight: 5 },
        ],
        reconciliation: {
          period: 'March 1–11', matched: 142, total: 145,
          exceptions: [
            { id: 'r1', kind: 'unmatched_bank', source: 'Swan', date: 'Mar 8', amount: -520.00, counterparty: 'AH To Go Centraal',
              options: [
                { id: 'o1', label: 'Create new cash purchase · 4310 Reiskosten · BTW_9', primary: true, agent: true, confidence: 0.74 },
                { id: 'o2', label: 'Match to ledger entry #4421 (€520.00 to AH, posted Mar 6)' },
                { id: 'o3', label: 'Skip — flag for next period' },
              ]
            },
            { id: 'r2', kind: 'unmatched_ledger', source: 'Exact', date: 'Mar 6', amount: 1200.00, counterparty: 'Klant betaling Q1',
              options: [
                { id: 'o1', label: 'Wait for Mollie payout (expected Mar 12, €1200)', primary: true, agent: true, confidence: 0.91 },
                { id: 'o2', label: 'Reverse posting · likely double-counted' },
                { id: 'o3', label: 'Skip — flag for next period' },
              ]
            },
            { id: 'r3', kind: 'amount_mismatch', source: 'Swan ↔ Exact', date: 'Mar 11', amount: 847.50, counterparty: 'Bol.com Retail',
              detail: 'Swan: €847.50 vs Exact: €850.00 (diff €2.50)',
              options: [
                { id: 'o1', label: 'Accept as match · post €2.50 rounding diff', primary: true, agent: true, confidence: 0.83 },
                { id: 'o2', label: 'Force unmatched · escalate to senior' },
              ]
            },
          ],
        },
        openTasks: [
          { id: 't1', label: 'Resolve 3 reconciliation exceptions', due: 'Today', source: 'Categorization Agent', urgent: true },
        ],
        transactions: [], docs: [],
        activity: [
          { time: '11:20', text: 'Auto-matched 142 of 145 transactions · 3 exceptions queued', icon: '🤖' },
          { time: 'Yesterday', text: 'Categorization completed for March 1–10 · 91% auto-accept rate', icon: '✓' },
        ],
        events: {
          4: ['ledger_match_auto × 142 (today 11:20)', 'unmatched_flagged × 3 (today 11:20)'],
        },
      },

      'amsterdam-cafe': {
        id: 'amsterdam-cafe', name: 'Amsterdam Café Group B.V.', industry: 'Hospitality · 3 locations',
        tier: 'Pro', owner: 'Janneke', services: ['Bookkeeping', 'Banking', 'Payroll'],
        mrr: 540, stage: 5,
        healthScore: 88, healthTrend: 2, risk: 'green', slaNote: 'Close in 3 days',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 95, weight: 30 },
          { name: 'Document hygiene',    score: 92, weight: 20 },
          { name: 'Transaction health',  score: 88, weight: 20 },
          { name: 'Payment behavior',    score: 85, weight: 15 },
          { name: 'Product engagement',  score: 82, weight: 10 },
          { name: 'NPS / sentiment',     score: 80, weight: 5 },
        ],
        closeChecklist: {
          period: 'February 2026',
          items: [
            { id: 'c1', name: 'Bank reconciliation — Swan', status: 'passed', detail: '847 of 847 transactions matched · 0 unmatched' },
            { id: 'c2', name: 'Bank reconciliation — Mollie', status: 'passed', detail: '47 payouts reconciled · €18,420.50' },
            { id: 'c3', name: 'Accounts receivable aging', status: 'passed', detail: '€2,140 in 0–30 · €0 in 30+' },
            { id: 'c4', name: 'Accounts payable aging', status: 'passed', detail: '€8,420 due in 0–30 · all on terms' },
            { id: 'c5', name: 'Recurring accruals (rent, utilities)', status: 'passed', detail: '6 recurring accruals posted automatically' },
            { id: 'c6', name: 'Depreciation — POS terminals', status: 'passed', detail: '€420/mo · auto-posted' },
            { id: 'c7', name: 'Payroll posting (18 employees)', status: 'passed', detail: '€42,180 gross · €36,890 net' },
            { id: 'c8', name: 'Inter-location eliminations', status: 'passed', detail: '3 inter-co transfers eliminated · €0 net' },
            { id: 'c9', name: 'Trial balance check', status: 'passed', detail: 'Debits = Credits · ✓' },
            { id: 'c10', name: 'One-off vendor "TopChef Catering"', status: 'review', detail: 'New supplier · €4,200 invoice received post-cutoff. Possible Feb accrual.', urgent: true },
          ],
        },
        openTasks: [
          { id: 't1', label: 'Review Feb close packet · 1 exception', due: 'Today', source: 'Close Agent', urgent: true },
        ],
        transactions: [], docs: [],
        activity: [
          { time: '07:30', text: 'Close Agent generated Feb checklist · 9/10 auto-passed', icon: '🤖' },
          { time: 'Yesterday', text: 'Mollie payouts reconciled · 47 transactions', icon: '✓' },
        ],
        events: {
          5: ['close_period_opened (3d ago)', 'close_checklist_generated by Close Agent (today 07:30)', 'close_exception_raised × 1 (today)'],
        },
      },

      'techflow': {
        id: 'techflow', name: 'TechFlow Studio', industry: 'Software dev · Utrecht',
        tier: 'Pro', owner: 'Lieke', services: ['Bookkeeping', 'VAT'],
        mrr: 290, stage: 7,
        healthScore: 75, healthTrend: 0, risk: 'amber', slaNote: 'VAT due in 4 days',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 80, weight: 30 },
          { name: 'Document hygiene',    score: 85, weight: 20 },
          { name: 'Transaction health',  score: 70, weight: 20 },
          { name: 'Payment behavior',    score: 75, weight: 15 },
          { name: 'Product engagement',  score: 60, weight: 10 },
          { name: 'NPS / sentiment',     score: 60, weight: 5 },
        ],
        vatReturn: {
          period: 'Q1 2026',
          lineItems: [
            { code: '1a', label: 'Omzet binnenland (BTW 21%)',       amount: 142300.00,  vat: 29883.00 },
            { code: '1b', label: 'Omzet binnenland (BTW 9%)',        amount: 0,          vat: 0 },
            { code: '3a', label: 'Omzet 0% / niet bij u belast',     amount: 4200.00,    vat: 0 },
            { code: '3b', label: 'ICP — leveringen naar EU',         amount: 14200.00,   vat: 0 },
            { code: '4a', label: 'Aankopen waarover BTW verlegd',    amount: 12400.00,   vat: 2604.00 },
            { code: '5b', label: 'Voorbelasting (te vorderen)',      amount: 0,          vat: -7784.00 },
          ],
          netDue: 24703.00,
          exceptions: [
            { id: 'e1', severity: 'medium', text: 'Vehicle BTW correction (€420)', detail: 'Auto-suggested at standard 21%. Verify private-use kilometers in customer\'s logbook before locking.' },
            { id: 'e2', severity: 'high', text: 'New EU supplier Schmidt GmbH (€4,200) not yet on ICP opgaaf', detail: 'Counterparty VAT-ID DE… verified via VIES. Add to ICP statement before submission.' },
          ],
          trustLadder: 'L2 only · senior accountant sign-off required before Digipoort submission',
        },
        openTasks: [
          { id: 't1', label: 'Senior review: Q1 2026 BTW return', due: 'Today', urgent: true, source: 'VAT Agent' },
        ],
        transactions: [], docs: [],
        activity: [
          { time: 'Today 06:00', text: 'VAT Agent drafted Q1 2026 BTW return · 2 exceptions flagged', icon: '🤖' },
          { time: 'Yesterday', text: 'February closed · senior accountant signed off', icon: '✓' },
        ],
        events: {
          6: ['vat_period_opened (5d ago)', 'vat_drafted by VAT Agent (today 06:00)', 'vat_exception_raised × 2'],
          7: ['review_requested (today 06:05) · awaiting senior accountant'],
        },
      },

      'janssen-arch': {
        id: 'janssen-arch', name: 'Janssen Architecten V.O.F.', industry: 'Architecture · Rotterdam',
        tier: 'Starter', owner: 'Janneke', services: ['Bookkeeping'],
        mrr: 165, stage: 9,
        healthScore: 92, healthTrend: 3, risk: 'green', slaNote: 'All clear',
        healthDrivers: [
          { name: 'Workflow timeliness', score: 100, weight: 30 },
          { name: 'Document hygiene',    score: 95,  weight: 20 },
          { name: 'Transaction health',  score: 90,  weight: 20 },
          { name: 'Payment behavior',    score: 88,  weight: 15 },
          { name: 'Product engagement',  score: 85,  weight: 10 },
          { name: 'NPS / sentiment',     score: 90,  weight: 5 },
        ],
        commsLog: [
          { time: 'Today 08:00', channel: 'email', subject: 'Feb 2026 closed — your numbers are ready', status: 'opened', drafted: 'Comms Agent' },
          { time: '4 days ago',  channel: 'email', subject: 'Q1 BTW filed · confirmation #NL-2026Q1-1842', status: 'opened', drafted: 'Comms Agent' },
          { time: '12 days ago', channel: 'whatsapp', subject: 'Quick check — got your January receipt batch ✓', status: 'replied', drafted: 'Comms Agent' },
        ],
        expansionSignals: [
          { id: 'x1', signal: 'Banking attach', evidence: '47 external bank transactions/mo across 2 banks. Consolidating to Swan would auto-reconcile and cut ~40 min/mo of accountant time.', confidence: 0.91, draftedBy: 'Categorization Agent' },
          { id: 'x2', signal: 'Cards', evidence: 'Owner asked in support (8d ago): "is there a way to track team expenses without forwarding receipts to me?" Cards module is direct answer.', confidence: 0.84, draftedBy: 'Comms Agent (sentiment)' },
        ],
        openTasks: [], transactions: [], docs: [],
        activity: [
          { time: 'Today 08:00', text: 'Comms Agent sent monthly summary · opened', icon: '✉' },
          { time: 'Yesterday', text: 'February closed · 0 exceptions', icon: '✓' },
          { time: '4 days ago', text: 'Q1 VAT filed and acknowledged by Belastingdienst', icon: '✓' },
        ],
        events: {
          8: ['vat_submitted_digipoort (4d ago)', 'vat_acknowledged (4d ago)', 'vat_filed (4d ago)'],
          9: ['customer_notified_complete (today 08:00)', 'customer_email_opened (today 08:14)'],
        },
      },
    },

    queueOrder: ['bakker-tulpen', 'verbeek-it', 'de-vries', 'hoogeveen-logistics', 'techflow', 'amsterdam-cafe', 'janssen-arch'],

    agents: {
      onboarding: {
        name: 'Onboarding Agent', emoji: '🌱', color: 'emerald',
        description: 'Generates task lists, requests documents, tracks completion',
        runsToday: 8, runsWeek: 47, acceptanceRate: 0.94, costToday: 1.20, costWeek: 7.40,
        trustLevel: 'L3', avgConfidence: 0.91,
        recentDecisions: [
          { time: '08:42', customer: 'Verbeek IT B.V.', action: 'Generated doc checklist (11 items, NL Bookkeeping + VAT)', outcome: 'pending review' },
          { time: 'Yesterday', customer: 'Bakker Tulpen B.V.', action: 'Triggered reminder #3 for prior-year financials', outcome: 'auto · L3' },
          { time: '2 days ago', customer: 'Bakker Tulpen B.V.', action: 'Escalated to Lieke · 5 docs missing > 5d', outcome: 'accepted' },
        ],
      },
      categorization: {
        name: 'Categorization Agent', emoji: '🪄', color: 'indigo',
        description: 'Suggests RGS code + BTW for each transaction',
        runsToday: 47, runsWeek: 312, acceptanceRate: 0.91, costToday: 8.40, costWeek: 58.60,
        trustLevel: 'L3 (per vendor)', avgConfidence: 0.87,
        recentDecisions: [
          { time: '11:20', customer: 'Hoogeveen Logistics V.O.F.', action: 'Auto-matched 142 / 145 reconciliation entries', outcome: 'auto · L3' },
          { time: '09:42', customer: 'De Vries Consultancy B.V.', action: 'Categorized 24 txs · 18 auto · 6 queued', outcome: 'mixed' },
          { time: '09:42', customer: 'De Vries Consultancy B.V.', action: 'Schmidt GmbH €12,400 flagged anomaly (ICP, no history)', outcome: 'pending L2 · forced' },
        ],
      },
      close: {
        name: 'Close Agent', emoji: '📊', color: 'amber',
        description: 'Builds month-end checklists, detects missing reconciliations, suggests accruals',
        runsToday: 1, runsWeek: 3, acceptanceRate: 0.96, costToday: 0.40, costWeek: 1.20,
        trustLevel: 'L2 (close never auto-finalizes)', avgConfidence: 0.93,
        recentDecisions: [
          { time: '07:30', customer: 'Amsterdam Café Group B.V.', action: 'Feb close checklist · 9 of 10 auto-passed', outcome: '1 exception flagged' },
          { time: '6 days ago', customer: 'TechFlow Studio', action: 'Feb close · finalized after senior review', outcome: 'closed' },
        ],
      },
      vat: {
        name: 'VAT Agent', emoji: '📋', color: 'rose',
        description: 'Drafts BTW returns, exception-checks against NL VAT pitfalls (ICP, KOR, private-use car…)',
        runsToday: 1, runsWeek: 1, acceptanceRate: 1.00, costToday: 0.85, costWeek: 0.85,
        trustLevel: 'L2 only · permanent', avgConfidence: 0.94,
        recentDecisions: [
          { time: 'Today 06:00', customer: 'TechFlow Studio', action: 'Drafted Q1 2026 BTW · €24,703 net · 2 exceptions', outcome: 'awaiting senior' },
          { time: '4 days ago', customer: 'Janssen Architecten', action: 'Drafted Q1 2026 BTW · €4,210 net · 0 exceptions', outcome: 'approved & filed' },
        ],
      },
      comms: {
        name: 'Comms Agent', emoji: '✉', color: 'sky',
        description: 'Drafts status updates, doc requests, close summaries · learns customer tone',
        runsToday: 6, runsWeek: 38, acceptanceRate: 0.97, costToday: 0.95, costWeek: 4.80,
        trustLevel: 'L3 (status) · L2 (financial)', avgConfidence: 0.92,
        recentDecisions: [
          { time: 'Today 08:00', customer: 'Janssen Architecten', action: 'Sent Feb close summary (NL · formal tone)', outcome: 'auto · opened in 14m' },
          { time: 'Today 06:00', customer: 'Bakker Tulpen B.V.', action: 'Sent doc reminder #3 (WhatsApp + email)', outcome: 'auto · L3' },
          { time: 'Yesterday', customer: 'De Vries Consultancy B.V.', action: 'Drafted Q1 status update', outcome: 'edited by Lieke before send' },
        ],
      },
    },

    notifications: [
      { id: 'n1', time: 'now', icon: '🪄', text: 'Categorization Agent flagged Schmidt GmbH €12,400 as ICP candidate', customer: 'De Vries Consultancy B.V.', urgent: true },
      { id: 'n2', time: '8m', icon: '🤖', text: 'Onboarding Agent generated checklist for new customer', customer: 'Verbeek IT B.V.' },
      { id: 'n3', time: '40m', icon: '📊', text: 'Close Agent finished Feb checklist · 1 exception', customer: 'Amsterdam Café Group B.V.' },
      { id: 'n4', time: '2h', icon: '📋', text: 'VAT Agent drafted Q1 return · 2 exceptions need review', customer: 'TechFlow Studio' },
      { id: 'n5', time: '4h', icon: '✉', text: 'Comms Agent sent doc reminder #3', customer: 'Bakker Tulpen B.V.' },
    ],

    rgsCodes: [
      { code: '4000', label: 'Loonkosten' },
      { code: '4100', label: 'Inkopen diensten' },
      { code: '4310', label: 'Representatiekosten' },
      { code: '4710', label: 'Reiskosten OV' },
      { code: '4720', label: 'Reiskosten auto' },
      { code: '6300', label: 'Software & abonnementen' },
      { code: '6400', label: 'Kantoorbenodigdheden' },
      { code: '7000', label: 'Omzet' },
      { code: '7100', label: 'Omzet ICP' },
      { code: '8000', label: 'Diverse baten' },
    ],

    btwTreatments: ['BTW_21', 'BTW_9', 'BTW_0', 'REVERSE_CHARGE', 'ICP', 'OUT_OF_SCOPE', 'KOR_EXEMPT'],
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Utility: simulate network delay
  // ─────────────────────────────────────────────────────────────────────────
  function delay(ms = null) {
    const wait = ms != null ? ms : 50 + Math.random() * 80;
    return new Promise(r => setTimeout(r, wait));
  }

  // Log API call to console with HTTP-method-style coloring
  function log(method, path, payload) {
    const colors = { GET: '#6366f1', POST: '#10b981', PATCH: '#f59e0b', DELETE: '#ef4444' };
    const bg = colors[method] || '#64748b';
    if (payload !== undefined) {
      console.log(`%c${method}%c ${path}`, `background:${bg};color:white;padding:1px 5px;border-radius:3px;font-weight:600;font-size:10px`, 'color:#475569;font-family:monospace', payload);
    } else {
      console.log(`%c${method}%c ${path}`, `background:${bg};color:white;padding:1px 5px;border-radius:3px;font-weight:600;font-size:10px`, 'color:#475569;font-family:monospace');
    }
  }

  // Log a conceptual event being written to events.workflow_event
  function emitEvent(eventType, customerId, payload = {}) {
    console.log(`%c→ events.workflow_event%c { event_type: '${eventType}', customer_id: '${customerId}'${Object.keys(payload).length ? ', payload: ' + JSON.stringify(payload) : ''} }`,
      'color:#4338ca;font-weight:600;font-size:10px', 'color:#64748b;font-family:monospace;font-size:10px');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // The public API surface
  // ─────────────────────────────────────────────────────────────────────────
  window.api = {

    // ─── metadata
    metadata: {
      stages() { return STAGES; },
      rgsCodes() { return db.rgsCodes; },
      btwTreatments() { return db.btwTreatments; },
    },

    // ─── customers
    customers: {
      async list(filters = {}) {
        await delay();
        log('GET', '/customers', filters);
        let ids = [...db.queueOrder];
        if (filters.risk) ids = ids.filter(id => db.customers[id].risk === filters.risk);
        if (filters.search) {
          const q = filters.search.toLowerCase();
          ids = ids.filter(id => {
            const c = db.customers[id];
            return c.name.toLowerCase().includes(q)
                || c.industry.toLowerCase().includes(q)
                || c.owner.toLowerCase().includes(q);
          });
        }
        return ids.map(id => db.customers[id]);
      },

      async get(id) {
        await delay();
        log('GET', `/customers/${id}`);
        return db.customers[id];
      },

      async advanceStage(id) {
        await delay(150);
        const c = db.customers[id];
        if (!c) throw new Error('Customer not found');
        if (c.stage >= 9) throw new Error('Already at final stage');
        c.stage += 1;
        log('POST', `/customers/${id}/advance`, { newStage: c.stage });
        emitEvent('stage_advanced', id, { newStage: c.stage });
        return c;
      },
    },

    // ─── transactions
    transactions: {
      async accept(customerId, txId) {
        await delay(120);
        const c = db.customers[customerId];
        const tx = c.transactions.find(t => t.id === txId);
        if (!tx) throw new Error('Transaction not found');
        tx.status = 'auto';
        log('POST', `/customers/${customerId}/transactions/${txId}/accept`);
        emitEvent('tx_categorized_human', customerId, { txId, decision: 'accepted', rgs: tx.suggestion.rgs });
        return tx;
      },

      async reject(customerId, txId) {
        await delay(100);
        const c = db.customers[customerId];
        c.transactions = c.transactions.filter(t => t.id !== txId);
        log('POST', `/customers/${customerId}/transactions/${txId}/reject`);
        emitEvent('agent_run_rejected', customerId, { txId });
        return { ok: true };
      },

      async edit(customerId, txId, payload) {
        await delay(150);
        const c = db.customers[customerId];
        const tx = c.transactions.find(t => t.id === txId);
        if (!tx) throw new Error('Transaction not found');
        tx.suggestion.rgs = `${payload.rgsCode} — ${payload.rgsLabel}`;
        tx.suggestion.btw = payload.btw;
        tx.status = 'auto';
        log('PATCH', `/customers/${customerId}/transactions/${txId}`, payload);
        emitEvent('tx_overridden', customerId, { txId, rgs: payload.rgsCode, btw: payload.btw, reason: payload.reason });
        return tx;
      },
    },

    // ─── documents
    documents: {
      async markReceived(customerId, docId) {
        await delay(80);
        const c = db.customers[customerId];
        const d = c.docs.find(x => x.id === docId);
        if (!d) throw new Error('Document not found');
        d.status = 'received';
        d.receivedDays = 0;
        log('POST', `/customers/${customerId}/documents/${docId}/received`);
        emitEvent('doc_received', customerId, { docId, name: d.name });
        return d;
      },

      async sendReminder(customerId, docId) {
        await delay(180);
        const c = db.customers[customerId];
        const d = c.docs.find(x => x.id === docId);
        if (!d) throw new Error('Document not found');
        d.status = 'reminded';
        d.reminders = (d.reminders || 0) + 1;
        d.lastReminder = 'just now';
        d.agent = 'Comms Agent';
        log('POST', `/customers/${customerId}/documents/${docId}/reminder`);
        emitEvent('doc_reminder_sent', customerId, { docId, reminderNum: d.reminders });
        return d;
      },

      async sendAllReminders(customerId) {
        await delay(220);
        const c = db.customers[customerId];
        let count = 0;
        c.docs.forEach(d => {
          if (d.status !== 'received') {
            d.status = 'reminded';
            d.reminders = (d.reminders || 0) + 1;
            d.lastReminder = 'just now';
            d.agent = 'Comms Agent';
            count++;
          }
        });
        log('POST', `/customers/${customerId}/documents/remind-all`);
        emitEvent('doc_reminder_batch', customerId, { count });
        return { count };
      },
    },

    // ─── reconciliation
    reconciliation: {
      async resolve(customerId, exceptionId, optionId) {
        await delay(140);
        const c = db.customers[customerId];
        c.reconciliation.exceptions = c.reconciliation.exceptions.filter(e => e.id !== exceptionId);
        c.reconciliation.matched += 1;
        if (c.reconciliation.exceptions.length === 0) {
          c.openTasks = c.openTasks.filter(t => t.id !== 't1');
        }
        log('POST', `/customers/${customerId}/reconciliation/${exceptionId}/resolve`, { optionId });
        emitEvent('ledger_match_human', customerId, { exceptionId, optionId });
        return c.reconciliation;
      },
    },

    // ─── close
    close: {
      async resolveException(customerId, itemId, accrue) {
        await delay(130);
        const c = db.customers[customerId];
        const item = c.closeChecklist.items.find(i => i.id === itemId);
        if (!item) throw new Error('Item not found');
        item.status = 'passed';
        item.detail = accrue ? 'Reviewed · accrual posted (€4,200)' : 'Reviewed · accrual skipped';
        item.urgent = false;
        c.openTasks = c.openTasks.map(t => ({ ...t, urgent: false }));
        log('POST', `/customers/${customerId}/close/${itemId}/resolve`, { accrue });
        emitEvent('close_exception_resolved', customerId, { itemId, accrue });
        return item;
      },

      async finalize(customerId) {
        await delay(250);
        const c = db.customers[customerId];
        if (c.closeChecklist.items.some(i => i.status !== 'passed')) {
          throw new Error('Cannot finalize · outstanding exceptions');
        }
        c.stage = 6;
        c.slaNote = 'Q1 VAT prep starts';
        log('POST', `/customers/${customerId}/close/finalize`);
        emitEvent('period_closed', customerId, { period: c.closeChecklist.period });
        return c;
      },
    },

    // ─── VAT
    vat: {
      async resolveException(customerId, exceptionId) {
        await delay(100);
        const c = db.customers[customerId];
        c.vatReturn.exceptions = c.vatReturn.exceptions.filter(e => e.id !== exceptionId);
        log('POST', `/customers/${customerId}/vat/exceptions/${exceptionId}/resolve`);
        emitEvent('vat_exception_resolved', customerId, { exceptionId });
        return c.vatReturn;
      },

      async approve(customerId) {
        await delay(300);
        const c = db.customers[customerId];
        if (c.vatReturn.exceptions.length > 0) {
          throw new Error(`Cannot submit · ${c.vatReturn.exceptions.length} unresolved exception(s)`);
        }
        c.stage = 8;
        c.slaNote = 'Awaiting BD ack';
        log('POST', `/customers/${customerId}/vat/submit`);
        emitEvent('vat_submitted_digipoort', customerId, { period: c.vatReturn.period });
        return c;
      },

      async requestChanges(customerId) {
        await delay(120);
        log('POST', `/customers/${customerId}/vat/request-changes`);
        emitEvent('review_completed_changes', customerId);
        return { ok: true };
      },
    },

    // ─── expansion (Stage 9)
    expansion: {
      async draft(customerId, signalId) {
        await delay(220);
        log('POST', `/customers/${customerId}/expansion/${signalId}/draft`);
        emitEvent('expansion_proposal_drafted', customerId, { signalId });
        return { ok: true };
      },

      async dismiss(customerId, signalId) {
        await delay(80);
        const c = db.customers[customerId];
        c.expansionSignals = c.expansionSignals.filter(x => x.id !== signalId);
        log('POST', `/customers/${customerId}/expansion/${signalId}/dismiss`);
        emitEvent('expansion_signal_dismissed', customerId, { signalId });
        return { ok: true };
      },
    },

    // ─── kickoff (Stage 1)
    kickoff: {
      async schedule(customerId) {
        await delay(180);
        const c = db.customers[customerId];
        const k = c.kickoff.prep.find(x => x.id === 'k4');
        if (k) { k.status = 'done'; k.detail = 'Scheduled · Tomorrow 14:00 · Google Meet link sent'; }
        c.openTasks = c.openTasks.filter(t => t.id !== 't1');
        log('POST', `/customers/${customerId}/kickoff/schedule`);
        emitEvent('kickoff_scheduled', customerId);
        return c;
      },

      async completeItem(customerId, itemId) {
        await delay(90);
        const c = db.customers[customerId];
        const k = c.kickoff.prep.find(x => x.id === itemId);
        if (k) k.status = 'done';
        log('POST', `/customers/${customerId}/kickoff/${itemId}/complete`);
        return k;
      },
    },

    // ─── tasks
    tasks: {
      async complete(customerId, taskId) {
        await delay(90);
        const c = db.customers[customerId];
        const t = c.openTasks.find(x => x.id === taskId);
        if (!t) throw new Error('Task not found');
        c.openTasks = c.openTasks.filter(x => x.id !== taskId);
        log('POST', `/customers/${customerId}/tasks/${taskId}/complete`);
        emitEvent('task_completed', customerId, { taskId, label: t.label });
        return t;
      },
    },

    // ─── agents
    agents: {
      async list() {
        await delay();
        log('GET', '/agents');
        return Object.entries(db.agents).map(([key, a]) => ({ key, ...a }));
      },

      async promote(key) {
        await delay(150);
        const a = db.agents[key];
        if (!a) throw new Error('Agent not found');
        a.trustLevel = 'L3';
        log('POST', `/agents/${key}/promote`, { newLevel: 'L3' });
        return a;
      },
    },

    // ─── notifications
    notifications: {
      async list() {
        await delay();
        log('GET', '/notifications');
        return db.notifications;
      },
    },

    // ─── messages (Comms Agent)
    messages: {
      async draft(customerId) {
        await delay(800); // simulate Claude generation
        const c = db.customers[customerId];
        const stage = STAGES[c.stage - 1];
        log('POST', `/customers/${customerId}/messages/draft`);
        return {
          channel: 'email',
          subject: `${c.name} · ${stage.full} status update`,
          body: `Beste ${c.name.split(' ')[0]},\n\nKorte update over uw administratie:\n\n• Status: ${stage.full}\n• Open items: ${c.openTasks.length}\n• Volgende stap: ${c.openTasks[0]?.label || 'we komen er zo bij u op terug'}\n\nLaat het me weten als u vragen heeft.\n\nMet vriendelijke groet,\nLieke · Neno`,
        };
      },

      async send(customerId, payload) {
        await delay(200);
        log('POST', `/customers/${customerId}/messages/send`, { subject: payload.subject });
        emitEvent('customer_notified_status', customerId, { subject: payload.subject });
        return { ok: true };
      },

      async regenerate(customerId) {
        await delay(1200);
        const c = db.customers[customerId];
        const stage = STAGES[c.stage - 1];
        log('POST', `/customers/${customerId}/messages/regenerate`);
        return `Beste ${c.name.split(' ')[0]},\n\nIk wilde u even op de hoogte brengen van de voortgang op uw administratie deze week:\n\nWe zijn momenteel bezig met ${stage.full.toLowerCase()}. Hier hoort u uiterlijk vrijdag van mij.\n\nVriendelijke groet,\nLieke`;
      },
    },

    // ─── ops metrics (top-level KPIs)
    metrics: {
      async kpiSummary() {
        await delay();
        log('GET', '/metrics/summary');
        const totalCustomers = db.queueOrder.length;
        const totalMRR = db.queueOrder.reduce((s, id) => s + db.customers[id].mrr, 0);
        const avgHealth = Math.round(db.queueOrder.reduce((s, id) => s + db.customers[id].healthScore, 0) / totalCustomers);
        const redCount = db.queueOrder.filter(id => db.customers[id].risk === 'red').length;
        return { totalCustomers, totalMRR, avgHealth, redCount };
      },
    },

    // ─── synchronous helpers (used internally; not strictly "API" but convenient)
    _db: db, // exposed for debugging only — UI must not mutate directly
  };

  console.log('%c🚀 Atlas Ops API ready', 'background:#6366f1;color:white;padding:3px 8px;border-radius:4px;font-weight:600', '· try `await api.customers.list()` in console');
})();
