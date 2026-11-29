// ------------------------------------------------------------------ sales: counts only — free cars ready to sell and Quota (30/11)
// Sales no longer open the car pages (stock / quota / lock / delivered / receive) and never see which frame numbers are there.
// They see per model · grade · colour: free cars ready to sell (all branches or one branch, old-price cars noted) and Quota on the way.
// Only function declarations here.
function availRows(D, br) {
  const out = [];
  const oldFree = {};
  for (const c of D.cars.values()) if (c.status === 'free' && (!br || c.br === br) && typeof carOldPrice === 'function' && carOldPrice(c)) oldFree[c.spec] = (oldFree[c.spec] || 0) + 1;
  for (const [k, s] of Object.entries(D.specs || {})) {
    const f = br ? (s.freeBy || {})[br] || 0 : s.free || 0, q = br ? (s.incomingBy || {})[br] || 0 : s.incoming || 0;
    if (!f && !q) continue;
    const [model, grade, color] = String(k).split('|');
    out.push({ k, model: model || '', grade: grade || '', color: color || '', f, q, old: oldFree[k] || 0 });
  }
  return out.sort((a, b) => a.model.localeCompare(b.model) || a.grade.localeCompare(b.grade) || a.color.localeCompare(b.color));
}
function viewAvail(D) {
  const f = S.filters, br = f.avBr || '', md = f.avModel || '';
  const all = availRows(D, br), models = [...new Set(all.map(r => r.model))];
  const rows = md ? all.filter(r => r.model === md) : all;
  const chipB = (v, t) => `<button class="btn btn-sm ${br === v ? 'btn-dark' : 'btn-ghost'}" data-act="av-br" data-v="${v}">${t}</button>`;
  const by = {}; rows.forEach(r => (by[r.model] ||= []).push(r));
  const tf = rows.reduce((t, r) => t + r.f, 0), tq = rows.reduce((t, r) => t + r.q, 0);
  return `<h1 class="font-head text-2xl font-semibold mb-1">รถว่าง</h1>
    <p class="text-sm text-muted mb-3">จำนวนรถว่างพร้อมขาย และ Quota ที่กำลังมา · ถ้าจะล็อกรถ ทำจากใบจอง</p>
    <div class="flex flex-wrap gap-2 mb-2">${chipB('', 'ทุกสาขา')}${BRS.map(b => chipB(b, b)).join('')}</div>
    <div class="mb-3"><select class="p-2 rounded-lg border border-line" style="background:var(--surface)" data-av="model" aria-label="รุ่น"><option value="">ทุกรุ่น</option>${models.map(m => `<option ${m === md ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    <div class="grid grid-cols-2 gap-2 mb-3" style="display:grid;grid-template-columns:1fr 1fr">
      <div class="card p-3 text-center"><div class="text-xs text-muted">ว่างพร้อมขาย</div><div class="text-2xl font-semibold num">${tf}</div></div>
      <div class="card p-3 text-center"><div class="text-xs text-muted">Quota กำลังมา</div><div class="text-2xl font-semibold num">${tq}</div></div></div>
    ${Object.keys(by).length ? Object.entries(by).map(([m, xs]) => `<div class="card p-0 mb-3 overflow-hidden"><div class="px-3 py-2 font-semibold" style="background:var(--surface-2)">${esc(m)} <span class="text-xs text-muted font-normal">ว่าง ${xs.reduce((t, r) => t + r.f, 0)} · Quota ${xs.reduce((t, r) => t + r.q, 0)}</span></div>
      <table class="w-full text-sm" style="table-layout:fixed"><thead><tr><th class="text-left px-3" style="width:50%">เกรด · สี</th><th class="text-right px-3" style="width:25%">ว่างพร้อมขาย</th><th class="text-right px-3" style="width:25%">Quota</th></tr></thead><tbody>
      ${xs.map(r => `<tr class="border-t border-line"><td class="px-3 py-2">${esc(r.grade)} · ${esc(r.color)}</td><td class="px-3 text-right num font-semibold">${r.f || '–'}${r.old ? `<div class="text-xs font-normal" style="color:var(--warn)">ราคาเดิม ${r.old}</div>` : ''}</td><td class="px-3 text-right num">${r.q || '–'}</td></tr>`).join('')}
      </tbody></table></div>`).join('') : '<p class="text-sm text-muted">ไม่มีรถว่างหรือ Quota ตามที่เลือก</p>'}`;
}
Object.assign(ACTIONS, { 'av-br'(el) { S.filters.avBr = el.dataset.v || ''; render(); } });
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || t.dataset.av !== 'model') return; S.filters.avModel = t.value; render(); });
