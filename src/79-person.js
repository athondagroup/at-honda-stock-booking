// ------------------------------------------------------------------ per person, per month; per-car invoice / delivery lists (ตกลง 14/10)
// Sales see their own months: bookings, cancellations, deliveries, trade-ins (no invoices).
// Managers (own branches) and the executive see every sales person, with invoices too, and can open one person.
// ยอดขายและเป้า gets a per-car list of invoices or deliveries for the chosen period, with an Excel download.
// Only function declarations here: the first render runs before this part of the file.
function pmYear(D) { const y = Number(S.filters.pmYear) || Number(D.today.slice(0, 4)); return y; }
function pmYears(D) { const ys = new Set([Number(D.today.slice(0, 4))]); D.at.forEach(a => { if (a.date) ys.add(Number(a.date.slice(0, 4))); }); D.X.inv.forEach(i => { if (i.idate) ys.add(Number(i.idate.slice(0, 4))); }); return [...ys].filter(y => y > 2000).sort((a, b) => b - a); }
// the dated events of one booking: booked / cancelled (booking date), delivered, invoiced, trade-in
function pmEvents(a, D) {
  const ev = [];
  // 15/12: a car invoiced with no AT form (pmInvOnly): delivered / invoiced, and before the claim rounds the claim in the invoice month
  if (a.invOnly) { const i = a.inv; if (i.ddate) ev.push(['dv', i.ddate]); if (i.idate) ev.push(['inv', i.idate]); const im = (i.idate || i.ddate || '').slice(0, 7); if (im && im < claimFrom()) ev.push(['cm', i.idate || i.ddate, im]); return ev; }
  if (a.date) ev.push([a.cancelled ? 'cx' : 'bk', a.date]);
  if (a.cancelled) return ev;
  if (a.flow && a.flow.deliveredDate) ev.push(['dv', a.flow.deliveredDate]);
  // invoices by invoice month; the commission claim (เบิกค่าคอม) in the month a manager set (11/11), else the invoice month
  // no invoice in IDS yet but the customer has the car: the commission can be claimed from the booking (a month set by a manager, 11/11)
  const v = atVin(a), i = v && D.invByVin.get(v), id = i && !i.company ? i.idate || i.ddate : null;
  if (id) ev.push(['inv', id]);
  // 29/11: from round 11/2026 the claim month is the month the customer finished paying (claimMonthOf, 99-claim.js)
  const cmo = claimMonthOf(a, D); if (cmo) ev.push(['cm', cmo.d, cmo.m]);
  const t = tradeOf(a); if (t) { const d = tradeDate(a, D); if (d) ev.push(['tr', d]); }
  return ev;
}
// the trade-in of a booking: entered on the booking (one section, 10/11) or, before that, at the down payment step
function tradeOf(a) { const t = typeof tradeCur === 'function' ? tradeCur(a.rec) : ((a.rec.flow || {}).down || {}).tradein; return t && t.has ? t : null; }
// counted in the month the car went to the customer; not delivered yet: the invoice, the down payment or else the booking date
function tradeDate(a, D) {
  const f = a.rec.flow || {}, v = atVin(a), i = v && D.invByVin.get(v);
  return (f.delivered && f.delivered.date) || (a.match && a.match.ddate) || (i && !i.company && i.idate) || (f.down && f.down.date) || a.date || null;
}
const tradeTxt = t => t ? `${t.brand || ''} ${t.model || ''} ${t.year || ''}`.replace(/\s+/g, ' ').trim() + (t.price ? ' · ' + money(t.price) : '') : '';
// months a commission can be claimed in: a month before the invoice up to three after
function commMonths(idate) { const [y, m] = idate.slice(0, 7).split('-').map(Number), out = []; for (let k = -1; k <= 3; k++) { const d = new Date(Date.UTC(y, m - 1 + k, 1)); out.push(d.toISOString().slice(0, 7)); } return out; }
// {month: {bk:[a], cx:[], dv:[], inv:[], tr:[]}} for one year, for the bookings that pass keep(a)
function pmStats(D, keep, y) {
  const out = {}; for (let m = 1; m <= 12; m++) out[`${y}-${String(m).padStart(2, '0')}`] = { bk: [], cx: [], dv: [], inv: [], cm: [], tr: [] };
  D.at.forEach(a => { if (a.demo || !keep(a)) return; pmEvents(a, D).forEach(([c, d, mk]) => { const k = mk || d.slice(0, 7); if (out[k]) out[k][c].push(a); }); });
  pmInvOnly(D).forEach(a => { if (!keep(a)) return; pmEvents(a, D).forEach(([c, d, mk]) => { const k = mk || d.slice(0, 7); if (out[k]) out[k][c].push(a); }); });
  return out;
}
// 15/12: invoices (DL) no AT booking holds (no form keyed for that car / IDS booking number): counted for the seller on the invoice,
// the seller set in the web for that IDS booking number included (ids/bkfix). Report only: no booking, no commission sheet
var PM_INV = new WeakMap();
function pmInvOnly(D) {
  let l = PM_INV.get(D); if (l) return l;
  const vins = new Set(), nos = new Set();
  D.at.forEach(a => { if (a.cancelled || a.demo) return; const v = atVin(a); if (v) vins.add(v); if (a.no) nos.add(String(a.no)); if (a.rec.booking_no) nos.add(String(a.rec.booking_no)); });
  l = (D.X.inv || []).filter(i => !i.company && !i.other && i.sales && (i.idate || i.ddate) && !(i.vin && vins.has(i.vin)) && !(i.no && nos.has(String(i.no))) && (!i.vin || D.invByVin.get(i.vin) === i))
    .map(i => ({ id: 'inv:' + (i.inv || i.vin), invOnly: true, inv: i, sales: i.sales, br: i.br, date: null, cust: i.cust, model: i.model, grade: i.grade, color: i.color, vin: i.vin, rec: {}, flow: {} }));
  PM_INV.set(D, l); return l;
}
function pmCols(showInv) { return [['bk', 'จอง'], ['cx', 'ยกเลิก'], ['dv', 'ส่งมอบ'], ...(showInv === 'cm' ? [['cm', 'เบิกค่าคอม']] : showInv ? [['inv', 'ใบกำกับ'], ['cm', 'เบิกค่าคอม']] : []), ['tr', 'รถเก่า (เทิร์น)']]; }
function pmBtn(n, data) { return n ? `<button class="num underline decoration-dotted" data-act="pm-cell" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ')} title="กดเพื่อดูรายการ">${n}</button>` : '<span class="text-muted">–</span>'; }
// one person's months (who = sales name), or everyone in scope when who is '*'
function pmMonthTable(D, who, y, showInv) {
  const keep = a => inBr(a) && (who === '*' || a.sales === who), st = pmStats(D, keep, y), cols = pmCols(showInv);
  const nowM = D.today.slice(0, 7), months = Object.keys(st).filter(m => m <= nowM || Object.values(st[m]).some(l => l.length));
  const tot = {}; cols.forEach(([c]) => { tot[c] = months.reduce((n, m) => n + st[m][c].length, 0); });
  return `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>เดือน</th>${cols.map(([, t]) => `<th class="text-right">${t}</th>`).join('')}</tr></thead><tbody>
    ${months.map(m => `<tr><td class="nowrap">${fmtM(m)}</td>${cols.map(([c]) => `<td class="num text-right nowrap ${c === 'dv' ? 'font-semibold' : ''}">${pmBtn(st[m][c].length, { who, y, m, c })}${c === 'cm' ? commGapBadge(st[m][c], D) : ''}</td>`).join('')}</tr>`).join('')}
    <tr style="font-weight:600"><td>รวม ${y}</td>${cols.map(([c]) => `<td class="num text-right">${pmBtn(tot[c], { who, y, m: '', c })}</td>`).join('')}</tr></tbody></table></div>`;
}
function pmYearSel(D) { return `<div class="field"><label for="pm-y">ปี</label><select id="pm-y" data-filter="pmYear">${pmYears(D).map(y => `<option value="${y}" ${pmYear(D) === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>`; }
// sales role: my own months on the dashboard
function salesMonthly(D) {
  const me = S.role.sales; if (!me) return '';
  return `<section class="bg-surface border border-line rounded-lg p-4 mb-6"><div class="flex flex-wrap items-end justify-between gap-3 mb-2"><h2 class="font-head text-lg font-semibold">ยอดของฉันรายเดือน</h2>${pmYearSel(D)}</div>
    ${pmMonthTable(D, me, pmYear(D), 'cm')}<div class="mt-2">${cmxBtn(me, D.today.slice(0, 7))}</div>
    <p class="text-xs text-muted mt-2">จอง / ยกเลิก นับตามวันที่จอง · ส่งมอบ นับตามวันที่ส่งมอบ · รถเก่า นับใบจองที่ลูกค้ามีรถเก่าเทิร์น (ตามเดือนที่ส่งมอบ) · กดตัวเลขเพื่อดูรายคัน</p></section>`;
}
// managers / executive: everyone (in their branches), then one person
function dashPerson(D) {
  const y = pmYear(D), mo = S.filters.pmMonth || '', who = S.filters.pmSales || '';
  const head = `${pageHead('รายบุคคล', 'ยอดจอง ส่งมอบ ใบกำกับ และรถเก่าเทิร์น ของเซลล์แต่ละคน ดูย้อนหลังได้ทุกปีที่มีข้อมูล')}${dashTabs()}${brSeg()}`;
  if (who) return `${head}<div class="flex flex-wrap items-end gap-3 mb-3"><button class="btn btn-ghost btn-sm" data-act="pm-who" data-n="">← ทุกคน</button><h2 class="font-head text-lg font-semibold">${salesName(who)}</h2>${pmYearSel(D)}${cmxBtn(who)}</div>
    ${dCard('รายเดือน', pmMonthTable(D, who, y, true), 'กดตัวเลขเพื่อดูรายคัน · ใบกำกับนับจากไฟล์ DL ของรถที่ผูกกับใบจองของเซลล์คนนี้')}`;
  const keep = a => inBr(a), st = pmStats(D, keep, y), cols = pmCols(true);
  const months = mo ? [mo] : Object.keys(st);
  const ppl = {};
  months.forEach(m => cols.forEach(([c]) => st[m][c].forEach(a => { const p = (ppl[a.sales || 'ไม่ระบุ'] ||= { n: a.sales || 'ไม่ระบุ', bk: 0, cx: 0, dv: 0, inv: 0, cm: 0, tr: 0, cmL: [] }); p[c]++; if (c === 'cm') p.cmL.push(a); })));
  const rows = Object.values(ppl).sort((a, b) => b.dv - a.dv || b.bk - a.bk), bkMax = Math.max(1, ...rows.map(p => p.bk));
  // bookings in the comparison period: the month before (or the same month last year), or last year for a whole year
  const pv = (() => {
    const yoy = S.filters.cmp === 'yoy';
    let pm = null, py = y - 1;
    if (mo) { const [yy, mm] = mo.split('-').map(Number); pm = yoy ? `${yy - 1}-${String(mm).padStart(2, '0')}` : (mm === 1 ? `${yy - 1}-12` : `${yy}-${String(mm - 1).padStart(2, '0')}`); py = Number(pm.slice(0, 4)); }
    const sp = pmStats(D, keep, py), list = pm ? (sp[pm] || {}).bk || [] : Object.values(sp).flatMap(x => x.bk);
    const by = {}; list.forEach(a => { by[a.sales || 'ไม่ระบุ'] = (by[a.sales || 'ไม่ระบุ'] || 0) + 1; });
    return { of: n => by[n] || 0, label: pm ? fmtM(pm) : 'ปี ' + py, long: pm ? (yoy ? 'เดือนเดียวกันปีที่แล้ว' : 'เดือนก่อนหน้า') : 'ปีก่อนหน้า' };
  })();
  const mSel = `<div class="field"><label for="pm-m">เดือน</label><select id="pm-m" data-filter="pmMonth"><option value="">ทั้งปี</option>${Object.keys(st).map(m => `<option value="${m}" ${mo === m ? 'selected' : ''}>${fmtM(m)}</option>`).join('')}</select></div>`;
  return `${head}<div class="flex flex-wrap items-end gap-3 mb-3">${pmYearSel(D)}${mSel}${cmxBtn('', mo)}</div>
    ${dCard(`ยอดแยกเซลล์ ${mo ? fmtM(mo) : 'ปี ' + y}`, `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>เซลล์</th>${cols.map(([c, t]) => `<th class="text-right">${t}</th>${c === 'bk' ? '<th></th>' : ''}`).join('')}<th class="text-right nowrap">จอง ${esc(pv.label)}</th></tr></thead><tbody>
      ${rows.map(p => `<tr><td class="nowrap"><button class="underline decoration-dotted text-left" data-act="pm-who" data-n="${esc(p.n)}">${salesName(p.n)}</button></td>${cols.map(([c]) => `<td class="num text-right ${c === 'bk' || c === 'dv' ? 'font-semibold' : ''}">${pmBtn(p[c], { who: p.n, y, m: mo, c })}${c === 'cm' ? commGapBadge(p.cmL, D) : ''}</td>${c === 'bk' ? `<td style="min-width:80px"><span class="viz-mark block h-3 rounded-r" style="width:${Math.max(2, p.bk / bkMax * 100)}%;background:var(--viz-1)" title="จอง ${p.bk} คัน"></span></td>` : ''}`).join('')}<td class="num text-right text-muted">${pv.of(p.n)} ${p.bk - pv.of(p.n) ? `<span class="text-xs" style="color:var(--${p.bk > pv.of(p.n) ? 'good' : 'bad'})">${p.bk > pv.of(p.n) ? '▲' : '▼'}${Math.abs(p.bk - pv.of(p.n))}</span>` : ''}</td></tr>`).join('') || `<tr><td colspan="${cols.length + 3}" class="text-muted">ไม่มีข้อมูล</td></tr>`}
      </tbody></table></div>`, `เรียงตามยอดส่งมอบ · แถบ = ยอดจองเทียบคนที่มากที่สุด · ${esc(pv.label)} = ${esc(pv.long)} (เลือก "เทียบกับ" ได้ที่แท็บ ยอดจอง) · กดชื่อเพื่อดูรายเดือน · กดตัวเลขเพื่อดูรายคัน`)}
    ${personModelCard(D)}
    ${dCard(`ทุกคนรายเดือน ${y}`, pmMonthTable(D, '*', y, true))}`;
}
function pmModal(m, D) {
  const own = MGR_OF[S.role.role], prev = S.brScope; if (own) S.brScope = own;
  try { return pmModalBody(m, D); } finally { S.brScope = prev; }
}
function pmModalBody(m, D) {
  const y = Number(m.y), keep = a => inBr(a) && (m.who === '*' || a.sales === m.who), st = pmStats(D, keep, y);
  const list = (m.m ? st[m.m][m.c] : Object.values(st).flatMap(x => x[m.c])).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const col = Object.fromEntries(pmCols(true))[m.c] || m.c, mineAll = !isSales();
  const dOf = a => { const e = pmEvents(a, D).find(([c]) => c === m.c); return e ? e[1] : a.date; };
  // a list by month for invoices follows the claim month: say so when a car was moved
  return `<div class="flex items-start justify-between gap-3 mb-3"><div><h2 class="font-head text-xl font-semibold">${col} · ${m.who === '*' ? 'ทุกคน' : esc(m.who)}</h2><p class="text-sm text-muted">${m.m ? fmtM(m.m) : 'ทั้งปี ' + y} · ${fmtN(list.length)} คัน · กดแถวเพื่อเปิดใบจอง</p></div><span class="flex flex-wrap gap-2 justify-end">${['cm', 'inv', 'dv'].includes(m.c) ? cmxBtn(m.who === '*' ? '' : m.who, m.m) : ''}<button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></span></div>
  <div class="scroll-x max-h-[70vh] overflow-auto"><table class="tbl text-sm"><thead><tr><th>วันที่${m.c === 'cm' ? 'ใบกำกับ' : col}</th><th>วันที่จอง</th><th>สาขา</th>${m.who === '*' ? '<th>เซลล์</th>' : ''}<th>ลูกค้า</th>${['inv', 'cm', 'dv'].includes(m.c) ? '<th class="nowrap">ข้อมูลเบิกค่าคอม</th>' : ''}<th>รุ่น เกรด สี</th><th>VIN</th>${['inv', 'cm', 'dv', 'tr'].includes(m.c) ? '<th>รถเก่า</th>' : ''}${['inv', 'cm', 'dv'].includes(m.c) ? '<th class="nowrap">เดือนเบิกค่าคอม</th>' : ''}</tr></thead><tbody>
  ${list.map(a => { if (a.invOnly) { const i = a.inv, nc = 3 + (['inv', 'cm', 'dv'].includes(m.c) ? 1 : 0); return `<tr><td class="nowrap">${fmtD(dOf(a))}</td><td class="nowrap text-muted">–</td><td>${esc(a.br || '')}</td>${m.who === '*' ? `<td class="nowrap">${salesName(a.sales)}</td>` : ''}<td>${mineAll || isMine(a.sales) ? esc(a.cust || '') : '<span class="text-muted">ลูกค้าเซลล์อื่น</span>'}</td>${['inv', 'cm', 'dv'].includes(m.c) ? `<td class="text-xs" style="min-width:12rem;white-space:normal;color:var(--warn)">ไม่มีใบจองในเว็บ · ใบกำกับ ${esc(i.inv || '')}${i.salesIds ? ` · เซลล์แก้ในเว็บ (IDS: ${esc(i.salesIds)})` : ''}</td>` : ''}<td class="nowrap">${esc(a.model || '')} ${esc(gradeShort(a.model, a.grade) || a.grade || '')} ${esc(a.color || '')}</td><td>${a.vin ? vinLink({ vin: a.vin }) : ''}</td>${['inv', 'cm', 'dv', 'tr'].includes(m.c) ? '<td class="text-muted">–</td>' : ''}${['inv', 'cm', 'dv'].includes(m.c) ? `<td class="nowrap text-xs text-muted">${esc(fmtM((i.idate || i.ddate || '').slice(0, 7)))} (เดือนใบกำกับ)</td>` : ''}</tr>`; }
    const t = tradeOf(a); return `<tr class="cursor-pointer" data-act="at-open" data-id="${esc(a.id)}"><td class="nowrap">${fmtD(dOf(a))}</td><td class="nowrap">${fmtD(a.date)}</td><td>${esc(a.delivBr || a.br || '')}</td>${m.who === '*' ? `<td class="nowrap">${salesName(a.sales)}</td>` : ''}<td>${mineAll || isMine(a.sales) ? esc(a.cust || '') : '<span class="text-muted">ลูกค้าเซลล์อื่น</span>'}</td>${['inv', 'cm', 'dv'].includes(m.c) ? `<td style="min-width:12rem;white-space:normal">${commGapCell(a, D)}</td>` : ''}<td class="nowrap">${esc(a.model || '')} ${esc(gradeShort(a.model, a.grade) || a.grade || '')} ${esc(a.color || '')}</td><td class="code text-xs">${esc(atVin(a) || '')}</td>${['inv', 'cm', 'dv', 'tr'].includes(m.c) ? `<td class="text-xs" data-act="nop">${t ? `<span style="color:var(--good)">✓ มีรถเก่า</span> ${esc(tradeTxt(t))}` : canEditBooking(a) ? `<button class="underline" style="color:var(--accent, #2563eb)" data-act="pm-trade" data-id="${esc(a.id)}">＋ เพิ่มรถเก่า</button>` : '<span class="text-muted">–</span>'}</td>` : ''}${['inv', 'cm', 'dv'].includes(m.c) ? `<td class="nowrap" data-act="nop">${commCell(a, D)}</td>` : ''}</tr>`; }).join('') || '<tr><td colspan="8" class="text-muted">ไม่มี</td></tr>'}</tbody></table></div>`;
}

// ---- per-car list for ยอดขายและเป้า: invoices (by invoice date) or deliveries (by delivery date) in the period
function carListRows(D, E, kind) {
  const inR = d => !!d && d >= E.from && d <= E.to, rows = [];
  if (kind === 'inv') {
    D.X.inv.forEach(i => { if (!i.company && inBr(i) && inR(i.idate) && (!i.vin || D.invByVin.get(i.vin) === i || !D.invByVin.get(i.vin))) rows.push({ date: i.idate, idate: i.idate, ddate: i.ddate, br: i.br, vin: i.vin, model: i.model, grade: i.grade, color: i.color, cust: i.cust, sales: i.sales, fin: i.fin, inv: i.inv, src: 'DL' }); });
  } else {
    const seen = new Set();
    D.X.inv.forEach(i => { if (i.company || !inBr(i) || !inR(i.ddate)) return; seen.add(i.vin); rows.push({ date: i.ddate, idate: i.idate, ddate: i.ddate, br: i.br, vin: i.vin, model: i.model, grade: i.grade, color: i.color, cust: i.cust, sales: i.sales, fin: i.fin, inv: i.inv, src: 'DL' }); });
    // deliveries recorded here that the DL file does not have yet
    D.at.forEach(a => { if (a.cancelled || a.demo || !inBr(a)) return; const dv = a.rec.flow && a.rec.flow.delivered, v = atVin(a); if (!dv || !inR(dv.date) || (v && seen.has(v))) return; rows.push({ date: dv.date, idate: null, ddate: dv.date, br: a.delivBr || a.br, vin: v, model: a.model, grade: a.grade, color: a.color, cust: a.cust, sales: a.sales, fin: isCash(a.rec) ? 'ซื้อสด' : (a.rec.finance || ''), inv: '', src: 'บันทึกในระบบ', id: a.id }); });
  }
  return rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
function carListCard(D, E) {
  const kind = S.filters.carList === 'dv' ? 'dv' : 'inv', rows = carListRows(D, E, kind);
  const seg = `<div class="seg mb-3" role="group" aria-label="รายการ">${[['inv', 'ใบกำกับภาษี'], ['dv', 'ส่งมอบ']].map(([k, t]) => `<button data-act="car-list" data-k="${k}" aria-pressed="${kind === k}">${t}</button>`).join('')}</div>`;
  return dCard(`รายการรายคัน <span class="text-muted text-sm font-normal">${kind === 'inv' ? 'ออกใบกำกับ' : 'ส่งมอบ'} ${fmtN(rows.length)} คัน · ${fmtD(E.from)} – ${fmtD(E.to)}</span>`, `<div class="flex flex-wrap items-center justify-between gap-2">${seg}<button class="btn btn-ghost btn-sm mb-3" data-act="car-list-xlsx" ${rows.length ? '' : 'disabled'}>ดาวน์โหลด Excel</button></div>
    <div class="scroll-x max-h-96 overflow-auto"><table class="tbl text-sm"><thead><tr><th>${kind === 'inv' ? 'วันที่ใบกำกับ' : 'วันที่ส่งมอบ'}</th><th>${kind === 'inv' ? 'ส่งมอบ' : 'ใบกำกับ'}</th><th>สาขา</th><th>รุ่น เกรด สี</th><th>VIN</th><th>ลูกค้า</th><th>เซลล์</th><th>ไฟแนนซ์</th><th>เลขที่ใบกำกับ</th></tr></thead><tbody>
    ${rows.slice(0, 500).map(r => `<tr><td class="nowrap">${fmtD(r.date)}</td><td class="nowrap">${fmtD(kind === 'inv' ? r.ddate : r.idate) || '–'}</td><td>${esc(r.br || '')}</td><td class="nowrap">${esc(r.model || '')} ${esc(gradeShort(r.model, r.grade) || r.grade || '')} ${esc(r.color || '')}</td><td>${r.vin ? vinLink({ vin: r.vin }) : ''}</td><td>${esc(r.cust || '')}</td><td class="nowrap">${esc(r.sales || '')}</td><td>${esc(r.fin || '')}</td><td class="code text-xs">${esc(r.inv || '')}${r.src !== 'DL' ? ` <span class="text-xs text-muted">(${esc(r.src)})</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="text-muted">ไม่มีในช่วงนี้</td></tr>'}</tbody></table></div>`,
    'เลือกช่วงเวลาได้ที่แถบด้านบน (เดือนก่อน / เลือกช่วงวันที่) · ใบกำกับและส่งมอบมาจากไฟล์ DL ที่อัปโหลด ข้อมูลเก่าเก็บไว้ไม่หายเมื่ออัปโหลดไฟล์ใหม่ · ส่งมอบรวมรถที่บันทึกส่งมอบในระบบแต่ยังไม่มีใน DL');
}
async function carListXlsx() {
  let X; try { X = await loadXLSX(); } catch (e) { toast('โหลดตัวสร้างไฟล์ Excel ไม่สำเร็จ', 'bad'); return; }
  const D = derive(), E = execData(D), kind = S.filters.carList === 'dv' ? 'dv' : 'inv';
  const prev = S.brScope; if (MGR_OF[S.role.role]) S.brScope = MGR_OF[S.role.role];
  let rows; try { rows = carListRows(D, E, kind); } finally { S.brScope = prev; }
  const aoa = [['วันที่ใบกำกับ', 'วันที่ส่งมอบ', 'สาขา', 'รุ่น', 'เกรด', 'สี', 'VIN', 'ลูกค้า', 'เซลล์', 'ไฟแนนซ์', 'เลขที่ใบกำกับ', 'ที่มา'], ...rows.map(r => [r.idate || '', r.ddate || '', r.br || '', r.model || '', r.grade || '', r.color || '', r.vin || '', r.cust || '', r.sales || '', r.fin || '', r.inv || '', r.src])];
  const wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 6 }, { wch: 22 }, { wch: 14 }, { wch: 6 }, { wch: 20 }, { wch: 28 }, { wch: 22 }, { wch: 10 }, { wch: 12 }, { wch: 12 }];
  X.utils.book_append_sheet(wb, ws, kind === 'inv' ? 'ใบกำกับ' : 'ส่งมอบ');
  const buf = X.write(wb, { type: 'array', bookType: 'xlsx' });
  await docSave(docName(kind === 'inv' ? 'ใบกำกับรายคัน' : 'ส่งมอบรายคัน', S.br || 'ทุกสาขา', `${E.from}_${E.to}`) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

// ---- invoice history: rows an upload no longer carries are kept in yearly archive docs (ids/invold_<br>_<year>)
// DL tables are merged car by car (ตกลง 19/10): a car already stored is updated, a new car is added, and a car the new
// file does not have stays as it was (IDS exports one report at a time: "mine" = invoices to customers with the delivery
// date, "other" = cars sold to other branches, without names). When the new file has no customer/sales name for a car
// that had one, the person saving chooses each time: keep the old names or take the new (empty) ones.
// Recent and undelivered invoices live in ids/invoice_<br>; older delivered ones in yearly ids/invold_<br>_<year>.
function invArchiveDocs(br) { return [...S.ids.entries()].filter(([k]) => k.startsWith(`invold_${br}_`)).map(([, d]) => d); }
function invArchiveRows(br, liveKeys) { return invArchiveDocs(br).flatMap(d => unpack({ cols: d.cols || PACK.invoice, rows: d.rows || [] })).filter(r => !liveKeys.has(invKey(r))); }
function invKey(r) { return (r.other ? 'o|' : 'm|') + (r.vin || 'inv:' + String(r.inv || '').replace(/^0+/, '')); }
function invAllRows(br) { const live = unpack(S.ids.get('invoice_' + br)); return [...live, ...invArchiveRows(br, new Set(live.map(invKey)))]; }
function invNoName(r) { return !r.cust && !r.sales; }
function invSame(a, b) { const n = v => String(v ?? '').replace(/^0+/, '').trim(); return ['inv', 'idate', 'ddate', 'cust', 'sales', 'fin', 'no'].every(k => n(a[k]) === n(b[k])); }
// nameless customer rows that were really an earlier "other" file saved before the two kinds were told apart
// rows saved as customer sales before the buyer was known: nameless (an earlier Other file) or invoiced to another AT branch / Honda dealer
function invStray(m, rows, br) { const vins = new Set(rows.filter(x => x.other).map(x => x.vin)); return [...m.entries()].filter(([, o]) => !o.other && vins.has(o.vin) && (invNoName(o) || IDS.buyerOf(o.cust, br))).map(([k]) => k); }
function invDiff(r) {
  const other = r.kind === 'other', m = new Map(invAllRows(r.br).map(x => [invKey(x), x]));
  const rows = r.rows.map(x => ({ ...x, other: other || x.other || null }));
  const stray = invStray(m, rows, r.br);
  stray.forEach(k => m.delete(k));
  let add = 0, upd = 0, same = 0; const lost = [];
  rows.forEach(x => {
    const o = m.get(invKey(x));
    if (!o) { add++; return; }
    if (invSame(x, o)) same++; else upd++;
    if (invNoName(x) && !invNoName(o)) lost.push({ vin: x.vin, cust: o.cust, sales: o.sales });
  });
  const keys = new Set(rows.map(invKey));
  return { prevN: m.size + stray.length, add, upd, same, keep: [...m.keys()].filter(k => !keys.has(k)).length, lost, stray: stray.length };
}
async function invMergeSave(r) {
  const other = r.kind === 'other', m = new Map(invAllRows(r.br).map(x => [invKey(x), x]));
  invStray(m, r.rows.map(x => ({ ...x, other: other || x.other })), r.br).forEach(k => m.delete(k));
  for (const x0 of r.rows) {
    const x = { ...x0, other: other || x0.other || null }, k = invKey(x), o = m.get(k);
    if (o) {
      if (invNoName(x) && !invNoName(o) && r.nameChoice === 'old') ['cust', 'sales', 'no', 'fin'].forEach(c => { if (!x[c]) x[c] = o[c]; });
      if (!x.ddate && o.ddate) x.ddate = o.ddate; // a delivery already recorded is not undone by a file that lacks it
    }
    m.set(k, x);
  }
  return invStore(r.br, [...m.values()], { asof: r.asof, file: r.file, sheet: r.sheet, warn: r.warn });
}
// every stored invoice of a branch, written back: recent and undelivered in invoice_<br>, older by year in invold_<br>_<year>
async function invStore(br, all, meta) {
  const r = { br, warn: meta.warn || [], file: meta.file, sheet: meta.sheet };
  const rows = all.slice().sort((a, b) => (b.idate || '').localeCompare(a.idate || ''));
  const cur = S.ids.get('invoice_' + r.br) || {};
  const asof = [cur.asof, meta.asof].filter(Boolean).sort().at(-1) || todayISO();
  const mk = list => ({ src: 'invoice', br: r.br, m: null, asof, file: r.file ?? cur.file ?? null, sheet: r.sheet ?? cur.sheet ?? null, n: list.length, ...pack('invoice', list), warn: r.warn.slice(0, 20), ...actor() });
  let days = 240, live, old, doc;
  for (;;) {
    const cut = addDays(todayISO(), -days);
    live = rows.filter(x => !x.idate || x.idate >= cut || !x.ddate); old = rows.filter(x => !(!x.idate || x.idate >= cut || !x.ddate));
    doc = mk(live);
    if (utf8len(doc) <= 240000 || days <= 20) break;
    days = Math.floor(days / 2);
  }
  if (utf8len(doc) > 250000) { toast(`ตาราง DL ${r.br} ใหญ่เกินที่เก็บได้`, 'bad'); return false; }
  const byY = {}; old.forEach(x => { (byY[(x.idate || '0000').slice(0, 4)] ||= []).push(x); });
  const years = new Set([...Object.keys(byY), ...invArchiveDocs(r.br).map(d => String(d.y))]);
  for (const y of years) {
    const rs = (byY[y] || []).sort((a, b) => (a.idate || '').localeCompare(b.idate || ''));
    const id = `invold_${r.br}_${y}`;
    if (!rs.length && !S.ids.get(id)) continue;
    if (!await write('ids', id, { src: 'invold', br: r.br, y: Number(y), n: rs.length, cols: PACK.invoice, rows: rs.map(x => PACK.invoice.map(c => x[c] ?? null)), ...actor() })) return false;
  }
  return await write('ids', 'invoice_' + r.br, doc);
}
Object.assign(ACTIONS, {
  'pm-cell'(el) { S.modal = { kind: 'pm', who: el.dataset.who, y: el.dataset.y, m: el.dataset.m || '', c: el.dataset.c }; render(); },
  'pm-who'(el) { S.filters.pmSales = el.dataset.n || ''; render(); },
  'car-list'(el) { S.filters.carList = el.dataset.k; render(); },
  'car-list-xlsx'() { carListXlsx(); }
});

// the claim month (managers / the executive choose; the seller only sees it): around the invoice month, else the delivery recorded
// here, else this month (a customer who has the car before IDS invoices it, 11/11)
function commBase(a, D) {
  const i = D.invByVin.get(atVin(a)), id = i && !i.company ? i.idate || i.ddate : null;
  return { d: id || (a.flow && a.flow.deliveredDate) || null, inv: !!id };
}
function commCell(a, D) {
  const cmo = claimMonthOf(a, D), pf = payFullDate(a);
  if (cmo && cmo.pay) return `<span title="นับตามเดือนที่ลูกค้าชำระครบ">รอบ ${esc(fmtM(cmo.m))} <span class="text-xs text-muted">(${cmo.moved ? `ย้ายจากรอบ ${esc(fmtM(cmo.pm))} · ` : ''}ชำระครบ ${fmtD(pf)})</span></span>`;
  if (!cmo && !pf && (soldInv(a, D) || (a.flow && a.flow.deliveredDate))) return '<span class="text-xs" style="color:var(--warn)">ลูกค้ายังชำระไม่ครบ</span>';
  // 15/12: the default month is the month paid in full (the invoice month when no payment is recorded)
  const b0 = commBase(a, D), b = pf ? { d: pf, inv: true } : b0, im = (b.d || D.today).slice(0, 7), cm = a.rec.comm_month || '', dflt = b.inv ? im : '', imLab = pf ? ' (เดือนชำระครบ)' : ' (เดือนใบกำกับ)';
  const lab = k => esc(fmtM(k));
  if (!perms().approve || !perms().write) return cm ? `<span style="color:${cm !== dflt ? 'var(--warn)' : 'inherit'}">${lab(cm)}</span>` : b.inv ? `<span class="text-muted">${lab(im)}</span>` : '<span class="text-muted">ยังไม่เบิก</span>';
  const opts = commMonths(b.d || D.today);
  if (cm && !opts.includes(cm)) opts.push(cm);
  return `<select class="text-xs p-1 rounded border border-line" style="background:var(--surface)${cm && cm !== dflt ? ';color:var(--warn);font-weight:600' : ''}" data-cm="${esc(a.id)}" aria-label="เดือนที่เซลล์เบิกค่าคอม">
    ${b.inv ? '' : `<option value="" ${cm ? '' : 'selected'}>ยังไม่เบิก (รอใบกำกับ IDS)</option>`}${opts.map(k => `<option value="${b.inv && k === im ? '' : k}" ${(cm || dflt) === k ? 'selected' : ''}>${lab(k)}${b.inv && k === im ? imLab : ''}</option>`).join('')}</select>`;
}
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t || !t.dataset || !t.dataset.cm || !perms().approve) return;
  const id = t.dataset.cm, v = t.value || null;
  const r = await saveBk(id, 'เดือนเบิกค่าคอม', v ? `นับในเดือน ${fmtM(v)}` : 'นับตามเดือนชำระครบ', x => { if (v) x.comm_month = v; else delete x.comm_month; });
  if (r) { toast(v ? `เบิกค่าคอมคันนี้ในเดือน ${fmtM(v)}` : 'เบิกค่าคอมตามเดือนที่ชำระครบ (ไม่มีข้อมูลชำระ = เดือนใบกำกับ)'); render(); }
});
// no trade-in recorded: open the booking with its trade-in box ready to fill (11/11)
Object.assign(ACTIONS, { 'pm-trade'(el) { ACTIONS['at-open']({ dataset: { id: el.dataset.id } }); if (S.modal) { S.modal.tradeEdit = true; S.modal.tr = null; if (typeof tradeFilesClear === 'function') tradeFilesClear(); render(); } } });
