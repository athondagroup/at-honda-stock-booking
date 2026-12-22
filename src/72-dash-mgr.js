// ------------------------------------------------------------------ managers' and executive's dashboard tabs (13/10)
// ยอดขายและเป้า: target vs invoices (Honda's reward counts invoices), bookings vs deliveries (cars actually handed over),
// invoiced but not yet delivered. วิเคราะห์: booking mix and trend, sales ranking, cancellations, finance, stock age, trade-ins.
// Only function declarations here: the first render runs before this part of the file.
function campCan() { try { return campUpCan(); } catch (e) { return false; } }   // campUpCan is a const defined later: the first draw runs before it
function dashTabs() {
  const r = S.role.role, admin = r === 'admin', exec = r === 'exec';
  if (!exec && !MGR_OF[r] && !(admin && campCan())) return '';
  const cur = dashSub();
  // two levels (27/10): สรุปผู้บริหาร · ภาพรวมขาย (ยอดจอง / ยอดขาย / รายบุคคล / คิวรถ) · บัญชี (FOC/ส่วนลด / รายงานสรุปแคมเปญ)
  const ac = ['ac', 'บัญชี', [['acct', 'FOC / ส่วนลด'], ...(exec ? [['poreq', 'คำขอแก้ FOC']] : []), ...(campCan() ? [['camp', 'รายงานสรุปแคมเปญ']] : [])]];
  const groups = admin ? [['ov', 'ภาพรวม', [['exec', 'ภาพรวม']]], ['ac', 'รายงานสรุปแคมเปญ', [['camp', 'รายงานสรุปแคมเปญ']]]]
    : exec ? [['ex', 'สรุปผู้บริหาร', [['exec', 'สรุปผู้บริหาร']]], ['ov', 'ภาพรวมขาย', [['book', 'ยอดจอง'], ['sales', 'ยอดขาย'], ['person', 'รายบุคคล'], ['ops', 'คิวรถ'], ['cars', 'รถยนต์']]], ac]
    : [['ops', 'คิวรถและภาพรวมสาขา', [['ops', 'คิวรถและภาพรวมสาขา']]], ['cr', 'รถยนต์', [['cars', 'รถยนต์']]], ['ov', 'ภาพรวมขาย', [['book', 'ยอดจอง'], ['sales', 'ยอดขาย'], ['person', 'รายบุคคล']]], ac];   // a manager still lands on คิวรถและภาพรวมสาขา
  const act = groups.find(g => g[2].some(x => x[0] === cur)) || groups[0], btn = (k, t, on) => `<button data-act="sub" data-key="dash" data-sub="${k}" aria-pressed="${on}">${t}</button>`;
  return `<div class="flex flex-wrap items-center justify-between gap-2 mb-4"><div class="flex flex-col items-start gap-2"><div class="seg" role="group" aria-label="หัวข้อ">${groups.map(g => btn(g[2][0][0], g[1], g === act)).join('')}</div>${act[2].length > 1 ? `<div class="seg" role="group" aria-label="มุมมอง">${act[2].map(([k, t]) => btn(k, t, cur === k)).join('')}</div>` : ''}</div>${admin ? '' : dioBtn()}</div>`;
}
// a manager sees sales, targets and analysis only for the branches they look after; the executive sees all
function dashScoped(D, sub) {
  const own = MGR_OF[S.role.role], keep = S.br;
  if (own) { S.brScope = own; if (S.br && !own.includes(S.br)) S.br = ''; }
  try { return sub === 'sales' ? dashSalesTarget(D) : sub === 'acct' ? dashAcct(D) : sub === 'person' ? dashPerson(D) : sub === 'cars' ? dashCars(D) : dashBook(D); } finally { S.brScope = null; if (own && keep && !own.includes(keep)) S.br = keep; }
}
// วิเคราะห์ was spread over ยอดจอง and ยอดขาย (14/10): a saved 'ana' opens ยอดจอง
function dashSub() { let s = S.sub.dash || 'exec'; if (s === 'ana') s = 'book'; if (s === 'camp' && !campCan()) s = 'exec'; if (S.role.role === 'exec' || S.role.role === 'admin') return s; return ['sales', 'book', 'acct', 'person', 'camp', 'cars'].includes(s) ? s : 'ops'; }
function monthsIn(from, to) { const out = []; let d = from.slice(0, 7); while (d <= to.slice(0, 7)) { out.push(d); const [y, m] = d.split('-').map(Number); d = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; } return out; }
function dCard(title, body, note) { return `<section class="bg-surface border border-line rounded-lg p-4 min-w-0"><h2 class="font-head font-semibold mb-2">${title}</h2>${body}${note ? `<p class="text-xs text-muted mt-2">${note}</p>` : ''}</section>`; }
function pctOf(a, b) { return b ? Math.round(a / b * 100) : 0; }
function periodBar(E) { const [pf, pt] = prevRange(E.from, E.to); return `<div class="flex flex-wrap gap-3 items-end mb-4">${periodPicker()}${cmpSel()}<span class="text-sm text-muted pb-2">${fmtD(E.from)} – ${fmtD(E.to)} เทียบ ${fmtD(pf)} – ${fmtD(pt)}</span></div>${brSeg()}`; }
function rangeInputs(E) {
  if (E.key !== 'custom') return '';
  const f = S.filters.eFrom || '', t = S.filters.eTo || '', bad = f && t && f > t;
  return `<div class="flex flex-wrap gap-2 items-end"><div class="field"><label for="e-from">ตั้งแต่วันที่</label><input id="e-from" type="date" data-filter="eFrom" value="${esc(f)}" max="${D0today()}"></div>
    <div class="field"><label for="e-to">ถึงวันที่</label><input id="e-to" type="date" data-filter="eTo" value="${esc(t)}" max="${D0today()}"></div>
    ${bad ? '<span class="text-sm" style="color:var(--bad)">วันเริ่มต้องไม่หลังวันสิ้นสุด</span>' : !(f && t) ? '<span class="text-sm text-muted">เลือกทั้ง 2 วัน (ระหว่างนี้แสดงทั้งปี)</span>' : ''}</div>`;
}
function D0today() { return todayISO(); }

