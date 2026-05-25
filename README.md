# Atlas Ops — Project Atlas frontend demo

Internal accountant workbench for Neno's Project Atlas (Challenge 2 · GTM Engineer case).

## Run

Double-click `index.html` to open in browser. No build step, no server. Tested in Chrome, Safari, Firefox.

## Stack

- **Frontend**: plain HTML + CSS + JavaScript — no framework
- **Styling**: Tailwind CSS (CDN) + custom `styles.css` (variables, animations, components)
- **Backend**: mock API in `js/api.js` — simulates REST with Promises + latency
- **State**: client-side, in-memory

## File structure

```
atlas-ops/
├── index.html         ← App shell
├── styles.css         ← Custom CSS (variables, animations, components)
├── README.md          ← This file
└── js/
    ├── helpers.js     ← Utilities (formatters, style tokens) — no deps
    ├── api.js         ← Mock backend (in-memory DB + Promise-based API)
    ├── state.js       ← Client-side UI state
    ├── ui.js          ← Reusable primitives (toast, modal, popover)
    ├── stages.js      ← Stage-specific work-panel renderers (7 stages)
    ├── views.js       ← Top-level views (My queue, All, Calendar, Agents)
    └── app.js         ← Entry point, top bar, router, interaction handlers
```

Script load order in `index.html` matters — files are loaded dependency-first.

## What's in the demo

**7 fake Dutch SME customers** spanning all 9 workflow stages:

| Customer                         | Stage | Demonstrates                              |
| -------------------------------- | ----- | ----------------------------------------- |
| Verbeek IT B.V.                  | 1     | Onboarding kickoff                        |
| Bakker Tulpen B.V. 🔴            | 2     | Doc collection (overdue)                  |
| De Vries Consultancy B.V.        | 3     | Categorization (6 tx, Claude suggestions) |
| Hoogeveen Logistics V.O.F.       | 4     | Reconciliation (Swan ↔ Exact)             |
| Amsterdam Café Group B.V. 🟢     | 5     | Month-end close                           |
| TechFlow Studio                  | 7     | VAT review (BTW return + exceptions)      |
| Janssen Architecten V.O.F. 🟢    | 9     | Notified + expansion signals              |

**4 top-level views:**

- **My queue** — accountant workbench (3-column · primary build target per proposal §10.1)
- **All customers** — sortable table + KPI cards
- **Close calendar** — cross-customer deadlines
- **Agents** — Trust Ladder, acceptance rates, global activity feed

## UX design principles

1. **Single wide center column** — customer content stacks vertically in one focused workspace. (Tried a 3-column layout with a right context rail, then dropped it: persistent right panel was paying ~25 % screen width for content users only glance at once per customer. Agent context belongs inline with the work it relates to, not in a separate channel.)
2. **Primary Action above the fold** — each customer view leads with a single banner that answers "what should I do now for this customer?" The banner color tracks risk severity (rose / amber / indigo / emerald) and includes the relevant stage-KPI from §3 (doc receipt rate, auto-suggest acceptance, days-to-close, etc.) with target comparison.
3. **Compact context** — identity, journey ribbon, tier, MRR, owner, and a clickable Health chip all live in one ~120 px header strip. No separate identity card, journey card, or 3 summary cards stacking vertically.
4. **Agent context lives where the work lives** — every transaction card surfaces the Categorization Agent inline; every doc row credits Comms / Onboarding Agent inline; close items credit Close Agent inline. No need for a separate "active agent" panel.

### Action verb standardization

Same action = same verb across the app.

| Verb            | When                                          |
| --------------- | --------------------------------------------- |
| **Accept**      | Accept an agent suggestion (tx categorization)|
| **Edit**        | Modify an agent suggestion before posting     |
| **Reject**      | Decline an agent suggestion (negative signal) |
| **Mark received** | Inbound doc / file confirmed                |
| **Remind**      | Outbound nudge (doc reminder, etc.)           |
| **Accrue / Skip** | Close-checklist exception resolution        |
| **Mark verified** | VAT exception cleared                       |
| **Submit**      | Final external action (Digipoort)             |

## Architecture notes

### Mock backend (`js/api.js`)

