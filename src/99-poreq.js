// ------------------------------------------------------------------ Seller's PO (FOC) change request (ตกลง 22/12)
// The seller saves the accessories / gift list freely once (as before). From the 2nd change, still before the payment is confirmed,
// the change is a request with a reason; the saved list stays in force until it is approved.
//   FOC up to +5,000          -> branch admin or manager approves
//   FOC +5,000 to +10,000     -> manager only ("เกินเงื่อนไข ส่งผู้จัดการอนุมัติ"), the admin cannot
//   FOC more than +10,000     -> executive
// The approver sees only what changed and ticks every changed line; an increase needs the approver's reason.
// After the payment is confirmed the seller cannot change the list; a pending request blocks the payment / delivery steps.
const POREQ_ADMIN = 5000, POREQ_MGR = 10000;
function poReqOf(a) { const po = a && a.rec && a.rec.flow && a.rec.flow.po; return po && po.req && po.req.at ? po.req : null; }
function poReqMode(a) { const po = a && a.rec.flow && a.rec.flow.po; return !!(isSales() && !fixOn(a) && !poLocked(a) && !poPaid(a) && po && po.at && num(po.sales_edits) >= 1); }
function poReqTier(inc) { return inc > POREQ_MGR ? 'exec' : inc > POREQ_ADMIN ? 'mgr' : 'admin'; }
const POREQ_TIER = { admin: 'แอดมินสาขา หรือผู้จัดการ อนุมัติได้', mgr: 'เกินเงื่อนไข (FOC เพิ่มเกิน 5,000) · ส่งผู้จัดการอนุมัติ · แอดมินอนุมัติไม่ได้', exec: 'เกินเงื่อนไข (FOC เพิ่มเกิน 10,000) · ส่งผู้บริหารอนุมัติ' };
function poReqCan(a, req) {
  if (!req || isSales() || !perms().write) return false;
  if (req.by && S.me && req.by === S.me.id) return false;
  const exec = S.role.role === 'exec';
  if (req.tier === 'exec') return exec;
  if (req.tier === 'mgr') return canApproveBr(a.br);   // the branch's manager (or the executive)
  return exec || canApproveBr(a.br) || adminOwns(a);
}
function poFocOf(a, items, ac) { return poAutoCost(a, { items, ac: ac || {} }) + items.reduce((n, x) => n + poFocCost(x), 0); }
// what changed, line by line: added, removed, cost / quantity changed
function poReqDiff(oldItems, newItems) {
  const key = x => [x.grp || '', x.part || '', String(x.name || '').trim()].join('|'), om = new Map(), out = [];
  (oldItems || []).forEach(x => om.set(key(x), x));
  (newItems || []).forEach(x => { const o = om.get(key(x)); om.delete(key(x));
    if (!o) out.push({ k: 'add', x, foc: poFocCost(x) });
    // 24/12: changed only when what it costs differs (FOC / qty / customer pays): a line re-typed at the same cost (e.g. 0 → 0) is not a change
    else if (poFocCost(o) !== poFocCost(x) || num(o.qty) !== num(x.qty) || !!o.cpay !== !!x.cpay) out.push({ k: 'chg', x, o, foc: poFocCost(x) - poFocCost(o) }); });
  for (const o of om.values()) out.push({ k: 'del', x: o, foc: -poFocCost(o) });
  return out;
}
// 24/12: approve line by line: the ticked changes are applied, the unticked ones stay as in the current order (not approved)
function poReqPartial(oldItems, newItems, tick) {
  const diff = poReqDiff(oldItems, newItems), key = x => [x.grp || '', x.part || '', String(x.name || '').trim()].join('|');
  const by = new Map(diff.map((d, i) => [key(d.x), { d, ok: !!tick[i] }])), out = [];
  (newItems || []).forEach(x => { const h = by.get(key(x)); if (!h) out.push(x); else if (h.d.k === 'add') { if (h.ok) out.push(x); } else if (h.d.k === 'chg') out.push(h.ok ? x : h.d.o); });
  diff.forEach((d, i) => { if (d.k === 'del' && !tick[i]) out.push(d.x); });
  return { items: out, diff, okN: diff.filter((_, i) => tick[i]).length };
}
function poReqBuild(a, items, why, ac) {
  const prev = a.rec.flow.po, from = poFocOf(a, prev.items || [], prev.ac), to = poFocOf(a, items, ac), inc = to - from;
  return { ...actor(), items, ac: ac || null, why, from, to, inc, tier: poReqTier(inc), diff_n: poReqDiff(prev.items, items).length };
}
// the box on top of the PO: for the seller "waiting", for the approver the changes to tick and approve / reject
function poReqBox(a, m) {
  const req = poReqOf(a); if (!req) return poReqMode(a) ? `<div class="p-2 rounded-lg text-sm mb-3" style="background:var(--warn-soft);color:var(--warn)">แก้ครั้งที่ 2 ขึ้นไป: การแก้จะส่งเป็น <b>คำขอแก้</b> (ใส่เหตุผล) · FOC เพิ่มไม่เกิน 5,000 แอดมินหรือผู้จัดการอนุมัติ · เกิน 5,000 ผู้จัดการอนุมัติ · ใบเดิมใช้อยู่จนกว่าจะอนุมัติ · หลังยืนยันชำระเงินแก้ไม่ได้</div>` : '';
  const po = a.rec.flow.po, diff = poReqDiff(po.items, req.items), can = poReqCan(a, req), tick = (m && m.poReqTick) || {};
  const dd = a.rec.deal || {}, mg = dd.at ? num(dd.margin) : null, disc = poAuto(a, po).reduce((n, x) => n + (num(x.amt) || 0), 0);
  const leftOld = mg === null ? null : mg - disc - req.from, leftNew = mg === null ? null : mg - disc - req.to;
  const line = (d, i) => { const x = d.x, nm = `${esc(x.name)}${x.part ? ` <span class="code text-xs text-muted">${esc(x.part)}</span>` : ''}${x.custom ? ' ' + chip('คีย์เอง', 'warn') : ''}`;
    const nv = poFocNow(x, a), what = d.k === 'add' ? `<span style="color:var(--good)">เพิ่ม</span> ${nm} ×${esc(x.qty)} · ทุน ${money(poFocCost(x))}`
      : d.k === 'del' ? `<span style="color:var(--bad)">เอาออก</span> <span style="text-decoration:line-through">${nm} ×${esc(x.qty)}</span> · ทุน ${money(poFocCost(x))}`
      : `เปลี่ยน ${nm} · ทุน ${money(poFocCost(d.o))} → <b>${money(poFocCost(x))}</b>${num(d.o.qty) !== num(x.qty) ? ` · จำนวน ${esc(d.o.qty)} → ${esc(x.qty)}` : ''}${!!d.o.cpay !== !!x.cpay ? ` · ลูกค้าชำระเพิ่ม ${x.cpay ? 'ใช่' : 'ไม่'}` : ''}`;
    return `<label class="flex items-start gap-2 py-1 border-b border-line text-sm">${can ? `<input type="checkbox" class="mt-1" data-act="poreq-tick" data-i="${i}" ${tick[i] ? 'checked' : ''}>` : ''}<span>${what}${nv !== null && d.k !== 'del' ? ` <span class="text-xs" style="color:var(--bad)">· รายการ FOC ทุน ${money(nv)}</span>` : ''}</span></label>`; };
  const allTicked = diff.every((_, i) => tick[i]);
  return `<div class="p-3 rounded-lg mb-3 border" style="border-color:var(--warn);background:var(--warn-soft)">
    <div class="flex flex-wrap items-center gap-2">${chip('รออนุมัติแก้ FOC', 'warn')}<b class="text-sm">${esc(req.role || '')} ขอแก้ ${fmtDT(req.at)}</b></div>
    <div class="text-sm mt-1">เหตุผล: ${esc(req.why || '–')}</div>
    <div class="text-sm mt-1">FOC รวม ${money(req.from)} → <b>${money(req.to)}</b> (<b style="color:var(--${req.inc > 0 ? 'bad' : 'good'})">${req.inc > 0 ? '+' : ''}${money(req.inc)}</b>)${leftOld !== null ? ` · Margin คงเหลือ ${money(leftOld)} → <b style="color:var(--${leftNew < 0 ? 'bad' : 'ink'})">${money(leftNew)}</b>` : ''}</div>
    <div class="text-sm mt-1 font-semibold" style="color:var(--${req.tier === 'admin' ? 'ink' : 'bad'})">${POREQ_TIER[req.tier]}</div>
    <div class="mt-2">${diff.map(line).join('') || '<p class="text-sm text-muted">ไม่มีรายการที่เปลี่ยน</p>'}</div>
    ${can ? `${req.inc > 0 || (leftNew !== null && leftNew < 0) ? `<div class="field mt-2"><label for="poreq-why" class="req">เหตุผลที่อนุมัติ (FOC เพิ่มขึ้น)</label><input id="poreq-why" data-modal="poReqWhy" value="${esc((m && m.poReqWhy) || '')}" autocomplete="off"></div>` : ''}
      <div class="field mt-2"><label for="poreq-no">เหตุผลถ้าไม่อนุมัติ</label><input id="poreq-no" data-modal="poReqNo" value="${esc((m && m.poReqNo) || '')}" autocomplete="off"></div>
      <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="poreq-ok" data-id="${esc(a.id)}">${allTicked ? 'อนุมัติการแก้' : `อนุมัติ ${diff.filter((_, i) => tick[i]).length}/${diff.length} รายการ`}</button><button class="btn btn-ghost btn-sm" data-act="poreq-no" data-id="${esc(a.id)}">ไม่อนุมัติ</button>
      <span class="text-xs self-center" style="color:var(--warn)">${allTicked ? 'อนุมัติทุกรายการ' : diff.some((_, i) => tick[i]) ? 'อนุมัติเฉพาะที่ติ๊ก · ที่ไม่ติ๊กใช้ของเดิม (ไม่อนุมัติ)' : 'ติ๊กรายการที่อนุมัติ (ทีละรายการได้)'}</span></div>`
      : `<div class="text-xs mt-2 text-muted">${isSales() ? 'ใบเดิมยังใช้อยู่จนกว่าจะอนุมัติ · แก้แล้วกด "ส่งขอแก้" อีกครั้งเพื่อแทนคำขอเดิม' : req.by && S.me && req.by === S.me.id ? 'อนุมัติคำขอของตัวเองไม่ได้' : 'ไม่มีสิทธิ์อนุมัติคำขอนี้'}</div>`}
  </div>`;
}
Object.assign(ACTIONS, {
  'poreq-tick'(el) { const m = S.modal; if (!m) return; m.poReqTick = { ...(m.poReqTick || {}) }; const i = el.dataset.i; m.poReqTick[i] = !m.poReqTick[i]; render(); },
  async 'poreq-ok'(el) {
    const a = atById(el.dataset.id), req = poReqOf(a), m = S.modal; if (!a || !req) return;
    if (!poReqCan(a, req)) { toast(req.tier === 'mgr' ? 'เกินเงื่อนไข ต้องให้ผู้จัดการอนุมัติ' : req.tier === 'exec' ? 'เกินเงื่อนไข ต้องให้ผู้บริหารอนุมัติ' : 'ไม่มีสิทธิ์อนุมัติ', 'bad'); return; }
    const prev = a.rec.flow.po, diff = poReqDiff(prev.items, req.items), tick = m.poReqTick || {};
    if (diff.length && !diff.some((_, i) => tick[i])) { toast('ติ๊กรายการที่อนุมัติอย่างน้อย 1 รายการ', 'bad'); return; }
    const part = poReqPartial(prev.items, req.items, tick), all = part.okN === diff.length, items = all ? req.items : part.items;
    const ac = req.ac !== undefined ? req.ac : prev.ac, to = all ? req.to : poFocOf(a, items, ac), inc = to - req.from;
    const dd = a.rec.deal || {}, disc = poAuto(a, prev).reduce((n, x) => n + (num(x.amt) || 0), 0), leftNew = dd.at ? num(dd.margin) - disc - to : null;
    const okWhy = String(m.poReqWhy || '').trim();
    if ((inc > 0 || (leftNew !== null && leftNew < 0)) && !okWhy) { toast('FOC เพิ่มขึ้น ต้องใส่เหตุผลที่อนุมัติ', 'bad'); $('#poreq-why')?.focus(); return; }
    const hist = [...(prev.hist || []), { at: prev.at, by: prev.by, role: prev.role, ...(prev.why ? { why: prev.why } : {}), items: (prev.items || []).map(x => `${x.name} ×${x.qty}`) }];
    const ok = { ...actor(), why: okWhy || null };
    const rec = { ...prev, items, ac, at: req.at, by: req.by, role: req.role, rk: req.rk, hist, why: `คำขอแก้ของเซลล์: ${req.why || ''} · อนุมัติโดย ${ok.role || ''}${okWhy ? ' · ' + okWhy : ''}`,
      sales_edits: num(prev.sales_edits) + 1, req: null, req_hist: [...(prev.req_hist || []), { ...req, items: undefined, ok, ...(all ? {} : { partial: true, to, inc }), diff: diff.map((d, i) => `${d.k === 'add' ? '+' : d.k === 'del' ? '−' : '~'} ${d.x.name}${all || tick[i] ? '' : ' (ไม่อนุมัติ)'}`) }] };
    if (await saveFlow(a, { flow: { po: rec } }, `อนุมัติคำขอแก้ใบสั่งแต่ง${all ? '' : ` ${part.okN}/${diff.length} รายการ`} (FOC ${inc > 0 ? '+' : ''}${money(inc)})`)) { m.poReqTick = null; m.poReqWhy = ''; if (m.po) m.po = poDraft(atById(a.id)); render(); }
  },
  async 'poreq-no'(el) {
    const a = atById(el.dataset.id), req = poReqOf(a), m = S.modal; if (!a || !req) return;
    if (!poReqCan(a, req)) { toast('ไม่มีสิทธิ์', 'bad'); return; }
    const no = String(m.poReqNo || '').trim(); if (!no) { toast('ใส่เหตุผลที่ไม่อนุมัติ', 'bad'); $('#poreq-no')?.focus(); return; }
    const prev = a.rec.flow.po, rec = { ...prev, req: null, req_hist: [...(prev.req_hist || []), { ...req, items: undefined, no: { ...actor(), why: no } }] };
    if (await saveFlow(a, { flow: { po: rec } }, `ไม่อนุมัติคำขอแก้ใบสั่งแต่ง · ${no}`)) { m.poReqTick = null; m.poReqNo = ''; if (m.po) m.po = poDraft(atById(a.id)); render(); }
  }
});
// ---- executive report (22/12): every seller's PO change request, who approved it, how fast, how much FOC it added
const POREQ_FAST_MIN = 2;   // approved within 2 minutes of the request: flagged "อนุมัติเร็ว"
function poReqRows(D) {
  const out = [];
  for (const a of D.at) {
    const po = a.rec.flow && a.rec.flow.po; if (!po) continue;
    const base = { a, br: a.br, sales: a.sales, cust: a.cust, car: `${a.model} ${gradeShort(a.model, a.grade)} ${a.color || ''}` };
    (po.req_hist || []).forEach(h => { const dec = h.ok || h.no, mins = dec && dec.at && h.at ? Math.max(0, Math.round((new Date(dec.at) - new Date(h.at)) / 60000)) : null;
      out.push({ ...base, h, st: h.ok ? 'ok' : 'no', dec, mins, fast: !!(h.ok && mins !== null && mins < POREQ_FAST_MIN) }); });
    if (po.req && po.req.at) out.push({ ...base, h: po.req, st: 'wait', dec: null, mins: null, fast: false });
  }
  return out.sort((p, q) => String(q.h.at).localeCompare(String(p.h.at)));
}
function viewPoReqReport(D) {
  const f = S.filters, mon = f.prMon || D.today.slice(0, 7), br = f.prBr || '';
  const all = poReqRows(D), months = [...new Set(all.map(r => String(r.h.at).slice(0, 7)).concat([D.today.slice(0, 7)]))].sort().reverse();
  const rows = all.filter(r => (mon === 'all' || String(r.h.at).slice(0, 7) === mon) && (!br || r.br === br));
  const ok = rows.filter(r => r.st === 'ok'), sumInc = ok.reduce((n, r) => n + Math.max(0, num(r.h.inc)), 0);
  const byWho = new Map(); ok.forEach(r => { const k = r.dec.role || '–'; const g = byWho.get(k) || { n: 0, inc: 0, fast: 0, mins: [], over: 0 }; g.n++; g.inc += Math.max(0, num(r.h.inc)); if (r.fast) g.fast++; if (r.mins !== null) g.mins.push(r.mins); if (r.h.tier !== 'admin') g.over++; byWho.set(k, g); });
  const med = xs => { if (!xs.length) return null; const s = [...xs].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  const dur = m => m === null ? '–' : m < 60 ? `${m} นาที` : m < 1440 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`;
  const pick = (act, v, cur, label) => `<button class="btn btn-sm ${cur === v ? 'btn-red' : 'btn-ghost'}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
  const stChip = r => r.st === 'wait' ? chip('รออนุมัติ', 'warn') : r.st === 'no' ? chip('ไม่อนุมัติ', 'neutral') : chip('อนุมัติ', 'good');
  return `<h1 class="font-head text-2xl font-semibold mb-1">คำขอแก้ใบสั่งแต่ง (FOC)</h1>
    <p class="text-sm text-muted mb-3">ทุกคำขอแก้ของเซลล์ (ครั้งที่ 2 ขึ้นไป) · ใครอนุมัติ ใช้เวลาเท่าไร FOC เพิ่มเท่าไร · "อนุมัติเร็ว" = อนุมัติภายใน ${POREQ_FAST_MIN} นาทีหลังเซลล์ส่ง (อาจไม่ได้ตรวจจริง)</p>
    <div class="flex flex-wrap gap-1 mb-2">${months.slice(0, 6).map(m => pick('prq-mon', m, mon, fmtM(m))).join('')}${pick('prq-mon', 'all', mon, 'ทั้งหมด')}</div>
    <div class="flex flex-wrap gap-1 mb-4">${pick('prq-br', '', br, 'ทุกสาขา')}${BRS.map(b => pick('prq-br', b, br, b)).join('')}</div>
    ${tiles([tile('คำขอทั้งหมด', fmtN(rows.length)), tile('อนุมัติ', fmtN(ok.length), { tone: 'good' }), tile('ไม่อนุมัติ / รอ', `${fmtN(rows.filter(r => r.st === 'no').length)} / ${fmtN(rows.filter(r => r.st === 'wait').length)}`), tile('FOC เพิ่มจากที่อนุมัติ', money(sumInc), { tone: sumInc ? 'bad' : '' }),
      tile('อนุมัติเร็ว', fmtN(ok.filter(r => r.fast).length), { tone: ok.some(r => r.fast) ? 'warn' : '', sub2: `ภายใน ${POREQ_FAST_MIN} นาที` }), tile('เกินเงื่อนไข (เกิน 5,000)', fmtN(rows.filter(r => r.h.tier !== 'admin').length))], 'lg:grid-cols-6')}
    ${sectionBox('ตามผู้อนุมัติ', '', byWho.size ? `<div class="overflow-x-auto bg-surface border border-line rounded-lg"><table class="w-full text-sm"><thead><tr><th class="text-left p-2">ผู้อนุมัติ</th><th class="text-right p-2">อนุมัติ</th><th class="text-right p-2">FOC เพิ่มรวม</th><th class="text-right p-2">เวลาอนุมัติ (กลาง)</th><th class="text-right p-2">อนุมัติเร็ว</th><th class="text-right p-2">เกินเงื่อนไข</th></tr></thead><tbody>
      ${[...byWho].sort((p, q) => q[1].n - p[1].n).map(([k, g]) => `<tr class="border-t border-line"><td class="p-2">${esc(k)}</td><td class="p-2 text-right num">${g.n}</td><td class="p-2 text-right num">${money(g.inc)}</td><td class="p-2 text-right">${dur(med(g.mins))}</td><td class="p-2 text-right num" style="${g.fast ? 'color:var(--warn);font-weight:600' : ''}">${g.fast}${g.n ? ` (${Math.round(g.fast / g.n * 100)}%)` : ''}</td><td class="p-2 text-right num">${g.over}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('ยังไม่มีการอนุมัติในช่วงนี้', ''))}
    ${sectionBox('รายการคำขอ', '', rows.length ? `<div class="overflow-x-auto bg-surface border border-line rounded-lg"><table class="w-full text-sm"><thead><tr><th class="text-left p-2">ขอเมื่อ</th><th class="text-left p-2">ลูกค้า / รถ</th><th class="text-left p-2">เซลล์</th><th class="text-right p-2">FOC</th><th class="text-left p-2">ผล</th><th class="text-left p-2">ผู้อนุมัติ · ใช้เวลา</th><th class="text-left p-2">เหตุผล</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="border-t border-line align-top ${r.fast ? 'bg-surface2' : ''}"><td class="p-2 nowrap">${fmtDT(r.h.at)}</td><td class="p-2"><button class="underline text-left" data-act="po-open" data-id="${esc(r.a.id)}">${esc(r.cust || '')}</button><div class="text-xs text-muted">${esc(r.car)} · ${esc(r.br || '')}</div></td><td class="p-2">${esc(salesName(r.sales || ''))}</td>
        <td class="p-2 text-right num nowrap">${money(r.h.from)} → <b>${money(r.h.to)}</b><div class="text-xs" style="color:var(--${num(r.h.inc) > 0 ? 'bad' : 'good'})">${num(r.h.inc) > 0 ? '+' : ''}${money(r.h.inc)}${r.h.tier !== 'admin' ? ' · เกินเงื่อนไข' : ''}</div></td>
        <td class="p-2">${stChip(r)}${r.fast ? ' ' + chip('อนุมัติเร็ว', 'warn') : ''}</td><td class="p-2">${r.dec ? `${esc(r.dec.role || '')}<div class="text-xs text-muted">${dur(r.mins)}</div>` : '–'}</td>
        <td class="p-2 text-xs">เซลล์: ${esc(r.h.why || '–')}${r.dec && r.dec.why ? `<br>${r.st === 'no' ? 'ไม่อนุมัติ' : 'อนุมัติ'}: ${esc(r.dec.why)}` : ''}${(r.h.diff || []).length ? `<br><span class="text-muted">${esc(r.h.diff.join(' · '))}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('ยังไม่มีคำขอแก้ในช่วงนี้', 'คำขอเกิดเมื่อเซลล์แก้ใบสั่งแต่งตั้งแต่ครั้งที่ 2 ก่อนยืนยันชำระเงิน'))}`;
}
Object.assign(ACTIONS, {
  'prq-mon'(el) { S.filters.prMon = el.dataset.v; render(); },
  'prq-br'(el) { S.filters.prBr = el.dataset.v || ''; render(); }
});