// ---- target vs invoices, monthly, for the charts (also used on สรุปผู้บริหาร)
function tgtSeries(E) {
  const ms = monthsIn(E.from, E.to), bk = ms.map(k => ({ k, label: monLabel(k), test: x => x.slice(0, 7) === k }));
  const tv = ms.map(m => tgtOf(m)), iv = bk.map(b => E.count(E.invoiced, b));
  return { ms, bk, tv, iv };
}
function tgtChart(E, id) {
  if (E.invoiced) return tgtBranchView(E);
  const T = tgtSeries(E), has = T.tv.some(Boolean);
  const chart = colChart(id, T.bk, [{ name: 'เป้า (ใบกำกับ)', color: '--viz-1', values: T.tv }, { name: 'ยอดขาย (ใบกำกับภาษี)', color: '--viz-3', values: T.iv, drill: { m: 'invoiced' } }], { range: [E.from, E.to], label: 'เป้าเทียบยอดใบกำกับภาษี' });
  const pr = `<div class="scroll-x"><table class="tbl text-sm mt-2"><thead><tr><th></th>${T.bk.map(b => `<th class="text-right">${esc(b.label)}</th>`).join('')}</tr></thead><tbody><tr><td class="nowrap">% ทำได้</td>${T.tv.map((t, i) => `<td class="num text-right" ${t && T.iv[i] < t ? 'style="color:var(--bad)"' : t ? 'style="color:var(--good)"' : ''}>${t ? pctOf(T.iv[i], t) + '%' : '–'}</td>`).join('')}</tr></tbody></table></div>`;
  return chart + pr + (has ? '' : `<p class="text-sm mt-2" style="color:var(--warn)">ยังไม่ได้ใส่เป้าของช่วงนี้${tgtCanEdit() ? ' กด "ใส่ / แก้เป้า"' : ''}</p>`);
}
function bookDelivChart(E, id) {
  return colChart(id, E.buckets, [{ name: 'ยอดจอง', color: '--viz-1', drill: { m: 'bk' }, values: E.buckets.map(b => E.count(E.booked, b)) }, { name: 'ยอดขาย (ส่งมอบ)', color: '--viz-2', drill: { m: 'sales' }, values: E.buckets.map(b => E.count(E.sales, b)) }], { range: [E.from, E.to], label: 'ยอดจองเทียบยอดส่งมอบ' });
}
// this month: target, invoices so far, projection and the pace needed (invoices only reach as far as the DL file)
function monthPace(D, E) {
  const m = D.today.slice(0, 7), t = tgtOf(m);
  const inv = D.X.inv.filter(i => i.idate && !i.other && i.idate.slice(0, 7) === m && inBr(i)).length;   // company cars count in the invoice sales (the target)
  const dim = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
  const asof = E.dlAsof && E.dlAsof.slice(0, 7) === m ? E.dlAsof : null;
  const day = asof ? Number(asof.slice(8)) : 0, left = dim - Number(D.today.slice(8)) + 1;
  const proj = day ? Math.round(inv / day * dim) : null, need = t && left > 0 ? Math.max(0, Math.ceil((t - inv) / left * 10) / 10) : null;
  return { m, t, inv, proj, need, asof, left };
}
function invWaitingList(D) {
  // the latest invoice per car only: a car invoiced again (e.g. a cancelled and re-issued invoice) counts once, by its newest invoice
  // a booking marked delivered only in the form sheet (not in the web, and no delivery date in DL) still counts here:
  // IDS has not been told the car was handed over (22/10)
  const webDone = a => !!(a && a.done && a.flow && a.flow.done && a.flow.done.delivered);
  return D.X.inv.filter(i => !i.company && !i.archived && i.idate && !i.ddate && inBr(i) && (!i.vin || D.invByVin.get(i.vin) === i) && !(i.vin && webDone(carBookingOf(i.vin, D))))
    .map(i => { const a = i.vin ? carBookingOf(i.vin, D) : null; return { ...i, age: daysBetween(i.idate, D.today), sheetDone: !!(a && a.done && !webDone(a)) }; }).sort((a, b) => b.age - a.age);
}
function dashSalesTarget(D) {
  const E = execData(D), P = monthPace(D, E), W = invWaitingList(D);
  const ms = monthsIn(E.from, E.to);
  const models = [...new Set([...tgtRows().filter(r => ms.includes(r.m) && inBr(r)).map(r => r.model), ...E.invoiced.map(s => s.model).filter(Boolean)])];
  // % of target only counts invoices in the months that have a target for that row
  const inTm = (s, f) => tgtOf(s.date.slice(0, 7), f.br, f.model) > 0;
  const mrow = models.map(md => ({ md, t: ms.reduce((n, m) => n + tgtOf(m, null, md), 0), i: E.invoiced.filter(s => s.model === md).length, it: E.invoiced.filter(s => s.model === md && inTm(s, { model: md })).length, d: E.sales.filter(s => s.model === md).length, b: E.booked.filter(a => a.model === md).length }))
    .sort((a, b) => tgtRank(a.md) - tgtRank(b.md) || b.t - a.t || b.i - a.i);
  const brRows = BRS.filter(b => inBr({ br: b })).map(b => ({ b, t: ms.reduce((n, m) => n + tgtOf(m, b), 0), i: E.invoiced.filter(s => s.br === b).length, it: E.invoiced.filter(s => s.br === b && inTm(s, { br: b })).length, d: E.sales.filter(s => s.br === b).length, bk: E.booked.filter(a => a.br === b).length }));
  const ageB = [[0, 7], [8, 14], [15, 30], [31, 9999]].map(([a, z]) => ({ l: z > 999 ? 'เกิน 30 วัน' : `${a}–${z} วัน`, n: W.filter(w => w.age >= a && w.age <= z).length, bad: a > 14 }));
  const tT = mrow.reduce((n, r) => n + r.t, 0), tI = E.invoiced.length, tIt = E.invoiced.filter(s => inTm(s, {})).length;
  // when the chosen period does not include the current month, the tiles follow the chosen period (the pace tiles only make sense for the running month)
  const perOnly = !(E.from.slice(0, 7) <= P.m && E.to.slice(0, 7) >= P.m), pT = ms.reduce((n, m) => n + tgtOf(m), 0), perLbl = ms.length === 1 ? `(${monLabel(ms[0])})` : `(${fmtD(E.from)} – ${fmtD(E.to)})`;
  const IV = ivsData(D, E), ivm = ym => IV.ms.find(m => m.ym === ym && m.has);
  const pctCell = (i, t) => t ? `<span style="color:var(--${i >= t ? 'good' : 'bad'})">${pctOf(i, t)}%</span>` : '–';
  return `${pageHead('ยอดขายและเป้า', `ใบกำกับภาษี = ยอดที่แจ้งขายกับฮอนด้า (ใช้คิดเงินรางวัล) · ส่งมอบ = รถที่ปล่อยให้ลูกค้าจริง · ${fmtD(E.from)} – ${fmtD(E.to)}`, tgtCanEdit() ? '<button class="btn btn-red" data-act="tgt-open">ใส่ / แก้เป้า</button>' : '')}
  ${dashTabs()}${periodBar(E)}
  ${tgtAdjCard(D)}
  ${perOnly ? tiles([
    tile(`เป้า ${perLbl}`, pT ? fmtN(pT) : '–', { sub2: pT ? 'คัน ใบกำกับภาษี' : 'ยังไม่ได้ใส่เป้า' }),
    tile('ใบกำกับในช่วงที่เลือก', fmtN(E.invoiced.length), { drill: { m: 'invoiced', from: E.from, to: E.to }, tone: pT ? (E.invoiced.length >= pT ? 'good' : '') : '', sub2: pT ? `ขาด ${fmtN(Math.max(0, pT - E.invoiced.length))} คัน` : `DL ถึง ${E.dlAsof ? fmtD(E.dlAsof) : 'ยังไม่มี'}` }),
    tile('ทำได้ % ของเป้า (Honda)', IV.tFile ? pctOf(IV.hondaN, IV.tFile) + '%' : '–', { tone: IV.tFile ? (IV.hondaN >= IV.tFile ? 'good' : 'bad') : '', sub2: IV.none ? 'รออัปไฟล์ Honda' : `ยอด Honda ${IV.hondaN} ÷ เป้า${IV.all ? '' : ' (เฉพาะเดือนที่อัปไฟล์)'}` }),
    tile('ส่งมอบในช่วงที่เลือก', fmtN(E.sales.length), { sub2: 'นับตามวันที่ส่งมอบ' }),
    tile('ออกใบกำกับแล้ว ยังไม่ส่งมอบ (ตอนนี้)', fmtN(W.length), { tone: W.some(w => w.age > 14) ? 'warn' : '', sub2: `เกิน 14 วัน ${fmtN(W.filter(w => w.age > 14).length)} คัน` })
  ], 'lg:grid-cols-5') : tiles([
    tile(`เป้าเดือนนี้ (${monLabel(P.m)})`, P.t ? fmtN(P.t) : '–', { sub2: P.t ? 'คัน ใบกำกับภาษี' : 'ยังไม่ได้ใส่เป้า' }),
    tile('ใบกำกับเดือนนี้ (DL)', fmtN(P.inv), { drill: { m: 'invoiced', from: P.m + '-01', to: D.today }, tone: P.t ? (P.inv >= P.t ? 'good' : '') : '', sub2: (() => { const h = ivm(P.m), base = P.asof ? `DL ถึง ${fmtD(P.asof)}` : 'ยังไม่มี DL ของเดือนนี้'; return h ? (P.t ? `Honda ${h.honda} คัน · ${pctOf(h.honda, P.t)}% ของเป้า` : `Honda ${h.honda} คัน`) : base + ' · รออัปไฟล์ Honda'; })() }),
    tile('คาดการณ์สิ้นเดือน', P.proj === null ? '–' : fmtN(P.proj), { tone: P.t && P.proj !== null ? (P.proj >= P.t ? 'good' : 'bad') : '', sub2: P.asof ? `ตามอัตราถึง ${fmtD(P.asof)}` : 'ต้องอัปโหลด DL เดือนนี้' }),
    tile('ต้องออกใบกำกับต่อวัน', P.need === null ? '–' : fmtN(P.need), { sub2: P.need === null ? '' : `อีก ${P.left} วันรวมวันนี้${P.asof && P.asof < D.today ? ` · ใบกำกับนับถึง ${fmtD(P.asof)}` : !P.asof ? ' · ยังไม่มี DL เดือนนี้' : ''}` }),
    tile('ออกใบกำกับแล้ว ยังไม่ส่งมอบ', fmtN(W.length), { tone: W.some(w => w.age > 14) ? 'warn' : '', sub2: `เกิน 14 วัน ${fmtN(W.filter(w => w.age > 14).length)} คัน` })
  ], 'lg:grid-cols-5')}
  ${ivsCard(D, E)}
  <div class="grid lg:grid-cols-2 gap-5 mb-5">
    <div class="lg:col-span-2">${dCard('เป้า เทียบ ยอดขาย (ใบกำกับภาษี)', tgtChart(E, 'tg1'), 'ใบกำกับนับตามวันที่ออกใบกำกับในไฟล์ DL รวมรถบริษัท')}</div>
    ${dCard('ยอดจอง เทียบ ยอดขาย (ส่งมอบ)', bookDelivChart(E, 'tg2'), `ยอดจองนับจากฟอร์ม AT ตามวันที่จอง · ส่งมอบนับตามวันที่ส่งมอบ${E.dlAsof ? ` · DL ถึง ${fmtD(E.dlAsof)}` : ''}`)}
  </div>
  <div class="grid lg:grid-cols-2 gap-5 mb-5">
    ${dCard('แยกสาขา', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>สาขา</th><th>ข้อมูล DL ถึง</th><th class="text-right">เป้า</th><th class="text-right">ใบกำกับ</th><th class="text-right">% เป้า</th><th class="text-right">ส่งมอบ</th><th class="text-right">จอง</th></tr></thead><tbody>
      ${brRows.map(r => `<tr><td><b>${r.b}</b> <span class="text-xs text-muted">${BR[r.b].name}</span></td><td class="nowrap">${freshChip(r.b, D)}</td><td class="num text-right">${r.t ? fmtN(r.t) : '–'}</td><td class="num text-right font-semibold">${drillNum(r.i, { m: 'invoiced', br: r.b, from: E.from, to: E.to })}</td><td class="num text-right">${pctCell(r.it, r.t)}</td><td class="num text-right">${drillNum(r.d, { m: 'sales', br: r.b, from: E.from, to: E.to })}</td><td class="num text-right">${drillNum(r.bk, { m: 'bk', br: r.b, from: E.from, to: E.to })}</td></tr>`).join('')}</tbody></table></div>`, '% เป้า นับเฉพาะใบกำกับในเดือนที่มีเป้า')}
    ${dCard('ออกใบกำกับแล้ว ยังไม่ส่งมอบ', `<div class="flex flex-wrap gap-2 mb-2 text-sm">${ageB.map(a => `<span class="inline-flex items-center gap-1">${chip(a.l, a.bad && a.n ? 'warn' : 'neutral')}<b class="num">${a.n}</b></span>`).join('')}</div>
      <div class="border border-line rounded-lg divide-y divide-line max-h-72 overflow-auto">${W.slice(0, 30).map(w => `<div class="p-2 px-3 text-sm flex flex-wrap gap-x-3 items-center">${w.vin ? vinLink({ vin: w.vin }) : '<span class="text-muted">ไม่มีเลขตัวถัง</span>'}<span>${esc(w.model || '')} ${esc(gradeShort(w.model, w.grade) || '')}</span><span class="text-muted">${esc(w.br)} · ใบกำกับ ${fmtD(w.idate)}${isSales() ? '' : ` · ${esc(w.cust || '')}`} · ${esc(w.sales || '')}</span><span class="ml-auto flex items-center gap-2"><span class="num ${w.age > 14 ? 'font-semibold' : ''}" ${w.age > 14 ? 'style="color:var(--warn)"' : ''}>${w.age} วัน</span>${w.vin ? delivBtn(carAny(w.vin, D) || { vin: w.vin }, D) : ''}</span></div>`).join('') || '<div class="p-3 text-sm text-muted">ไม่มี</div>'}</div>`, 'กด "ส่งมอบ" เพื่อบันทึกการส่งมอบก่อนอัปเดตไฟล์ IDS · รายการเดียวกันอยู่ที่หน้าสต็อกด้วย')}
  </div>
  ${dCard(`แยกรุ่น <span class="text-muted text-sm font-normal">เป้า ${fmtN(tT)} · ใบกำกับในเดือนที่มีเป้า ${fmtN(tIt)} (${tT ? pctOf(tIt, tT) + '%' : '–'}) · ใบกำกับทั้งช่วง ${fmtN(tI)}</span>`, `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th class="text-right">เป้า</th><th class="text-right">ใบกำกับ</th><th class="text-right">% เป้า</th><th class="text-right">ส่งมอบ</th><th class="text-right">จอง</th></tr></thead><tbody>
    ${mrow.map(r => `<tr><td class="nowrap">${esc(r.md)}</td><td class="num text-right">${r.t ? fmtN(r.t) : '–'}</td><td class="num text-right font-semibold">${drillNum(r.i, { m: 'invoiced', model: r.md, from: E.from, to: E.to })}</td><td class="num text-right">${pctCell(r.it, r.t)}</td><td class="num text-right">${drillNum(r.d, { m: 'sales', model: r.md, from: E.from, to: E.to })}</td><td class="num text-right">${drillNum(r.b, { m: 'bk', model: r.md, from: E.from, to: E.to })}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีข้อมูลในช่วงนี้</td></tr>'}</tbody></table></div>`)}
  ${salesCompare(D, E)}
  ${carListCard(D, E)}
  ${(A => `<div class="grid lg:grid-cols-2 gap-5 my-5">${A.lead}</div>${A.trade}`)(dashAna(D, true))}`;
}

// ---- analysis: what customers book, who sells, what falls through, what sits in stock
// the period a number is compared with (ตกลง 14/10), chosen next to the period buttons:
//  'prev' (default): this month so far → the same days of last month · a whole month → the month before ·
//                    this quarter → the same days of last quarter · this year → the same days of last year ·
//                    a chosen range → the same number of days right before it
//  'yoy': the same dates one year earlier
function prevRange(from, to) {
  const shift = (d, months) => { const [y, m, dd] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + months, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(dd, last)).padStart(2, '0')}`; };
  const monthEnd = d => { const [y, m] = d.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
  if (S.filters.cmp === 'yoy') return [shift(from, -12), to === monthEnd(to) ? monthEnd(shift(to, -12)) : shift(to, -12)];
  const span = pSpan();
  if (span) return [shift(from, -span), to === monthEnd(to) ? monthEnd(shift(to, -span)) : shift(to, -span)];
  const n = daysBetween(from, to) + 1; const e = new Date(Date.parse(from + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10); const st = new Date(Date.parse(e + 'T00:00:00Z') - (n - 1) * 864e5).toISOString().slice(0, 10); return [st, e];
}
function cmpSel() { return `<div class="field"><label for="e-cmp">เทียบกับ</label><select id="e-cmp" data-filter="cmp"><option value="prev" ${S.filters.cmp !== 'yoy' ? 'selected' : ''}>ช่วงก่อนหน้า (เดือน / ไตรมาส / ปีก่อน)</option><option value="yoy" ${S.filters.cmp === 'yoy' ? 'selected' : ''}>ช่วงเดียวกันปีที่แล้ว</option></select></div>`; }
function mixTable(rows, title, unit = 'จอง') {
  const tot = rows.reduce((n, r) => n + r.n, 0);
  return `<div class="min-w-0"><h3 class="font-medium mb-1">${title}</h3><div class="scroll-x"><table class="tbl text-sm"><thead><tr><th></th><th class="text-right">${unit}</th><th class="text-right">%</th><th class="text-right">ช่วงก่อน</th><th class="text-right">เปลี่ยน</th></tr></thead><tbody>
    ${rows.slice(0, 12).map(r => { const d = r.n - r.p; return `<tr><td style="min-width:9rem">${esc(r.k)}</td><td class="num text-right font-semibold">${fmtN(r.n)}</td><td class="num text-right text-muted">${pctOf(r.n, tot)}%</td><td class="num text-right text-muted">${fmtN(r.p)}</td><td class="num text-right nowrap" style="color:var(--${d > 0 ? 'good' : d < 0 ? 'bad' : 'muted'})">${d > 0 ? '+' : ''}${d}${r.p ? ` (${d > 0 ? '+' : ''}${Math.round(d / r.p * 100)}%)` : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div></div>`;
}
function mixOf(cur, prev, key) {
  const c = {}, p = {}; cur.forEach(a => { const k = key(a) || 'ไม่ระบุ'; c[k] = (c[k] || 0) + 1; }); prev.forEach(a => { const k = key(a) || 'ไม่ระบุ'; p[k] = (p[k] || 0) + 1; });
  return [...new Set([...Object.keys(c), ...Object.keys(p)])].map(k => ({ k, n: c[k] || 0, p: p[k] || 0 })).sort((a, b) => b.n - a.n || b.p - a.p);
}
// the finance company: what the sales confirmed, the booking form, or the invoice in DL (old form bookings have none)
function finKey(a, D) { if (isCash(a.rec)) return 'ซื้อสด'; const k0 = finKey0(a, D); return k0 === 'HLTC' && a.rec.dsp ? 'HLTC · DSP' : k0; }
function finKey0(a, D) { const v = atVin(a), i = v && D && D.invByVin.get(v); return String((a.rec.flow && a.rec.flow.fin && a.rec.flow.fin.company) || a.rec.finance || (i && i.fin) || 'ไฟแนนซ์ (ยังไม่ระบุบริษัท)').toUpperCase(); }
function atVin(a) { return (a.match && a.match.vin) || (a.rec.flow && a.rec.flow.assign && a.rec.flow.assign.vin) || a.logVin || null; }
// รถยนต์ (28/10): what the stock tells about the cars, moved here from ยอดขาย
// 3/12: [สต็อก | โควต้า] — the quota view values one month's quota not in stock yet: ยังไม่เข้า (no VIN) and กำลังเข้า (VIN, not
// arrived) apart. A quota car that arrived (matched to stock) or was sold is counted in the stock value instead, never twice.
const thMon = m => m && m.includes('-') ? monLabel(m) : m || '–';
function carValMonths(D) { return [...new Set(D.quota.filter(q => q.m && inBr(q)).map(q => q.m))].sort(); }
function carValState(D) {
  const v = S.carVal = S.carVal || { mode: 'stock', m: '' }, ms = carValMonths(D), cur = D.today.slice(0, 7);
  if (!ms.includes(v.m)) v.m = ms.includes(cur) ? cur : ms.filter(m => m > cur)[0] || ms.at(-1) || cur;
  return { v, ms };
}
function quotaValue(D, m) {
  const qs = D.quota.filter(q => q.m === m && inBr(q)), pr = q => { const p = carListPrice(q.vin, q.model, q.grade, q.color, D); return p ? Number(p.price) || 0 : 0; };
  const z = () => ({ n: 0, v: 0, fn: 0, fv: 0 }), tot = { w: z(), i: z(), a: z() }, rows = new Map(); let noPrice = 0;
  for (const q of qs) {
    const k = q.st === 'waiting' ? 'w' : q.st === 'vin' ? 'i' : 'a', v = pr(q); if (!v && k !== 'a') noPrice++;
    const r = rows.get(q.model || 'ไม่ระบุ') || { k: q.model || 'ไม่ระบุ', w: z(), i: z(), a: z() };
    for (const o of [r[k], tot[k]]) { o.n++; o.v += v; if (q.open) { o.fn++; o.fv += v; } }
    rows.set(r.k, r);
  }
  return { rows: [...rows.values()].filter(r => r.w.n || r.i.n).sort((a, b) => (b.w.v + b.i.v) - (a.w.v + a.i.v)), tot, n: qs.length, noPrice };
}
function carValBar(D) {
  const { v, ms } = carValState(D);
  return `<div class="flex flex-wrap items-center gap-2 mb-3"><div class="seg" role="group" aria-label="มูลค่า">${[['stock', 'สต็อก'], ['quota', 'โควต้า']].map(([k, t]) => `<button data-act="carval-mode" data-k="${k}" aria-pressed="${v.mode === k}">${t}</button>`).join('')}</div>
    ${v.mode === 'quota' ? `<select class="p-2 rounded-lg border border-line text-sm" style="background:var(--surface)" data-carval="m" aria-label="เดือนโควต้า">${ms.map(m => `<option value="${m}" ${m === v.m ? 'selected' : ''}>เดือน ${thMon(m)}</option>`).join('')}</select>` : ''}</div>`;
}
function dashQuotaVal(D, V) {
  const { v } = carValState(D), m = v.m, Q = quotaValue(D, m), T = Q.tot, sp = st => ({ m: 'qval', qm: m, qst: st, label: `โควต้า ${thMon(m)}` });
  const cell = (o, st, model) => o.n ? `${drillNum(o.n, { ...sp(st), model })} <span class="text-muted">คัน</span>` : '–';
  return `${tiles([
    tile('โควต้ายังไม่เข้า <span class="text-xs">(ยังไม่มีเลขตัวถัง)</span>', fmtN(T.w.n), { tone: T.w.n ? 'warn' : '', drill: T.w.n ? sp('waiting') : null, sub2: `ว่างขายได้ ${fmtN(T.w.fn)} คัน` }),
    tile('โควต้ากำลังเข้า <span class="text-xs">(มีเลขตัวถังแล้ว)</span>', fmtN(T.i.n), { drill: T.i.n ? sp('vin') : null, sub2: `ว่างขายได้ ${fmtN(T.i.fn)} คัน` }),
    tile('มูลค่ายังไม่เข้า (ราคาขาย)', fmtB(T.w.v), { sub2: `ว่างขายได้ ${fmtB(T.w.fv)}` }),
    tile('มูลค่ากำลังเข้า (ราคาขาย)', fmtB(T.i.v), { sub2: `ว่างขายได้ ${fmtB(T.i.fv)}` }),
    tile('เข้าแล้ว → ย้ายไปสต็อก', fmtN(T.a.n), { drill: T.a.n ? sp('in') : null, sub2: `จากโควต้า ${thMon(m)} ${fmtN(Q.n)} คัน · นับในมูลค่าสต็อกแล้ว` }),
    tile(`รวม สต็อก + โควต้า ${thMon(m)}`, fmtB(V.tot.v + T.w.v + T.i.v), { sub2: `สต็อก ${fmtB(V.tot.v)} + โควต้า ${fmtB(T.w.v + T.i.v)}` })
  ], 'sm:grid-cols-2 lg:grid-cols-3')}
  ${dCard(`มูลค่าโควต้า ${thMon(m)} แยกรุ่น`, Q.rows.length ? `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th class="text-right">ยังไม่เข้า</th><th class="text-right">มูลค่า</th><th class="text-right">กำลังเข้า</th><th class="text-right">มูลค่า</th><th class="text-right">ว่างขายได้</th></tr></thead><tbody>
    ${Q.rows.map(r => `<tr><td class="nowrap">${esc(r.k)}</td><td class="num text-right">${cell(r.w, 'waiting', r.k)}</td><td class="num text-right font-semibold">${r.w.n ? fmtN(r.w.v) : '–'}</td><td class="num text-right">${cell(r.i, 'vin', r.k)}</td><td class="num text-right font-semibold">${r.i.n ? fmtN(r.i.v) : '–'}</td><td class="num text-right">${r.w.fn + r.i.fn ? `${fmtN(r.w.fv + r.i.fv)} <span class="text-muted">(${r.w.fn + r.i.fn})</span>` : '–'}</td></tr>`).join('')}
    <tr class="font-semibold"><td>รวม</td><td class="num text-right">${fmtN(T.w.n)}</td><td class="num text-right">${fmtN(T.w.v)}</td><td class="num text-right">${fmtN(T.i.n)}</td><td class="num text-right">${fmtN(T.i.v)}</td><td class="num text-right">${fmtN(T.w.fv + T.i.fv)} <span class="text-muted">(${T.w.fn + T.i.fn})</span></td></tr></tbody></table></div>` : '<p class="text-sm text-muted">ไม่มีรถโควต้าที่ยังไม่เข้าในเดือนนี้</p>',
    `คิดจากราคาขายปัจจุบันตามรุ่น เกรด สี · ว่างขายได้ = ยังไม่มีใบจอง ล็อก หรือชื่อลูกค้า · กดจำนวนคันเพื่อดูรายคัน${Q.noPrice ? ` · ไม่มีราคา ${Q.noPrice} คัน (ไม่นับมูลค่า)` : ''}`)}`;
}
function dashCars(D) {
  const A = dashAna(D, true), cars = [...D.cars.values()].filter(c => inBr(c) && !c.company);
  const o60 = cars.filter(c => (c.age ?? 0) > 60).length, o90 = cars.filter(c => (c.age ?? 0) > 90).length, free = cars.filter(c => c.status === 'free').length;
  const V = stockValue(cars, D);
  if (carValState(D).v.mode === 'quota') return `${pageHead('รถยนต์', 'มูลค่ารถโควต้าที่ยังไม่เข้าสต็อก แยกยังไม่เข้า (ยังไม่มีเลขตัวถัง) กับกำลังเข้า (มีเลขตัวถังแล้ว) · คันที่เข้าแล้วนับในสต็อก')}
  ${dashTabs()}${brSeg()}${carValBar(D)}${dashQuotaVal(D, V)}`;
  return `${pageHead('รถยนต์', 'รถในสต็อกตอนนี้ · อายุรถนับจากวันผลิต (ถ้าไม่มี นับจากวันฝากศูนย์หรือวันเข้าสต็อก) · ไม่นับรถบริษัท')}
  ${dashTabs()}${brSeg()}${carValBar(D)}
  ${tiles([
    tile('รถในสต็อก', fmtN(cars.length), { drill: { m: 'stk', label: 'ทั้งหมด' }, sub2: `ว่างขายได้ ${fmtN(free)} คัน` }),
    tile('รถเกิน 60 วัน', fmtN(o60), { tone: o60 ? 'warn' : '', drill: { m: 'stk', min: 60, label: 'เกิน 60 วัน' } }),
    tile('รถเกิน 90 วัน', fmtN(o90), { tone: o90 ? 'bad' : '', drill: { m: 'stk', min: 90, label: 'เกิน 90 วัน' } }),
    tile('มูลค่าสต็อก (ราคาขาย)', fmtB(V.tot.v), { sub2: `ว่างขายได้ ${fmtB(V.tot.fv)} · เกิน 90 วัน ${fmtB(V.tot.ov)}` })
  ], 'sm:grid-cols-2 lg:grid-cols-4')}
  ${dCard('มูลค่าสต็อกแยกรุ่น', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th class="text-right">คัน</th><th class="text-right">มูลค่า</th><th class="text-right">ว่างขายได้</th><th class="text-right">เกิน 90 วัน</th></tr></thead><tbody>
    ${V.rows.map(r => `<tr><td class="nowrap">${esc(r.k)}</td><td class="num text-right">${fmtN(r.n)}</td><td class="num text-right font-semibold">${fmtN(r.v)}</td><td class="num text-right">${r.fn ? `${fmtN(r.fv)} <span class="text-muted">(${r.fn})</span>` : '–'}</td><td class="num text-right" ${r.on ? 'style="color:var(--bad)"' : ''}>${r.on ? `${fmtN(r.ov)} <span class="text-muted">(${r.on})</span>` : '–'}</td></tr>`).join('')}
    <tr class="font-semibold"><td>รวม</td><td class="num text-right">${fmtN(V.tot.n)}</td><td class="num text-right">${fmtN(V.tot.v)}</td><td class="num text-right">${fmtN(V.tot.fv)} <span class="text-muted">(${V.tot.fn})</span></td><td class="num text-right">${fmtN(V.tot.ov)} <span class="text-muted">(${V.tot.on})</span></td></tr></tbody></table></div>`,
    `คิดจากราคาขายในใบราคาของเว็บ (รถราคาเดิมตาม Model code ใช้ราคาเดิม) ไม่ใช่ราคาทุน · บาท · ในวงเล็บ = จำนวนคัน${V.noPrice ? ` · ไม่มีราคา ${V.noPrice} คัน (ไม่นับมูลค่า)` : ''}`)}
  <div class="grid lg:grid-cols-2 gap-5 my-5">${A.old}${A.idle}</div>`;
}
function dashAna(D, part) {
  const E = execData(D), [pf, pt] = prevRange(E.from, E.to), inR = d => !!d && d >= E.from && d <= E.to;
  const all = D.at.filter(a => !a.demo && inBr(a));
  const cur = all.filter(a => inR(a.date)), curOk = cur.filter(a => !a.cancelled);
  const prev = all.filter(a => !a.cancelled && a.date && a.date >= pf && a.date <= pt);
  // sales ranking: bookings by booking date, invoices and deliveries by their own dates
  const ppl = {};
  const P = n => (ppl[n] ||= { n, bk: 0, cx: 0, inv: 0, dv: 0 });
  cur.forEach(a => { const p = P(a.sales || 'ไม่ระบุ'); if (a.cancelled) p.cx++; else p.bk++; });
  all.forEach(a => { if (a.cancelled) return; const v = atVin(a), i = v && D.invByVin.get(v); if (i && !i.company && inR(i.idate)) P(a.sales || 'ไม่ระบุ').inv++; if (inR(a.flow.deliveredDate)) P(a.sales || 'ไม่ระบุ').dv++; });
  const rank = Object.values(ppl).filter(p => p.bk || p.cx || p.inv || p.dv).sort((a, b) => b.dv - a.dv || b.inv - a.inv || b.bk - a.bk);
  // cancellations
  const cx = cur.filter(a => a.cancelled), cxR = {}, cxM = {};
  cx.forEach(a => { const r = (a.rec.cancel && a.rec.cancel.reason) || 'ไม่ระบุ (ฟอร์มเดิม)'; cxR[r] = (cxR[r] || 0) + 1; cxM[a.model || '?'] = (cxM[a.model || '?'] || 0) + 1; });
  // finance: of the finance bookings in the period, passed / failed / still waiting, and days booking → delivery
  const fin = {};
  cur.filter(a => !isCash(a.rec)).forEach(a => {
    const k = finKey(a, D), x = (fin[k] ||= { k, n: 0, ok: 0, no: 0 }); x.n++;
    const f = a.rec.flow && a.rec.flow.fin;
    if ((f && f.ok) || a.done) x.ok++; else if (a.rec.fin_status === 'ไม่ผ่าน' || (f && f.status === 'ไม่ผ่าน') || (a.cancelled && a.rec.cancel && a.rec.cancel.reason === 'ไฟแนนซ์ไม่ผ่าน')) x.no++;
  });
  const finRows = Object.values(fin).sort((a, b) => b.n - a.n);
  const lead = {};
  all.filter(a => !a.cancelled && inR(a.flow.deliveredDate) && a.date).forEach(a => { const d = daysBetween(a.date, a.flow.deliveredDate); if (d >= 0) (lead[a.model || '?'] ||= []).push(d); });
  const med = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
  const leadRows = Object.entries(lead).map(([k, l]) => ({ k, n: l.length, avg: Math.round(l.reduce((a, b) => a + b, 0) / l.length), med: med(l) })).sort((a, b) => b.n - a.n);
  const allLead = Object.values(lead).flat();
  // stock: old cars by spec, and specs with free cars that nobody is waiting for
  const cars = [...D.cars.values()].filter(c => inBr(c) && !c.company);
  const old = {}; cars.filter(c => (c.age ?? 0) > 60).forEach(c => { const o = (old[c.spec] ||= { s: c.spec, n60: 0, n90: 0, max: 0, free: 0 }); o.n60++; if (c.age > 90) o.n90++; o.max = Math.max(o.max, c.age); if (c.status === 'free') o.free++; });
  const oldRows = Object.values(old).sort((a, b) => b.n90 - a.n90 || b.n60 - a.n60);
  const idle = {}; cars.filter(c => c.status === 'free').forEach(c => { const sp = D.specs[c.spec]; if (sp && sp.waiting) return; const o = (idle[c.spec] ||= { s: c.spec, n: 0, max: 0 }); o.n++; o.max = Math.max(o.max, c.age ?? 0); });
  const idleRows = Object.values(idle).sort((a, b) => b.n - a.n || b.max - a.max);
  // pieces, shown on ยอดจอง (bookings) and ยอดขาย (sales) since 14/10
  const PARTS = { tiles: `${tiles([
    tile('ยอดจอง', fmtN(curOk.length), { sub2: `ช่วงก่อน ${fmtN(prev.length)} (${curOk.length >= prev.length ? '+' : ''}${curOk.length - prev.length})` }),
    tile('ยกเลิก', `${pctOf(cx.length, cur.length)}%`, { tone: pctOf(cx.length, cur.length) > 10 ? 'bad' : '', sub2: `${fmtN(cx.length)} จาก ${fmtN(cur.length)} ใบ` }),
    tile('ไฟแนนซ์ / สด', `${pctOf(curOk.filter(a => !isCash(a.rec)).length, curOk.length)}%`, { sub2: `สด ${fmtN(curOk.filter(a => isCash(a.rec)).length)} ใบ` }),
    tile('จองถึงส่งมอบ (มัธยฐาน)', allLead.length ? `${med(allLead)} วัน` : '–', { sub2: allLead.length ? `เฉลี่ย ${Math.round(allLead.reduce((a, b) => a + b, 0) / allLead.length)} วัน · ${allLead.length} คัน` : '' }),
    tile('รถเกิน 90 วัน', fmtN(cars.filter(c => (c.age ?? 0) > 90).length), { tone: 'warn', view: 'stock', sub2: `เกิน 60 วัน ${fmtN(cars.filter(c => (c.age ?? 0) > 60).length)} คัน` })
  ], 'lg:grid-cols-5')}`,
    mix: `${dCard('การจองแยกตามรุ่น เกรด สี ไฟแนนซ์ และช่องทาง', `<div class="grid lg:grid-cols-2 gap-5">
    ${mixTable(mixOf(curOk, prev, a => a.model), 'รุ่น')}
    ${mixTable(mixOf(curOk, prev, a => `${a.model || ''} ${gradeShort(a.model, a.grade) || a.grade || ''}`.trim()), 'รุ่น + เกรด')}
    ${mixTable(mixOf(curOk, prev, a => a.color), 'สี')}
    <div>${mixTable(mixOf(curOk, prev, a => finKey(a, D)), 'ไฟแนนซ์ / ซื้อสด')}${dspNote(curOk, a => finKey(a, D))}</div>
    ${mixTable(mixOf(curOk, prev, a => a.rec.source), 'ช่องทางลูกค้า')}
    ${mixTable(mixOf(curOk, prev, a => a.spec ? specLabelText(a.spec) : ''), 'รุ่น เกรด สี (สเปก)')}</div>`, 'เปลี่ยน = เทียบช่วงก่อนหน้าที่ยาวเท่ากัน ใช้ดูว่ารุ่นหรือสีไหนคนจองเพิ่มขึ้นหรือลดลง')}`,
    // ยอดจอง keeps only these three (10/11)
    mix3: `${dCard('การจองแยกตามรุ่น เกรด สี ไฟแนนซ์ และช่องทาง', `<div class="grid lg:grid-cols-2 gap-5">
    <div class="lg:col-span-2 min-w-0">${mixTable(mixOf(curOk, prev, a => a.spec ? specLabelText(a.spec) : ''), 'รุ่น เกรด สี')}</div>
    <div class="min-w-0">${mixTable(mixOf(curOk, prev, a => finKey(a, D)), 'ไฟแนนซ์ / ซื้อสด')}${dspNote(curOk, a => finKey(a, D))}</div>
    ${mixTable(mixOf(curOk, prev, a => a.rec.source), 'ช่องทางลูกค้า')}</div>`, 'เปลี่ยน = เทียบช่วงก่อนหน้าที่ยาวเท่ากัน')}`,
    rank: `${dCard('อันดับเซลล์', `<div class="scroll-x max-h-96 overflow-auto"><table class="tbl text-sm"><thead><tr><th>เซลล์</th><th class="text-right">จอง</th><th class="text-right">ยกเลิก</th><th class="text-right">% ยกเลิก</th><th class="text-right">ใบกำกับ</th><th class="text-right">ส่งมอบ</th></tr></thead><tbody>
      ${rank.map((p, i) => `<tr><td class="nowrap"><span class="text-muted num">${i + 1}.</span> ${salesName(p.n)}</td><td class="num text-right">${fmtN(p.bk)}</td><td class="num text-right">${fmtN(p.cx)}</td><td class="num text-right" ${pctOf(p.cx, p.bk + p.cx) > 20 ? 'style="color:var(--bad)"' : ''}>${p.bk + p.cx ? pctOf(p.cx, p.bk + p.cx) + '%' : '–'}</td><td class="num text-right">${fmtN(p.inv)}</td><td class="num text-right font-semibold">${fmtN(p.dv)}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, 'เรียงตามส่งมอบ · ใบกำกับและส่งมอบนับจากใบจอง AT ที่ผูกกับรถ')}`,
    cx: `${dCard(`ยกเลิก <span class="text-muted text-sm font-normal">${fmtN(cx.length)} ใบ</span>`, `<h3 class="font-medium mb-1 text-sm">เหตุผล</h3>${barList(Object.entries(cxR).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, pct: pctOf(v, cx.length) })), '--viz-2', 'ใบ')}
      <h3 class="font-medium mt-3 mb-1 text-sm">รุ่น (อัตรายกเลิก)</h3>${barList(Object.entries(cxM).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ k, v, pct: pctOf(v, cur.filter(a => a.model === k).length) })), '--viz-2', 'ใบ')}`)}`,
    fin: `${dCard('ไฟแนนซ์ ผ่าน / ไม่ผ่าน', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>บริษัท</th><th class="text-right">ยื่น (จอง)</th><th class="text-right">ผ่าน</th><th class="text-right">ไม่ผ่าน</th><th class="text-right">รอผล</th><th class="text-right">% ผ่าน</th></tr></thead><tbody>
      ${finRows.map(r => `<tr><td>${esc(r.k)}</td><td class="num text-right">${fmtN(r.n)}</td><td class="num text-right">${fmtN(r.ok)}</td><td class="num text-right" ${r.no ? 'style="color:var(--bad)"' : ''}>${fmtN(r.no)}</td><td class="num text-right text-muted">${fmtN(r.n - r.ok - r.no)}</td><td class="num text-right font-semibold">${r.ok + r.no ? pctOf(r.ok, r.ok + r.no) + '%' : '–'}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, '% ผ่าน = ผ่าน ÷ (ผ่าน + ไม่ผ่าน) · ใบจองจากฟอร์มเดิมที่ไม่ได้บันทึกผลไฟแนนซ์นับเป็นรอผล จนกว่าจะส่งมอบ')}`,
    lead: `${dCard('จำนวนวันจากจองถึงส่งมอบ', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th class="text-right">ส่งมอบ</th><th class="text-right">เฉลี่ย (วัน)</th><th class="text-right">มัธยฐาน (วัน)</th></tr></thead><tbody>
      ${leadRows.map(r => `<tr><td>${esc(r.k)}</td><td class="num text-right">${fmtN(r.n)}</td><td class="num text-right">${r.avg}</td><td class="num text-right font-semibold">${r.med}</td></tr>`).join('') || '<tr><td colspan="4" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, 'นับใบจอง AT ที่ส่งมอบในช่วงนี้ · ใช้ตอบลูกค้าว่ารุ่นนี้รอรถประมาณกี่วัน')}`,
    old: `${dCard('รถค้างสต็อก (เกิน 60 วัน)', `<div class="scroll-x max-h-80 overflow-auto"><table class="tbl text-sm"><thead><tr><th>รุ่น เกรด สี</th><th class="text-right">เกิน 60</th><th class="text-right">เกิน 90</th><th class="text-right">เก่าสุด (วัน)</th><th class="text-right">ยังว่าง</th></tr></thead><tbody>
      ${oldRows.map(r => `<tr><td class="nowrap">${specLabel(r.s)}</td><td class="num text-right">${drillNum(r.n60, { m: 'stk', spec: r.s, min: 60, label: 'เกิน 60 วัน' })}</td><td class="num text-right" ${r.n90 ? 'style="color:var(--bad)"' : ''}>${r.n90 ? drillNum(r.n90, { m: 'stk', spec: r.s, min: 90, label: 'เกิน 90 วัน' }) : '–'}</td><td class="num text-right">${r.max}</td><td class="num text-right">${r.free ? drillNum(r.free, { m: 'stk', spec: r.s, min: 60, free: 1, label: 'เกิน 60 วัน ยังว่าง' }) : '–'}</td></tr>`).join('') || '<tr><td colspan="5" class="text-muted">ไม่มีรถเกิน 60 วัน</td></tr>'}</tbody></table></div>`, 'อายุรถนับจากวันผลิต (ถ้าไม่มี นับจากวันฝากศูนย์หรือวันเข้าสต็อก) · ไม่นับรถบริษัท')}`,
    idle: `${dCard('สเปกที่มีรถว่าง แต่ไม่มีคนรอ', `<div class="scroll-x max-h-80 overflow-auto"><table class="tbl text-sm"><thead><tr><th>รุ่น เกรด สี</th><th class="text-right">รถว่าง</th><th class="text-right">เก่าสุด (วัน)</th></tr></thead><tbody>
      ${idleRows.map(r => `<tr><td class="nowrap">${specLabel(r.s)}</td><td class="num text-right font-semibold">${drillNum(r.n, { m: 'stk', spec: r.s, free: 1, label: 'ว่าง ไม่มีคนรอ' })}</td><td class="num text-right" ${r.max > 90 ? 'style="color:var(--bad)"' : ''}>${r.max}</td></tr>`).join('') || '<tr><td colspan="3" class="text-muted">ทุกสเปกที่มีรถว่างมีคนรอ</td></tr>'}</tbody></table></div>`, 'ไม่มีใบจองรอสเปกนี้เลย เป็นสเปกที่ควรทำโปรหรือแนะนำลูกค้า')}`,
    trade: tradeCard(E, dCard, pctOf) };
  if (part) return PARTS;
  return `${pageHead('วิเคราะห์', `ยอดจองตามวันที่จอง ${fmtD(E.from)} – ${fmtD(E.to)} เทียบช่วงก่อนหน้าที่ยาวเท่ากัน (${fmtD(pf)} – ${fmtD(pt)}) · ไม่นับใบที่ยกเลิก`)}
  ${dashTabs()}${periodBar(E)}
  ${tiles([
    tile('ยอดจอง', fmtN(curOk.length), { sub2: `ช่วงก่อน ${fmtN(prev.length)} (${curOk.length >= prev.length ? '+' : ''}${curOk.length - prev.length})` }),
    tile('ยกเลิก', `${pctOf(cx.length, cur.length)}%`, { tone: pctOf(cx.length, cur.length) > 10 ? 'bad' : '', sub2: `${fmtN(cx.length)} จาก ${fmtN(cur.length)} ใบ` }),
    tile('ไฟแนนซ์ / สด', `${pctOf(curOk.filter(a => !isCash(a.rec)).length, curOk.length)}%`, { sub2: `สด ${fmtN(curOk.filter(a => isCash(a.rec)).length)} ใบ` }),
    tile('จองถึงส่งมอบ (มัธยฐาน)', allLead.length ? `${med(allLead)} วัน` : '–', { sub2: allLead.length ? `เฉลี่ย ${Math.round(allLead.reduce((a, b) => a + b, 0) / allLead.length)} วัน · ${allLead.length} คัน` : '' }),
    tile('รถเกิน 90 วัน', fmtN(cars.filter(c => (c.age ?? 0) > 90).length), { tone: 'warn', view: 'stock', sub2: `เกิน 60 วัน ${fmtN(cars.filter(c => (c.age ?? 0) > 60).length)} คัน` })
  ], 'lg:grid-cols-5')}
  ${dCard('การจองแยกตามรุ่น เกรด สี ไฟแนนซ์ และช่องทาง', `<div class="grid lg:grid-cols-2 gap-5">
    ${mixTable(mixOf(curOk, prev, a => a.model), 'รุ่น')}
    ${mixTable(mixOf(curOk, prev, a => `${a.model || ''} ${gradeShort(a.model, a.grade) || a.grade || ''}`.trim()), 'รุ่น + เกรด')}
    ${mixTable(mixOf(curOk, prev, a => a.color), 'สี')}
    <div>${mixTable(mixOf(curOk, prev, a => finKey(a, D)), 'ไฟแนนซ์ / ซื้อสด')}${dspNote(curOk, a => finKey(a, D))}</div>
    ${mixTable(mixOf(curOk, prev, a => a.rec.source), 'ช่องทางลูกค้า')}
    ${mixTable(mixOf(curOk, prev, a => a.spec ? specLabelText(a.spec) : ''), 'รุ่น เกรด สี (สเปก)')}</div>`, 'เปลี่ยน = เทียบช่วงก่อนหน้าที่ยาวเท่ากัน ใช้ดูว่ารุ่นหรือสีไหนคนจองเพิ่มขึ้นหรือลดลง')}
  <div class="grid lg:grid-cols-2 gap-5 my-5">
    ${dCard('อันดับเซลล์', `<div class="scroll-x max-h-96 overflow-auto"><table class="tbl text-sm"><thead><tr><th>เซลล์</th><th class="text-right">จอง</th><th class="text-right">ยกเลิก</th><th class="text-right">% ยกเลิก</th><th class="text-right">ใบกำกับ</th><th class="text-right">ส่งมอบ</th></tr></thead><tbody>
      ${rank.map((p, i) => `<tr><td class="nowrap"><span class="text-muted num">${i + 1}.</span> ${salesName(p.n)}</td><td class="num text-right">${fmtN(p.bk)}</td><td class="num text-right">${fmtN(p.cx)}</td><td class="num text-right" ${pctOf(p.cx, p.bk + p.cx) > 20 ? 'style="color:var(--bad)"' : ''}>${p.bk + p.cx ? pctOf(p.cx, p.bk + p.cx) + '%' : '–'}</td><td class="num text-right">${fmtN(p.inv)}</td><td class="num text-right font-semibold">${fmtN(p.dv)}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, 'เรียงตามส่งมอบ · ใบกำกับและส่งมอบนับจากใบจอง AT ที่ผูกกับรถ')}
    ${dCard(`ยกเลิก <span class="text-muted text-sm font-normal">${fmtN(cx.length)} ใบ</span>`, `<h3 class="font-medium mb-1 text-sm">เหตุผล</h3>${barList(Object.entries(cxR).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, pct: pctOf(v, cx.length) })), '--viz-2', 'ใบ')}
      <h3 class="font-medium mt-3 mb-1 text-sm">รุ่น (อัตรายกเลิก)</h3>${barList(Object.entries(cxM).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ k, v, pct: pctOf(v, cur.filter(a => a.model === k).length) })), '--viz-2', 'ใบ')}`)}
    ${dCard('ไฟแนนซ์ ผ่าน / ไม่ผ่าน', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>บริษัท</th><th class="text-right">ยื่น (จอง)</th><th class="text-right">ผ่าน</th><th class="text-right">ไม่ผ่าน</th><th class="text-right">รอผล</th><th class="text-right">% ผ่าน</th></tr></thead><tbody>
      ${finRows.map(r => `<tr><td>${esc(r.k)}</td><td class="num text-right">${fmtN(r.n)}</td><td class="num text-right">${fmtN(r.ok)}</td><td class="num text-right" ${r.no ? 'style="color:var(--bad)"' : ''}>${fmtN(r.no)}</td><td class="num text-right text-muted">${fmtN(r.n - r.ok - r.no)}</td><td class="num text-right font-semibold">${r.ok + r.no ? pctOf(r.ok, r.ok + r.no) + '%' : '–'}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, '% ผ่าน = ผ่าน ÷ (ผ่าน + ไม่ผ่าน) · ใบจองจากฟอร์มเดิมที่ไม่ได้บันทึกผลไฟแนนซ์นับเป็นรอผล จนกว่าจะส่งมอบ')}
    ${dCard('จำนวนวันจากจองถึงส่งมอบ', `<div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>รุ่น</th><th class="text-right">ส่งมอบ</th><th class="text-right">เฉลี่ย (วัน)</th><th class="text-right">มัธยฐาน (วัน)</th></tr></thead><tbody>
      ${leadRows.map(r => `<tr><td>${esc(r.k)}</td><td class="num text-right">${fmtN(r.n)}</td><td class="num text-right">${r.avg}</td><td class="num text-right font-semibold">${r.med}</td></tr>`).join('') || '<tr><td colspan="4" class="text-muted">ไม่มีข้อมูล</td></tr>'}</tbody></table></div>`, 'นับใบจอง AT ที่ส่งมอบในช่วงนี้ · ใช้ตอบลูกค้าว่ารุ่นนี้รอรถประมาณกี่วัน')}
    ${dCard('รถค้างสต็อก (เกิน 60 วัน)', `<div class="scroll-x max-h-80 overflow-auto"><table class="tbl text-sm"><thead><tr><th>รุ่น เกรด สี</th><th class="text-right">เกิน 60</th><th class="text-right">เกิน 90</th><th class="text-right">เก่าสุด (วัน)</th><th class="text-right">ยังว่าง</th></tr></thead><tbody>
      ${oldRows.map(r => `<tr><td class="nowrap">${specLabel(r.s)}</td><td class="num text-right">${r.n60}</td><td class="num text-right" ${r.n90 ? 'style="color:var(--bad)"' : ''}>${r.n90 || '–'}</td><td class="num text-right">${r.max}</td><td class="num text-right">${r.free || '–'}</td></tr>`).join('') || '<tr><td colspan="5" class="text-muted">ไม่มีรถเกิน 60 วัน</td></tr>'}</tbody></table></div>`, 'อายุรถนับจากวันผลิต (ถ้าไม่มี นับจากวันฝากศูนย์หรือวันเข้าสต็อก) · ไม่นับรถบริษัท')}
    ${dCard('สเปกที่มีรถว่าง แต่ไม่มีคนรอ', `<div class="scroll-x max-h-80 overflow-auto"><table class="tbl text-sm"><thead><tr><th>รุ่น เกรด สี</th><th class="text-right">รถว่าง</th><th class="text-right">เก่าสุด (วัน)</th></tr></thead><tbody>
      ${idleRows.map(r => `<tr><td class="nowrap">${specLabel(r.s)}</td><td class="num text-right font-semibold">${r.n}</td><td class="num text-right" ${r.max > 90 ? 'style="color:var(--bad)"' : ''}>${r.max}</td></tr>`).join('') || '<tr><td colspan="3" class="text-muted">ทุกสเปกที่มีรถว่างมีคนรอ</td></tr>'}</tbody></table></div>`, 'ไม่มีใบจองรอสเปกนี้เลย เป็นสเปกที่ควรทำโปรหรือแนะนำลูกค้า')}
  </div>
  ${tradeCard(E, dCard, pctOf)}`;
}

// stock value at the list price (16/11): the price sheet's price for the car (the old price when its model code says so); not the cost
function stockValue(cars, D) {
  const m = new Map(), tot = { n: 0, v: 0, fn: 0, fv: 0, on: 0, ov: 0 }; let noPrice = 0;
  for (const c of cars) {
    const p = carListPrice(c.vin, c.model, c.grade, c.color, D), v = p ? Number(p.price) || 0 : 0; if (!v) noPrice++;
    const r = m.get(c.model || 'ไม่ระบุ') || { k: c.model || 'ไม่ระบุ', n: 0, v: 0, fn: 0, fv: 0, on: 0, ov: 0 };
    for (const o of [r, tot]) { o.n++; o.v += v; if (c.status === 'free') { o.fn++; o.fv += v; } if ((c.age ?? 0) > 90) { o.on++; o.ov += v; } }
    m.set(r.k, r);
  }
  return { rows: [...m.values()].sort((a, b) => b.v - a.v), tot, noPrice };
}
function fmtB(v) { return v >= 1e6 ? (v / 1e6).toFixed(2) + ' ล้าน' : fmtN(v); }

Object.assign(ACTIONS, { 'carval-mode'(el) { S.carVal = S.carVal || {}; S.carVal.mode = el.dataset.k; render(); } });
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || t.dataset.carval !== 'm') return; S.carVal = S.carVal || {}; S.carVal.m = t.value; render(); });