Every UI interaction calls `window.api.*` methods that return Promises with ~50–200 ms simulated latency. The full surface:

```
api.customers.{list, get, advanceStage}
api.transactions.{accept, reject, edit}
api.documents.{markReceived, sendReminder, sendAllReminders}
api.reconciliation.{resolve}
api.close.{resolveException, finalize}
api.vat.{resolveException, approve, requestChanges}
api.expansion.{draft, dismiss}
api.kickoff.{schedule, completeItem}
api.tasks.{complete}
api.agents.{list, promote}
api.notifications.{list}
api.messages.{draft, send, regenerate}
api.metrics.{kpiSummary}
api.metadata.{stages, rgsCodes, btwTreatments}
```

Replacing the mock with a real backend = swap `api.js` for a thin `fetch` wrapper. The rest of the codebase doesn't change.

### Event sourcing (mirrored in console)

Every mutation logs a conceptual `events.workflow_event` row to the DevTools console — open it while clicking around. This mirrors the event-sourced design in §6.3 of the proposal: **state is derived from events, not stored as CRUD**.

```
POST /customers/de-vries/transactions/tx2/accept
→ events.workflow_event { event_type: 'tx_categorized_human', customer_id: 'de-vries', payload: { txId: 'tx2', decision: 'accepted', rgs: '6300 — Software & abonnementen' } }
```

The same event log is surfaced in the UI: click any stage dot on the journey ribbon → modal opens with the event log for that stage, and the right rail shows the 5 most recent events for the current customer.

### Trust Ladder (§7)

Every Claude agent operates at a configurable rung (L1–L4):

- **L1** Off
- **L2** Suggest in queue · accountant must approve (default; VAT permanently here)
- **L3** Auto-apply, accountant notified · reversible
- **L4** Silent auto-apply

The current rung is visible on every agent suggestion card, on the Agents view per agent, and as a footer status in the left rail. Agents reaching ≥90% acceptance over ≥200 decisions in a category get a **"Promote → L3"** button in the Agents view.

## Proposal alignment

| § | Proposal requirement                       | UI implementation                                                       |
| - | ------------------------------------------ | ----------------------------------------------------------------------- |
| §3 | KPI hierarchy (funnel / revenue / onboarding / product) | Stage-specific KPI appears in every Primary Action banner with target comparison |
| §3 | North star: AMC → 60 min target            | Left rail header, with progress bar; bumps live as you work             |
| §6.3 | Event-sourced state                      | Right rail "Recent events" + journey-stage click → event-log modal + DevTools console |
| §7 | Trust Ladder L1–L4                         | Per-suggestion badge + left rail footer + Agents view rungs             |
| §9 | Customer Health · 6 weighted drivers       | Right rail health widget; click → driver-breakdown modal (score × weight = contribution) |
| §10.1 | Workbench layout                        | 2-column: left queue + wide customer 360. (Tried 3-col with right rail; folded back — see "UX design principles" above) |
| §10.2 | Executive dashboard                     | "All customers" view with 4 KPI cards                                   |
| §11 | Automation prioritization                  | Agents view shows acceptance rate + Promote → L3 button                 |
| §16 | Atlas as customer-facing product (Phase 2) | Right rail "Customer journey complete" state (stage 9) hints at customer-facing surface |

## Interactions (every button works)

- 4 nav tabs switch full views
- Search filters in real-time
- Risk filter pills (All / Red 🔴 / Watch 🟡 / Healthy 🟢)
- Click any journey-stage dot → event log modal
- Click health card → 6-driver breakdown modal
- Accept / Edit / Reject transactions (with proper edit modal: RGS picker, BTW select, reason)
- Message composer with Claude-drafted body + regenerate
- Send doc reminders (single + batch)
- Resolve reconciliation exceptions with agent-suggested options
- Resolve close exceptions, then finalize period
- Resolve VAT exceptions, then approve & submit
- Draft / dismiss expansion proposals
- Schedule kickoff calls
- Advance workflow stages (gated by urgent tasks)
- Promote agents from L2 → L3 (once acceptance rate ≥ 90%)
- Notifications bell — cross-customer agent activity feed
- User menu
- Trust Ladder status footer → opens Agents view
