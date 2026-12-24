// ---------- booking detail: this car's numbers on top (Margin, discount, FOC, left over / over), its dates,
// and buttons to the sale terms and the sale approval form for the commission (24/10, preview)
function saleDates(a, D) {
  const inv = soldInv(a, D), fl = a.flow || {};
  return { idate: inv ? inv.idate : null, adv: !!(inv && inv.adv), ddate: fl.deliveredDate || (inv && inv.ddate) || a.rec.delivered_date || null };
}
function saleFoc(a) {
  const po = (a.rec.flow && a.rec.flow.po) || {}, items = po.items || [];
  const cost = poAutoCost(a, po) + items.reduce((n, x) => n + poFocCost(x), 0);
  if (po.at) return { v: cost, src: 'ตามใบสั่งแต่งรถ' };
  const f = a.rec.foc_total;
  return f === null || f === undefined || f === '' ? { v: null, src: '' } : { v: Number(f) || 0, src: 'ตามใบจอง' };
}
function saleSum(a, D) {
  const d = a.rec.deal || {}, has = !!d.at;
  const disc = has ? num(d.disc) + num(d.down_disc) : bookDiscount(a);
  // เหลือ / เกิน only from the accessories order: the booking's FOC field is sometimes discount + gifts (as in the sheet),
  // sometimes gifts only, so without the order nothing is worked out ("ต้องทำใบสั่งแต่งก่อน", 28/11)
  const po = (a.rec.flow && a.rec.flow.po) || {}, needPo = !po.at;
  const com = has ? dealCom(a, D) : null, foc = saleFoc(a), margin = has ? (com ? com.margin : num(d.margin)) : null, marginAcct = has ? num(d.margin) : null;
  const bal = margin !== null && !needPo ? margin - num(disc) - num(foc.v) : null;
  return { d, has, margin, marginAcct, com, disc, foc, bal, needPo, ...saleDates(a, D) };
}
function saleSumBox(a, D) {
  if (a.cancelled || a.demo) return '';
  const s = saleSum(a, D), mine = !isSales() || isMine(a.sales);
  if (!mine) return '';
  const cell = (k, v, sub, tone) => `<div class="min-w-0"><div class="text-xs text-muted">${k}</div><div class="num font-semibold" ${tone ? `style="color:var(--${tone})"` : ''}>${v}</div>${sub ? `<div class="text-xs text-muted">${sub}</div>` : ''}</div>`;
  const balTxt = s.needPo && s.has ? 'ต้องทำใบสั่งแต่งก่อน' : s.bal === null ? '–' : `${s.bal < 0 ? 'เกิน' : 'เหลือ'} ${money(Math.abs(s.bal))}`;
  const sold = !!(s.idate || s.ddate || a.done);
  const canDate = a.done && !s.ddate && perms().write && canEditBooking(a);
  const dateIn = canDate ? `<div class="flex flex-wrap gap-2 items-end"><div class="field"><label for="sl-dd">วันส่งมอบ (ไม่มีในไฟล์ IDS)</label><input id="sl-dd" type="date" data-modal="sale_ddate" value="${esc((S.modal && S.modal.sale_ddate) || '')}"></div>
    <button class="btn btn-ghost btn-sm" data-act="sale-ddate" data-id="${esc(a.id)}">บันทึกวันส่งมอบ</button></div>` : '';
  return `<div class="pt-2 border-t border-line flex flex-col gap-2">
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
      ${(() => { const two = s.com && !s.com.same && !isSales(); return cell(two ? 'Margin (ค่าคอม)' : 'Margin รวม', s.margin === null ? '–' : money(s.margin), !s.has ? 'ยังไม่ใส่เงื่อนไข' : two ? `บัญชี ${money(s.marginAcct)}` : '', two ? 'warn' : ''); })()}
      ${cell('ส่วนลด', s.disc === null ? '–' : money(s.disc), s.has && num(s.d.down_disc) ? `รวมส่วนลดดาวน์ ${money(s.d.down_disc)}` : '')}
      ${cell('FOC รวม', s.foc.v === null ? '–' : money(s.foc.v), s.foc.src)}
      ${(() => { // 24/12: when the accounting margin differs from the seller's, its left-over is shown under the seller's
        const two = s.com && !s.com.same && !isSales() && s.bal !== null && !s.needPo && num(s.marginAcct), ba = two ? s.bal + (num(s.marginAcct) - num(s.margin)) : null;
        const sub = s.needPo && s.has ? 'FOC ในใบจองอาจรวมส่วนลดแล้ว จึงยังไม่คิด' : `Margin − ส่วนลด − FOC${two ? `<div class="num font-semibold" style="color:var(--${ba < 0 ? 'bad' : 'good'})">บัญชี ${ba < 0 ? 'เกิน' : 'เหลือ'} ${money(Math.abs(ba))}</div>` : ''}`;
        return cell(two ? 'เหลือ / เกิน (ค่าคอม)' : 'เหลือ / เกิน', balTxt, sub, s.needPo && s.has ? 'warn' : s.bal === null ? '' : s.bal < 0 ? 'bad' : 'good'); })()}
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <div><div class="text-muted">ออกใบกำกับ</div><div class="num">${fmtD(s.idate)}${s.adv ? ' (Advance)' : ''}</div></div>
      <div><div class="text-muted">ส่งมอบ</div><div class="num">${s.ddate ? fmtD(s.ddate) : a.done ? '<span style="color:var(--warn)">ส่งมอบแล้ว ไม่มีวันที่</span>' : '–'}</div></div>
    </div>
    ${dateIn}
    <div class="flex flex-wrap gap-2">
      <button class="btn btn-ghost btn-sm" data-act="sale-terms">ดูเงื่อนไขการขาย</button>
      ${sold || saleAppEarly(a) ? `<button class="btn btn-ghost btn-sm" data-act="sale-app" data-id="${esc(a.id)}">ใบอนุมัติการขาย (เบิกค่าคอม)${sold ? '' : ' · ฉบับร่าง'}</button>` : '<span class="text-xs text-muted self-center">ใบอนุมัติการขายพิมพ์ได้หลังออกใบกำกับ</span>'}
    </div></div>`;
}
// ใบอนุมัติการขาย (เบิกค่าคอม), 9/12: the same layout as the quote page's ใบสรุปชั่วคราว (ราคา · Margin · FOC in three columns,
// gifts grouped Honda / Sub / อื่น ๆ, day-of-collection costs), plus the car's VIN, engine, invoice and delivery dates. The numbers are
// the sale terms and the accessories order saved here; a sheet not yet confirmed by the manager prints with a yellow box.
function saleAppData(a, D) {
  const s = saleSum(a, D), d = s.d, r = a.rec, fl = r.flow || {}, vin = atVin(a) || '', c = vin ? (carIdsFill(carAny(vin, D), D) || {}) : {}, cash = isCash(r);
  const po = fl.po || {}, items = po.at ? poGpFix((po.items || []).map(x => ({ ...x }))) : [], com = s.com && !s.com.same ? s.com : null;
  const conf = !!(a.flow && a.flow.done && a.flow.done.confirmed), cf = fl.confirm || null;
  const st = d.at && typeof marginStdFor === 'function' && typeof termsCtxAt === 'function' ? marginStdFor(termsCtxAt(a, D), d.campaign_id) : null;
  const q = x => Number(x.qty) || 1, M0 = v => num(v) ? money(v) : '-';
  // gifts: standard services (no cost) on one line; a package shows once with the package name; the customer pays all / part
  const svc = [], honda = [], sub = [], buy = [];
  items.forEach(x => {
    if (x.grp && !x.gp) return;
    const nm = x.grp && x.gp ? x.grp : (x.name || ''), code = x.grp && x.gp ? (x.note || x.part || '-') : (x.part || '-');
    const cost = (Number(x.cost) || 0) * q(x), foc = poFocCost(x), pay = poCharge(x);
    if (x.cpay && !x.cpart) { buy.push({ code, nm, v: /แท้/.test(x.vendor || '') ? '' : x.vendor, qty: q(x), pay, unit: '-', foc: '-' }); return; }
    if (!cost && !pay && x.cat === 'ใช้บ่อย') { svc.push(nm); return; }
    const row = { code, nm, v: /แท้/.test(x.vendor || '') ? '' : x.vendor, qty: q(x), pay: x.cpay ? pay : 0, unit: x.hon ? '-' : M0(foc / q(x)), foc, note: x.cpay && x.cpart ? `ทุน ${money(cost)} · ลูกค้าชำระส่วนต่าง ${money(pay)}` : x.hon ? 'Honda ออก · ไม่หัก Margin' : '' };
    (/แท้/.test(x.vendor || '') || /^08/.test(x.part || '') ? honda : sub).push(row);
  });
  const other = [];
  poAuto(a, po).forEach(x => {
    if (x.key === 'disc' || x.key === 'ddisc') return;
    if (x.by === 'ลูกค้าซื้อ') return;
    const v = x.fee ? poAcVal(po, x) : 0;
    other.push({ code: x.key === 'reg' ? 'REG-F' : x.key === 'ucare' ? 'UCARE' : x.key.toUpperCase().replace('INS', 'INS-'), nm: x.name + (x.fee ? '' : ` (${/แถม/.test(x.by || '') ? x.by : (x.by || 'Honda') + ' แถม'} · ไม่หัก Margin)`), qty: 1, pay: 0, unit: M0(v), foc: v });
  });
  const dsc = num(s.disc);
  if (dsc) other.unshift({ code: 'DISC', nm: [num(d.disc) ? `ส่วนลดราคารถ ${money(d.disc)}` : '', num(d.down_disc) ? `ส่วนลดเงินดาวน์ ${money(d.down_disc)}` : ''].filter(Boolean).join(' / ') || 'ส่วนลด', qty: 1, pay: 0, unit: money(dsc), foc: dsc });
  const sum = L => L.reduce((n, x) => n + num(x.foc), 0);
  const fH = sum(honda), fS = sum(sub), fO = sum(other), fAll = fH + fS + fO;
  // no accessories order yet: the booking's FOC field, and no balance (as on the booking card)
  const noPo = !po.at, focV = noPo ? num(s.foc.v) + dsc : fAll;
  const mg = s.margin, bal = mg === null || noPo ? null : mg - fAll;
  const price = num(d.price), paint = num(d.paint), padd = num(d.price_add), cut = num(d.disc) + num(d.down_disc);
  const buyV = buy.reduce((n, x) => n + num(x.pay), 0), diffV = [...honda, ...sub].reduce((n, x) => n + num(x.pay), 0);
  const cost = d.at && typeof payCostVals === 'function' ? payCostVals(a, {}) : null;
  const pct = st ? (st.amt ? ' (บาทคงที่)' : ` ${Math.round(st.pct * 1000) / 10}%`) : '';
  const extra = xpArr(d.extra_pay).filter(y => y && num(y.v));
  const fnA = (typeof fnAmount === 'function' ? fnAmount(d) : 0) || num(d.fn_amt);
  const ymd = todayISO().replace(/-/g, '');
  // 18/12: once the manager / executive approves the commission sheet holding this car, the sheet becomes ใบอนุมัติค่าคอม
  const cmo = typeof claimMonthOf === 'function' ? claimMonthOf(a, D) : null, cR = cmo && cmo.m, run = cR && typeof crunDoc === 'function' ? crunDoc(cR, a.sales || '') : {};
  const cst = ['mgr_ok', 'exec_ok', 'exec_edit'].includes(run.state) && Array.isArray(run.car_ids) && run.car_ids.includes(a.id) ? run.state : null;
  const ca = cst ? { st: cst, R: cR, mgrBy: run.mgr_by || run.checked_by || '', mgrAt: run.mgr_at || run.checked_at || '', execBy: cst === 'mgr_ok' ? '' : run.exec_by || '', execAt: cst === 'mgr_ok' ? '' : run.exec_at || '' } : null;
  return {
    conf, confBy: cf && cf.role ? cf.role : '', br: a.br, ca,
    no: `SA-${ymd}-${String(a.no || a.id).replace(/\W/g, '').slice(-4)}`,
    info: [['เลขที่', `SA-${ymd}-${String(a.no || a.id).replace(/\W/g, '').slice(-4)}`, 'วันที่พิมพ์', thDate(todayISO()), 'วันที่จอง', thDate(a.date)],
      ['ชื่อลูกค้า', a.cust || '–', 'โทรศัพท์', r.phone || '–', 'กำหนดรับรถ', r.delivery_plan ? thDate(r.delivery_plan) : '–'],
      ['ที่ปรึกษาการขาย', `${a.sales || '–'} (${a.br || ''})`, 'ยืนยันโดย', conf ? (cf && cf.role ? cf.role.replace(/\s*\(.*$/, '') : 'ยืนยันแล้ว') : 'ยังไม่ยืนยัน', 'เลขที่ใบจอง (IDS)', a.no || '–']],
    car: [['แบบ (รุ่น)', `${a.model || ''} ${gradeShort(a.model, a.grade) || a.grade || ''}`.trim(), 'สี', a.color || '–', 'เงินจอง', num(r.deposit) ? money(r.deposit) + ' บาท' : '–'],
      ['เลขตัวถัง', vin || '–', 'เลขเครื่อง', c.engine || '–', 'ทะเบียน', (fl.delivered && fl.delivered.plate) || '–'],
      ['ออกใบกำกับ', s.idate ? thDate(s.idate) : '–', 'ส่งมอบ', s.ddate ? thDate(s.ddate) : '–', '', '']],
    campMonth: d.camp_month ? 'แคมเปญเดือน ' + thMonth(d.camp_month) : '',
    colPrice: [['ราคา (ตามใบราคา)', M0(price - paint - padd)], ['ค่าสี', M0(paint)], ['อัพราคา / ซับดาวน์', M0(padd)], ['ส่วนลดราคารถ / ดาวน์', cut ? '-' + money(cut) : '-'],
      { t: ['ราคารถขาย (Inv.)', M0(price - cut)] }, ['ขายอุปกรณ์ (ลูกค้าซื้อ)', M0(buyV)], ...(diffV ? [['ลูกค้าชำระส่วนต่างอุปกรณ์', money(diffV)]] : [])],
    colMargin: [[`Margin รถ${pct}`, M0(d.margin_car)], [`AT แคมเปญ${cash ? ' (ซื้อสด)' : d.at_step ? ` (Step ช่อง ${d.at_step})` : ''}`, M0(d.margin_at)],
      ['Honda แคมเปญ', M0(com ? com.margin_honda : d.margin_honda)], [`สิทธิพิเศษ Honda${(com ? com.privileges : d.privileges) ? ` (${String(com ? com.privileges : d.privileges).replace(/\s*\(.*\)$/, '')})` : ''}`, M0(com ? com.margin_priv : d.margin_priv)],
      ['อัพราคา / ซับดาวน์', M0(d.margin_add)], ...(extra.length ? extra.map(y => [`Margin เพิ่มเติม (ลูกค้าจ่าย ${y.l || ''})`, money(y.v)]) : [['Margin เพิ่มเติม', '-']]),
      { t: ['รวม Margin', mg === null ? '–' : money(mg)] }, ...(com ? [['Margin ตามบัญชี', money(s.marginAcct)]] : [])],
    colFoc: noPo ? [['รวม Margin', mg === null ? '–' : money(mg)], ['ส่วนลด', M0(dsc)], ['FOC ตามใบจอง', M0(s.foc.v)], { t: ['FOC ใช้ไป', M0(focV)] }]
      : [['รวม Margin', mg === null ? '–' : money(mg)], ['FOC (Honda)', M0(fH)], ['FOC (Sub)', M0(fS)], ['FOC อื่น ๆ', M0(fO)], { t: ['FOC ใช้ไป', M0(fAll)] }],
    bal: noPo ? 'ต้องทำใบสั่งแต่งก่อน' : bal === null ? '–' : bal < 0 ? `(${money(-bal)})` : money(bal), balNeg: bal !== null && bal < 0,
    terms: cash ? [['เงื่อนไข', `ซื้อสด · ราคาสุทธิ ${money(price - num(d.disc))} บาท`]] : [
      ['เงื่อนไข', `จัดไฟแนนซ์ · ยอดจัด ${M0(d.fin_amount)} บาท${num(d.ins_credit) ? ` (ประกันคุ้มครองสินเชื่อ ${money(d.ins_credit)} ${d.ins_credit_by === 'down' ? 'หักจากเงินดาวน์' : 'ชำระวันรับรถ'})` : ''}`],
      ['สถาบันการเงิน', finShort(d.fin_co || (fl.fin && fl.fin.company) || r.finance || ''), 'ดาวน์', `${price ? (Math.round(num(d.down) / price * 10000) / 100) + '% · ' : ''}${M0(d.down)} บาท`, 'ดอกเบี้ย / งวด', `${d.rate ?? '–'}% · ${d.term || '–'} งวด`],
      ['ค่างวด', (() => { const dc = dealCtx(d, a), mo = dealMonthly(dc), bal = dealBalloon(dc); return mo ? `${money(mo)} บาท/เดือน${bal ? ` · DSP ก้อนสุดท้าย ${money(bal)}` : ''}` : '–'; })(), 'คอม FN', fnA ? isSales() ? fnShareText(d) : `${fnShareText(d)} · บัญชี (สูงสุด 6 ปี) ${money(fnA)} บาท (${money(d.fin_amount)} × ${d.rate}% × ${Math.min(parseInt(d.term, 10) / 12, 6)} ปี × ${d.fn_pct || 0}% × 100/107)` : '–']],
    campaign: d.campaign || '–',
    groups: noPo ? [] : [['แถมอุปกรณ์ Honda', honda, 'รวมมูลค่าแถมอุปกรณ์ Honda', fH], ['แถมอุปกรณ์ Sub', sub, 'รวมมูลค่าแถมอุปกรณ์ Sub', fS], ['แถมอื่น ๆ', other, 'รวมมูลค่าแถมอื่น ๆ', fO], ['ลูกค้าซื้อเพิ่ม (ไม่นับเป็น FOC)', buy, 'รวมลูกค้าซื้อเพิ่ม (ชำระวันรับรถ)', buyV]].filter(g => g[1].length),
    noPoText: noPo ? (r.foc_total ? `ยังไม่มีใบสั่งแต่งรถ · FOC ตามใบจอง ${money(r.foc_total)} บาท` : 'ไม่มีของแถม / ยังไม่มีใบสั่งแต่งรถ') : '',
    svc, focAll: focV,
    cost: cost ? { net: cost.net, rows: [...saCostPlus(cost.plus).map(([l, v]) => [l.replace(/^ค่ามัดจำ/, 'มัดจำ'), l === 'ค่าเบี้ยประกันภัย' && cost.A.insGift ? `${cost.A.insGift} 1 ปี` : l === 'ค่าจดทะเบียน' && cost.A.regGift ? cost.A.regGift : M0(v)]), ...cost.minus.filter(x => num(x[1])).map(([l, v]) => ['หัก ' + l.replace(/^เงินมัดจำ$/, 'เงินจอง'), '-' + money(v)])] } : null,
    has: s.has, sales: a.sales || ''
  };
}
// the accessories the customer pays (from the order) on one line, as on the quote's summary
function saCostPlus(plus) { const acc = plus.filter(x => /^อุปกรณ์ · /.test(x[0])), rest = plus.filter(x => !/^อุปกรณ์ · /.test(x[0])); return acc.length ? [...rest, ['อุปกรณ์ (ลูกค้าซื้อ + ส่วนต่าง)', acc.reduce((n, x) => n + num(x[1]), 0)]] : rest; }
function finShort(f) { const k = String(f || '').trim().toUpperCase(); const N = { HLTC: 'ฮอนด้า ลีสซิ่ง', BAY: 'กรุงศรี', KRUNGSRI: 'กรุงศรี', SCB: 'ไทยพาณิชย์', KL: 'กรุงไทย ลีสซิ่ง', KKP: 'เกียรตินาคินภัทร', TTB: 'ทีทีบี', TISCO: 'ทิสโก้' }; return k ? (N[k] ? `${N[k]} (${k})` : f) : '–'; }
const SA_MON = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const thDate = iso => { if (!iso) return '–'; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return d ? `${d} ${SA_MON[m - 1]} ${y + 543}` : String(iso); };
const thDateS = iso => { if (!iso) return '–'; const [y, m, d] = String(iso).slice(0, 10).split('-'); return d ? `${d}/${m}/${Number(y) + 543}` : String(iso); };
const thMonth = ym => { const [y, m] = String(ym).split('-').map(Number); return m ? `${SA_MON[m - 1]} ${y + 543}` : ym; };
// draws the sheet on the document canvas (60-docs.js calls spec.paint for the measure pass and the draw pass)
function saleAppPaint(D0) {
  // 14/12: LW / LM = the layout width and side margin docCanvas hands over: a tall sheet is laid out wider so that,
  // shrunk onto one A4 page, it still fills the width with 1 cm sides (was a fixed 794 px, shrunk into the middle of the page)
  return (ctx, draw, FF, LW, LM) => {
    const PW = LW || 794, M = LM ?? 38, W = PW - M * 2; let y = 30;
    const font = (sz, wt = 400) => { ctx.font = `${wt} ${sz}px ${FF}`; };
    const tx = (t, x, yy, o = {}) => { if (!draw) return; const s = String(t ?? ''); ctx.fillStyle = o.c || '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const w = o.a === 'right' || o.a === 'center' ? ctx.measureText(s).width : 0; ctx.fillText(s, o.a === 'right' ? x - w : o.a === 'center' ? x - w / 2 : x, yy); };
    const hl = (x1, x2, yy, w = 1, c = '#111') => { if (!draw) return; ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke(); ctx.restore(); };
    const vl = (x, y1, y2) => { if (!draw) return; ctx.save(); ctx.strokeStyle = '#999'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke(); ctx.restore(); };
    const wrap = (t, w) => docWrap(ctx, t, w);
    const head = (t, right) => { y += 8; font(13, 700); tx(t, M, y); if (right) { font(10); tx(right, M + W, y + 2, { a: 'right', c: '#444' }); } y += 18; hl(M, M + W, y, 1.5); y += 7; };
    // header: company + sheet name (left), status box (right)
    const CA = D0.ca, hd = CA ? 'ใบอนุมัติค่าคอม' : 'ใบอนุมัติการขาย (เบิกค่าคอม)', ok = CA ? CA.st !== 'exec_edit' : D0.conf;
    font(17, 700); tx(brCompanyName(D0.br), M, y); font(12, 700); tx(hd, M, y + 25); const sw = (font(12, 700), ctx.measureText(hd).width);
    font(10); tx(` · ${CA ? 'COMMISSION APPROVAL' : 'SALES APPROVAL'} · เอกสารภายใน ห้ามส่งให้ลูกค้า`, M + sw, y + 27, { c: '#444' });
    const bw = 262, bh = 52, bx = M + W - bw;
    if (draw) { ctx.save(); ctx.fillStyle = ok ? '#e8f5ec' : '#fff4c2'; ctx.fillRect(bx, y - 4, bw, bh); ctx.strokeStyle = ok ? '#2e7d4f' : '#b58a00'; ctx.lineWidth = 2.5; ctx.strokeRect(bx, y - 4, bw, bh); ctx.restore(); }
    font(15, 700); tx(CA ? 'ใบอนุมัติค่าคอม' : 'ใบอนุมัติการขาย', bx + bw / 2, y + 4, { a: 'center' }); font(9.5, 700); tx(CA ? (CA.st === 'mgr_ok' ? 'ผจก. อนุมัติแล้ว · รอผู้บริหาร' : CA.st === 'exec_ok' ? 'ผจก. / ผู้บริหาร อนุมัติแล้ว' : 'ผู้บริหารกำลังแก้ไข · รออนุมัติอีกครั้ง') : D0.draft ? 'ฉบับร่าง · ยังไม่ออกใบกำกับ' : D0.conf ? 'ผู้จัดการยืนยันแล้ว · ใช้เบิกค่าคอมได้' : 'ยังไม่ยืนยันในระบบ · รอผู้จัดการยืนยันก่อนเบิกค่าคอม', bx + bw / 2, y + 27, { a: 'center' });
    y += bh + 2; hl(M, M + W, y, 2); y += 10;
    // label / value grid in three pairs
    const grid = rows => { const CW = [W * 0.37, W * 0.3, W * 0.33], LW = [86, 66, 92]; rows.forEach(r => { let h = 16; for (let i = 0; i < 3; i++) { const x = M + CW.slice(0, i).reduce((n, v) => n + v, 0), cw = CW[i], lw = LW[i]; font(10.5); tx(r[i * 2], x, y, { c: '#555' }); font(10.5, 700); const ls = wrap(r[i * 2 + 1], cw - lw - 8); ls.forEach((ln, j) => tx(ln, x + lw, y + j * 15)); h = Math.max(h, ls.length * 15 + 2); } y += h + 2; }); };
    grid(D0.info);
    head('รายละเอียดรถยนต์', D0.campMonth); grid(D0.car);
    // ราคา · Margin · FOC
    head('ราคา · Margin · FOC', 'หน่วย: บาท');
    const cw = W / 3, top = y; let bottom = y;
    const col = (i, title, rows, last) => {
      const x = M + i * cw + (i ? 10 : 0), w = cw - (i ? 10 : 0) - (i < 2 ? 10 : 0); let yy = top;
      font(10.5, 700); tx(title, x, yy); yy += 18;
      rows.forEach(r => { const t = Array.isArray(r) ? r : r.t, tot = !Array.isArray(r); if (tot) { hl(x, x + w, yy + 1, 1); yy += 6; } font(10.5, tot ? 700 : 400); const ls = wrap(t[0], w - 70); ls.forEach((ln, j) => tx(ln, x, yy + j * 15)); tx(t[1], x + w, yy, { a: 'right' }); yy += ls.length * 15 + 3; });
      if (last) { yy += 6; font(12.5, 700); tx('Margin คงเหลือ', x, yy); tx(D0.bal, x + w, yy, { a: 'right', c: D0.balNeg ? '#b00020' : '#111' }); yy += 20; }
      bottom = Math.max(bottom, yy);
    };
    col(0, 'ราคารถ', D0.colPrice); col(1, 'Margin', D0.colMargin); col(2, 'FOC', D0.colFoc, true);
    vl(M + cw, top, bottom); vl(M + cw * 2, top, bottom); y = bottom + 4;
    // เงื่อนไขการซื้อ
    head('เงื่อนไขการซื้อ');
    const lw = 92;
    D0.terms.forEach(r => {
      if (r.length === 2) { font(10.5); tx(r[0], M, y, { c: '#555' }); font(10.5, 700); const ls = wrap(r[1], W - lw); ls.forEach((ln, j) => tx(ln, M + lw, y + j * 15)); y += ls.length * 15 + 3; return; }
      const xs = [M, M + W * 0.36, M + W * 0.68], ws = [W * 0.36 - lw - 6, W * 0.32 - 50 - 6, W * 0.32 - 80], lws = [lw, 50, 80]; let h = 15;
      for (let i = 0; i < r.length / 2; i++) { font(10.5); tx(r[i * 2], xs[i], y, { c: '#555' }); font(10.5, 700); const w2 = i === r.length / 2 - 1 && r.length === 4 ? W - (xs[i] - M) - lws[i] : ws[i]; const ls = wrap(r[i * 2 + 1], w2); ls.forEach((ln, j) => tx(ln, xs[i] + lws[i], y + j * 15)); h = Math.max(h, ls.length * 15); }
      y += h + 3;
    });
    font(10.5); tx('แคมเปญ', M, y, { c: '#555' }); font(10.5, 700); wrap(D0.campaign, W - lw).forEach((ln, j, A) => { tx(ln, M + lw, y); y += 15; }); y += 2;
    // gifts table
    head('รายการอุปกรณ์และของแถม (ตามใบสั่งแต่ง)');
    const C = [{ t: 'ลำดับ', w: 0.06, a: 'center' }, { t: 'รหัส', w: 0.15 }, { t: 'คำอธิบาย', w: 0.43 }, { t: 'Qty', w: 0.05, a: 'center' }, { t: 'ลูกค้าชำระ', w: 0.11, a: 'right' }, { t: 'FOC/หน่วย', w: 0.1, a: 'right' }, { t: 'มูลค่า FOC', w: 0.1, a: 'right' }];
    let cx = M; const X = C.map(c => { const x0 = cx; cx += c.w * W; return { x: x0, w: c.w * W, a: c.a }; });
    const at = (i, t, yy, o = {}) => { const c = X[i]; tx(t, c.a === 'right' ? c.x + c.w - 4 : c.a === 'center' ? c.x + c.w / 2 : c.x + 4, yy, { a: c.a || 'left', ...o }); };
    if (D0.groups.length) {
      if (draw) { ctx.fillStyle = '#e8e8e8'; ctx.fillRect(M, y - 3, W, 20); } hl(M, M + W, y - 3, 1.5); font(10, 700); C.forEach((c, i) => at(i, c.t, y)); y += 17; hl(M, M + W, y, 1); y += 5;
      let n = 0;
      D0.groups.forEach(([title, rows, tl, tv]) => {
        font(10.5, 700); tx(title, X[1].x + 4, y); y += 16;
        rows.forEach(r => {
          n++; font(10.5); at(0, n, y); at(1, r.code || '-', y);
          const nm = r.nm + (r.v ? ` · ${r.v}` : ''), ls = wrap(nm, X[2].w - 8); ls.forEach((ln, j) => at(2, ln, y + j * 15));
          at(3, r.qty, y); at(4, num(r.pay) ? money(r.pay) : '-', y); at(5, r.unit, y); at(6, typeof r.foc === 'number' ? (r.foc ? money(r.foc) : '-') : r.foc, y);
          let h = ls.length * 15; if (r.note) { font(9); at(2, r.note, y + h, { c: '#8a5a00' }); h += 13; }
          y += h + 2;
        });
        font(10.5, 700); tx(tl, X[5].x + X[5].w - 4, y, { a: 'right' }); at(6, money(tv), y); y += 20;
      });
    } else { font(11); tx(D0.noPoText, M, y); y += 18; }
    if (D0.svc.length) { hl(M, M + W, y, 1); y += 4; font(10, 700); const lab = 'บริการมาตรฐาน (ไม่มีทุน) '; const lwid = ctx.measureText(lab).width; tx(lab, M, y); font(10); wrap(D0.svc.join(' · '), W - lwid).forEach((ln, j) => { tx(ln, M + lwid, y); y += 14; }); y += 2; }
    hl(M, M + W, y, 2); y += 7; font(12.5, 700); tx('รวมมูลค่า FOC ทั้งหมด', X[5].x + X[5].w - 4, y, { a: 'right' }); at(6, money(D0.focAll), y); y += 22;
    // ค่าใช้จ่ายลูกค้าวันรับรถ
    if (D0.cost) {
      y += 4; font(13, 700); tx('ค่าใช้จ่ายลูกค้าวันรับรถ', M, y); font(13, 700); const nt = money(D0.cost.net); tx(nt + ' บาท', M + W, y, { a: 'right' }); font(13, 700); const nw = ctx.measureText(nt + ' บาท').width; font(10); tx('รวมชำระ: ', M + W - nw, y + 3, { a: 'right', c: '#444' });
      y += 18; hl(M, M + W, y, 1.5); y += 7;
      const per = 4, cw2 = W / per; D0.cost.rows.forEach((r, i) => { const x = M + (i % per) * cw2; font(10.5); tx(r[0], x, y, { c: '#222' }); tx(r[1], x + cw2 - 10, y, { a: 'right' }); if (i % per === per - 1 || i === D0.cost.rows.length - 1) y += 17; });
    }
    // signatures + foot
    y += 26; const sgw = (W - 40) / 3; const sd = v => v ? `วันที่ ${thDate(String(v).length > 10 ? new Date(new Date(v).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : v)}` : 'วันที่ ....../....../......';
    [['ที่ปรึกษาการขาย', D0.sales, ''], ['ผู้จัดการฝ่ายขาย (อนุมัติ)', CA ? CA.mgrBy : D0.conf ? D0.confBy.replace(/\s*\(.*$/, '') : '', CA ? CA.mgrAt : ''], ['ผู้บริหาร (อนุมัติ)', CA ? CA.execBy : '', CA ? CA.execAt : '']].forEach(([l, nm, dt], i) => { const x = M + i * (sgw + 20); hl(x, x + sgw, y, 1); font(10.5); tx(`( ${nm || '                        '} )`, x + sgw / 2, y + 8, { a: 'center' }); font(10.5, 700); tx(l, x + sgw / 2, y + 24, { a: 'center' }); font(10); tx(sd(dt), x + sgw / 2, y + 40, { a: 'center' }); });
    y += 60; hl(M, M + W, y, 1); y += 6; font(9);
    tx(CA ? `ใบอนุมัติค่าคอมจากเว็บ AT Stock ณ วันที่ ${thDate(todayISO())} · ${CA.st === 'exec_edit' ? `ผู้บริหารกำลังแก้ไขใบสรุปรอบ ${fmtM(CA.R)} หลังอนุมัติ` : `อนุมัติค่าคอมแล้ว รอบ ${fmtM(CA.R)} โดย ${[CA.mgrBy && 'ผจก. ' + CA.mgrBy, CA.execBy && 'ผู้บริหาร ' + CA.execBy].filter(Boolean).join(' · ') || '–'}`} · เอกสารภายใน ห้ามส่งให้ลูกค้า` : `ใบอนุมัติการขายจากเว็บ AT Stock ณ วันที่ ${thDate(todayISO())} · ${D0.conf ? 'ตัวเลขตามเงื่อนไขการขายและใบสั่งแต่งที่ผู้จัดการยืนยันแล้ว · ใช้เบิกค่าคอม' : 'ยังไม่ยืนยันในระบบ ตัวเลขอาจเปลี่ยนได้จนกว่าผู้จัดการยืนยัน'}${D0.has ? '' : ' · ใบจองนี้ยังไม่ได้ใส่เงื่อนไขการขาย'} · เอกสารภายใน ห้ามส่งให้ลูกค้า`, M, y, { c: '#333' });
    return y + 30;
  };
}
// 15/12: the branch manager / executive sees the sale-approval sheet as soon as the booking has its work order (draft before the invoice)
function saleAppEarly(a) { const po = ((a.rec.flow || {}).po) || null; return !isSales() && S.role.role !== 'admin' && canApproveBr(a.br) && !!(po && Array.isArray(po.items) && po.items.length); }
function printSaleApp(a, D) {
  const s0 = saleSum(a, D), draft = !(s0.idate || s0.ddate || a.done), D0 = { ...saleAppData(a, D), draft };
  const spec = { title: D0.ca ? 'ใบอนุมัติค่าคอม' : draft ? 'ใบอนุมัติการขาย (เบิกค่าคอม) · ฉบับร่าง · ยังไม่ออกใบกำกับ' : 'ใบอนุมัติการขาย (เบิกค่าคอม)', onePage: true, margin: 38, blocks: [], paint: saleAppPaint(D0) };   // 14/12: 1 cm sides
  openDoc(spec, docName(D0.ca ? 'ใบอนุมัติค่าคอม' : 'ใบอนุมัติการขาย', a.cust, todayISO()), { kind: 'at', id: a.id });
}
Object.assign(ACTIONS, {
  'sale-terms'() { const t = document.querySelector('#modal-root [data-deal-box]') || document.querySelector('#modal-root [data-flow-steps]'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'sale-app'(el) { const a = atById(el.dataset.id); if (a) printSaleApp(a, derive()); },
  async 'sale-ddate'(el) {
    const a = atById(el.dataset.id); if (!a || !canEditBooking(a)) return;
    const v = S.modal && S.modal.sale_ddate;
    if (!v) { toast('เลือกวันส่งมอบก่อน', 'bad'); return; }
    if (a.date && v < a.date) { toast('วันส่งมอบต้องไม่ก่อนวันจอง', 'bad'); return; }
    const ok = await saveBk(a.id, 'ใส่วันส่งมอบ', fmtD(v), x => { x.delivered_date = v; });
    if (ok && S.modal) { S.modal.sale_ddate = ''; render(); }
  }
});
