/* ============================================================================
   state.js — client-side UI state
   The only mutable global. Mutations happen here; renders read from here.
   ============================================================================ */

window.state = {
  view: 'queue',           // 'queue' | 'all' | 'calendar' | 'agents'
  selectedId: 'de-vries',  // currently focused customer
  searchQuery: '',         // global search filter
  filterRisk: null,        // null | 'red' | 'amber' | 'green'
  txFilter: 'pending',     // 'pending' | 'auto' | 'flagged' | 'all'
  amcMinutes: 47,          // running North Star metric
  amcDelta: 12,            // % vs last week

  // internal — for edit modal RGS picker
  _selectedRGS: '',
};
