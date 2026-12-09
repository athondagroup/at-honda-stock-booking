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
      ${cell('เหลือ / เกิน', balTxt, s.needPo && s.has ? 'FOC ในใบจองอาจรวมส่วนลดแล้ว จึงยังไม่คิด' : 'Margin − ส่วนลด − FOC', s.needPo && s.has ? 'warn' : s.bal === null ? '' : s.bal < 0 ? 'bad' : 'good')}
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <div><div class="text-muted">ออกใบกำกับ</div><div class="num">${fmtD(s.idate)}${s.adv ? ' (Advance)' : ''}</div></div>
      <div><div class="text-muted">ส่งมอบ</div><div class="num">${s.ddate ? fmtD(s.ddate) : a.done ? '<span style="color:var(--warn)">ส่งมอบแล้ว ไม่มีวันที่</span>' : '–'}</div></div>
    </div>
    ${dateIn}
    <div class="flex flex-wrap gap-2">
      <button class="btn btn-ghost btn-sm" data-act="sale-terms">ดูเงื่อนไขการขาย</button>
      ${sold ? `<button class="btn btn-ghost btn-sm" data-act="sale-app" data-id="${esc(a.id)}">ใบอนุมัติการขาย (เบิกค่าคอม)</button>` : '<span class="text-xs text-muted self-center">ใบอนุมัติการขายพิมพ์ได้หลังออกใบกำกับ</span>'}
    </div></div>`;
}
// 9/12 laid out like the quote page's ใบสรุปการขาย (ฝ่ายขาย): header with a stamp, document info, ราคา · Margin · FOC in three
// boxes, purchase terms, the accessories order, the customer's pay-on-delivery, signatures
function printSaleApp(a, D) {
  const s = saleSum(a, D), d = s.d, r = a.rec, vin = atVin(a) || '', c = vin ? (carAny(vin, D) || {}) : {}, cash = isCash(r);
  const M = v => v === null || v === undefined || v === '' || !Number(v) ? '-' : money(v);
  const N = v => (Number(v) ? `(${money(Math.abs(Number(v)))})` : '-');
  const fin = (r.flow && r.flow.fin && r.flow.fin.company) || r.finance || '';
  const ok = !!(a.flow && a.flow.done && a.flow.done.confirmed);
  const po = (r.flow && r.flow.po) || {}, pit = po.items || [], qn = x => Number(x.qty) || 1;
  const isHonda = x => /honda/i.test(x.vendor || '') || x.part === 'HONDA';
  const focH = pit.filter(isHonda).reduce((n, x) => n + poFocCost(x), 0), focAll = poAutoCost(a, po) + pit.reduce((n, x) => n + poFocCost(x), 0);
  const inv = num(d.price) + num(d.paint) - num(d.disc) - num(d.down_disc);
  const xp = xpArr(d.extra_pay), xpSum = xp.reduce((n, y) => n + num(y.v), 0);
  const ct = (r.flow && r.flow.cost) || null;
  const blocks = [
    { head2: { co: (brLetter(a.br) || [])[0] || 'บริษัท เอที ฮอนด้า ออโตโมบิล จำกัด', title: 'ใบอนุมัติการขาย (เบิกค่าคอม)', sub: '· SALES APPROVAL · เอกสารภายใน ห้ามส่งให้ลูกค้า',
      stamp: ok ? ['ใบอนุมัติการขาย', 'ผู้จัดการยืนยันในระบบแล้ว'] : ['ใบอนุมัติการขาย', 'ยังไม่ได้ยืนยันในระบบ'] } },
    { info: [[['เลขที่ใบจอง', a.no || '-'], ['วันที่จอง', fmtD(a.date)], ['พิมพ์', fmtD(todayISO())]],
      [['ชื่อลูกค้า', a.cust || '-'], ['ออกใบกำกับ', `${fmtD(s.idate)}${s.adv ? ' (Advance)' : ''}`], ['ส่งมอบ', fmtD(s.ddate)]],
      [['ที่ปรึกษาการขาย', `${a.sales || '-'} (${a.br || '-'})`], ['เลขตัวถัง', vin || '-'], ['เลขเครื่อง', c.engine || '-']]] },
    { sech: 'รายละเอียดรถยนต์', right: d.camp_month ? `แคมเปญเดือน ${d.camp_month.split('-').reverse().join('/')}` : '' },
    { info: [[['แบบ (รุ่น)', `${a.model || ''} ${gradeShort(a.model, a.grade) || a.grade || ''}`.trim()], ['สี', a.color || '-'], ['เงินจอง', r.deposit ? `${money(r.deposit)} บาท` : '-']]] },
    { sech: 'ราคา · Margin · FOC', right: 'หน่วย: บาท' },
    { cols3: [
      { title: 'ราคารถ', rows: [['ราคารถ (ตามใบราคา)', M(d.price)], ['ค่าสี', M(d.paint)], ['ส่วนลดราคารถ', N(d.disc)], ['ส่วนลดดาวน์', N(d.down_disc)], ...(num(d.price_add) ? [['บวกราคา', M(d.price_add)]] : [])],
        tot: [['ราคารถขาย (Inv.)', M(inv)]] },
      { title: 'Margin', rows: [['Margin รถ', M(d.margin_car)], [`AT แคมเปญ${d.at_step ? ` (Step ช่อง ${d.at_step})` : ''}`, M(d.margin_at)], ['Honda แคมเปญ', M(d.margin_honda)], ['สิทธิพิเศษ Honda', M(d.margin_priv)], ...xp.map(y => [`ลูกค้าชำระเพิ่ม · ${y.l || ''}`, M(y.v)])],
        tot: [['รวม Margin', s.margin === null ? '-' : money(s.margin)]] },
      { title: 'FOC', rows: [['รวม Margin', s.margin === null ? '-' : money(s.margin)], ['หัก ส่วนลดรวม', N(s.disc)], ['FOC (Honda)', N(focH)], ['FOC (Sub)', N(focAll - focH)], ['FOC ใช้ไป', N(s.foc.v), true]],
        tot: [[s.bal !== null && s.bal < 0 ? 'เกิน Margin' : 'Margin คงเหลือ', s.needPo ? 'ทำใบสั่งแต่งก่อน' : s.bal === null ? '-' : money(Math.abs(s.bal)), true]] }
    ] },
    { sech: 'เงื่อนไขการซื้อ' },
    { info: cash ? [[['เงื่อนไข', 'ซื้อสด'], ['แคมเปญ', d.campaign || '-'], null], [['สิทธิพิเศษ', d.privileges || '-'], null, null]]
      : [[['เงื่อนไข', 'ไฟแนนซ์'], ['สถาบันการเงิน', finFull(fin) || fin || '-'], ['ดอกเบี้ย / งวด', `${d.rate ?? '-'}% · ${d.term || '-'} งวด`]],
        [['เงินดาวน์', M(d.down)], ['ยอดจัด', M(d.fin_amount)], ['สิทธิพิเศษ', d.privileges || '-']]] },
    ...(cash ? [] : [{ info: [[['แคมเปญ', d.campaign || '-']]] }]),
    { sech: 'รายการอุปกรณ์และของแถม', right: po.at ? `ตามใบสั่งแต่งรถ ${fmtD(po.date)}` : 'ยังไม่มีใบสั่งแต่งรถ' },
    pit.length ? { items: { cols: ['ลำดับ', 'รหัส', 'คำอธิบาย', 'Qty', 'ราคาขาย', 'FOC'], widths: [0.07, 0.17, 0.42, 0.06, 0.14, 0.14],
        rows: [...pit.map((x, i) => [String(i + 1), x.part || '', x.name || '', String(qn(x)), M((Number(x.sale) || 0) * qn(x)), M(poFocCost(x))]),
          ...poAuto(a, po).filter(x => x.fee && Number((po.ac || {})[x.key])).map((x, i) => [String(pit.length + i + 1), '', x.name, '1', '', M(Number(po.ac[x.key]))]),
          ['', '', 'รวมมูลค่า FOC ทั้งหมด', '', '', M(focAll)]] } }
      : { note: r.foc_total ? `FOC ตามใบจอง ${money(r.foc_total)} บาท` : 'ไม่มีของแถม' },
    ...(ct ? [{ sech: 'ค่าใช้จ่ายลูกค้าวันรับรถ', right: `รวมชำระ ${money(ct.total || 0)} บาท` },
      { info: [[[cash ? 'ราคารถ' : 'เงินดาวน์', M(cash ? inv : d.down_net ?? d.down)], ['ค่าจดทะเบียน', M(ct.reg)], ['มัดจำป้ายแดง', M(ct.plate)]],
        [['ประกันภัย', ct.ins ? M(ct.ins) : (r.insurance || '-')], ['หัก เงินจอง', N(ct.dep)], ['ยอดชำระวันรับรถ', M(ct.net)]]] }] : []),
    ...(s.has ? [] : [{ note: 'หมายเหตุ: ใบจองนี้ยังไม่ได้ใส่เงื่อนไขการขาย ตัวเลขยังไม่ครบ' }]),
    { sign3: [{ t: 'พนักงานขาย', name: a.sales || '' }, { t: 'ผู้จัดการฝ่ายขาย (อนุมัติ)', name: '' }, { t: 'ฝ่ายบัญชี', name: '' }] },
    { small: `พิมพ์จากเว็บ AT stock ${fmtD(todayISO())} · ${ok ? 'ผู้จัดการยืนยันในระบบแล้ว' : 'ยังไม่ได้ยืนยันในระบบ'} · ตัวเลขตามเงื่อนไขการขายและใบสั่งแต่งรถของใบจองนี้` }
  ];
  const spec = { title: 'ใบอนุมัติการขาย (เบิกค่าคอม)', noTitle: true, fs: 14, onePage: true, compact: true, blocks };
  openDoc(spec, docName('ใบอนุมัติการขาย', a.cust, todayISO()), { kind: 'at', id: a.id });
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
