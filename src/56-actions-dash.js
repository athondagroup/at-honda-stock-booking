// ------------------------------------------------------------------ executive dashboard actions
Object.assign(ACTIONS, {
  'exec-period'(el) { S.filters.ePeriod = el.dataset.k; if (el.dataset.k === 'custom' && !(S.filters.eFrom && S.filters.eTo)) { S.filters.eFrom = todayISO().slice(0, 8) + '01'; S.filters.eTo = todayISO(); } render(); }
});
