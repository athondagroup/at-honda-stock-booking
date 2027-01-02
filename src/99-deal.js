// ---------- the sale terms in the finance step (24/10): price, discounts, down, instalments, campaign, margin
// Keyed on the booking (Google Form bookings: here, the first time, by the sales). After that the sales may change
// them once more, when the finance is approved (cash: before delivery), and the branch admin or a manager approves;
// the branch admin, the managers and the executive change them directly. Every change keeps the old values.
// The PO cannot change once the car is delivered (in this web or in the IDS DL file).
// Only function declarations here: the first render runs before this part of the file.
function poLocked(a) { const fl = a.flow || {}; return !!(fl.done && fl.done.delivered) || !!fl.lateUpdate || !!fl.history || !!a.done; }
function dealAdmin(a) { return perms().write && (adminOwns(a) || canApproveBr(a.br)); }
// 22/12: HLTC Double Smile Plus: the last lump (balloon) is a % of the car price (as the quotation page: City series 48/60/84 =
// 45/40/25%, STEP WGN 50/45/30%, e:N2 60 = 35%, others 40/35/20%), not paid monthly. The balloon and the monthly instalment
// on the finance paper can be typed (bal_real / inst_real) and win over the estimate.
const DSP_BAL = { city: { 48: 0.45, 60: 0.4, 84: 0.25 }, step: { 48: 0.5, 60: 0.45, 84: 0.3 }, en2: { 60: 0.35 }, other: { 48: 0.4, 60: 0.35, 84: 0.2 } };
function dspGroup(model) { const m = String(model || '').toUpperCase(); return /CITY/.test(m) ? 'city' : /STEP/.test(m) ? 'step' : /E:N2|EN2|E: N2/.test(m) ? 'en2' : 'other'; }
function dealBalloon(v) {
  if (!v || !v.dsp) return 0;
  if (num(v.bal_real)) return num(v.bal_real);
  const pct = (DSP_BAL[dspGroup(v.model)] || {})[parseInt(v.term, 10)] || 0;
  return pct ? Math.round((num(v.price) - num(v.disc)) * pct) : 0;
}
function dealMonthly(v) {
  if (v && num(v.inst_real)) return num(v.inst_real);
  const amt = num(v.fin_amount), rate = Number(v.rate), term = parseInt(v.term, 10);
  if (!amt || !term || !(rate >= 0)) return null;
  const bal = dealBalloon(v);
  return bal ? Math.max(0, Math.floor((amt + amt * rate / 100 * term / 12 - bal) / term)) : Math.round(amt * (1 + rate / 100 * term / 12) / term);
}
// the deal record does not hold the model / DSP tick: add them from the booking
function dealCtx(d, a) { return a ? { ...d, dsp: !!(a.rec && a.rec.dsp && a.rec.dsp !== 'false'), model: d.model || a.model } : d; }
// the car price comes from the web price list (model + grade + colour, as the booking price);
// the colour surcharge is split out because the margin is worked out on the price without it (23/10)
// 22/12: the saved price came from the web (not typed) but the allocated car is a ราคาเดิม car and its model-code price differs:
// the price follows the model code
function dealPriceDrift(a, D) {
  const d = (a && a.rec && a.rec.deal) || {}; if (!d.at || !d.price) return null;
  const src = String(d.price_src || ''); if (!src || src === 'ใส่เอง' || /บวกราคา/.test(src) || num(d.price_add)) return null;
  const web = dealWeb(a, D || derive()); if (!web || !/^ราคาเดิม/.test(String(web.src || '')) || num(d.price) === web.price) return null;
  return { from: num(d.price), to: web.price, src: web.src };
}
function dealWeb(a, D) {
  const p = bookPrice(a, D); if (!p || !p.price) return null;
  const v = atVin(a), car = v && D ? carAny(v, D) : null;
  const q = priceOf(a.model, a.grade, a.color, (car && car.year) || a.rec.list_price_year || null, carOldPrice(car) || !!a.rec.price_old);
  const paint = q && q.exact && q.extra > 0 && q.extra < p.price ? q.extra : 0;
  return { price: Number(p.price), src: p.src, paint, base: Number(p.price) - paint };
}
// who may do what with the terms of this booking
function dealState(a) {
  // after the manager confirmed for commission the sales cannot change anything; the admin and up still can (23/10)
  // 14/12: the old manager-confirm step (removed 30/11) no longer locks the seller out; a sent / approved commission claim does (clLock below)
  const d = a.rec.deal || {}, fl = a.flow || {}, live = !a.cancelled && perms().write, open = live;
  const first = !d.at, admin = live && dealAdmin(a), own = open && canEditBooking(a);
  const reqOpen = !!(d.req && d.req.at);
  const salesWindow = isCash(a.rec) || !!(fl.done && fl.done.fin);
  // 1/12: the seller changes the terms directly (no approval) until the car is sent for the commission claim; then only the admin and up
  const clLock = typeof claimLocked === 'function' && claimLocked(a), clBack = !!(a.rec.claim && a.rec.claim.status === 'back'), mineEdit = !first && own && !admin && !clLock && !clBack;   // sent back: the commission set only ("แคมเปญที่เบิกค่าคอม")
  return { d, first, admin, mayFirst: first && (own || admin), mayAdmin: !first && (admin || mineEdit), mineEdit, clLock, mayReq: false,
    usedReq: !!d.sales_edit, reqOpen, salesWindow };
}
function dealRows(d, cash, a) {
  d = dealCtx(d, a);
  const r = [['ราคารถ (ราคาเต็ม)', money(d.price)]];
  if (d.price_add) r.push(['บวกราคารถ', `${money(d.price_add)}${d.price_add_note ? ' · ' + d.price_add_note : ''}`]);
  r.push(['ส่วนลดราคารถ', money(d.disc)]);
  if (!cash && d.fin_co) r.push(['บริษัทไฟแนนซ์', d.fin_co]);
  if (!cash) r.push(['เงินดาวน์', money(d.down)]);
  if (!cash && num(d.ins_credit)) r.push(['ค่าประกันคุ้มครองสินเชื่อ', `${money(d.ins_credit)} · ${d.ins_credit_by === 'down' ? 'หักจากเงินดาวน์' : d.ins_credit_by === 'pay' ? 'ชำระวันรับรถ' : 'ยังไม่ระบุ'}`]);
  if (!cash && d.ins_credit_by === 'down' && num(d.ins_credit)) r.push(['เงินดาวน์สุทธิ', money(num(d.down) - num(d.ins_credit))]);
  if (!cash) r.push(['ส่วนลดดาวน์', money(d.down_disc)], ['ยอดจัด', money(d.fin_amount)], ['ดอกเบี้ย', d.rate !== null && d.rate !== undefined ? d.rate + ' %' : '–'], ['จำนวนงวด', d.term ? d.term + ' งวด' : '–']);
  if (!cash && !termEmpty(d.fn_pct)) { const fa = fnAmount(d) || num(d.fn_amt); r.push(['คอมไฟแนนซ์', `${d.fn_pct} %${fa ? ` · ${fnShareText(d)}${isSales() ? '' : ` · บัญชี (สูงสุด 6 ปี) ${money(fa)} บาท`} (ถอด VAT)` : ''}`]); };
  const mo = cash ? null : dealMonthly(d), bal = cash ? 0 : dealBalloon(d); if (mo) r.push([num(d.inst_real) ? 'ค่างวด (ตามใบอนุมัติไฟแนนซ์)' : 'ค่างวดโดยประมาณ', `${money(mo)} บาท / เดือน${bal ? ` · DSP ก้อนสุดท้าย ${money(bal)}${num(d.bal_real) ? ' (ตามใบอนุมัติ)' : ''}` : ''}${d.adv_inst ? ' · ผ่อนต้นงวด (ชำระงวดแรกวันรับรถ)' : ''}`]);
  if (d.paint) r.push(['ค่าสี', money(d.paint)]);
  if (d.sales_camp && d.sales_camp_id !== d.campaign_id) r.push(['เซลล์เลือกแคมเปญ', d.sales_camp]);
  r.push([d.sales_camp && d.sales_camp_id !== d.campaign_id ? 'แคมเปญ Honda (แอดมินเลือก)' : 'แคมเปญ Honda', d.campaign || '–'], ['Margin รถ', money(d.margin_car)]);
  if (!cash || num(d.margin_at)) r.push([`AT แคมเปญ${d.at_step ? ` (Step ช่อง ${d.at_step})` : cash ? ' (on top ซื้อสด)' : ''}`, money(d.margin_at)]);
  r.push(['Honda แคมเปญ', money(d.margin_honda)]);
  if (d.privileges) r.push(['สิทธิพิเศษ Honda', d.privileges]);
  r.push(['สิทธิพิเศษ (Margin)', money(d.margin_priv)]);
  xpArr(d.extra_pay).forEach(y => r.push(['ลูกค้าชำระเพิ่ม · ' + (y.l || ''), money(y.v)]));
  if (num(d.margin_add)) r.push(['บวกราคารถ (เข้า Margin)', money(d.margin_add)]);
  r.push(['รวม Margin', money(d.margin)]);
  return r;
}
function dealDiff(old, nw) {
  const L = { price: 'ราคารถ', disc: 'ส่วนลด', down: 'ดาวน์', fin_co: 'บริษัทไฟแนนซ์', ins_credit: 'ค่าประกันคุ้มครองสินเชื่อ', ins_credit_by: 'ชำระประกันคุ้มครองสินเชื่อ', margin_extra: 'ลูกค้าชำระเพิ่ม', down_disc: 'ส่วนลดดาวน์', fin_amount: 'ยอดจัด', rate: 'ดอกเบี้ย', term: 'งวด', campaign: 'แคมเปญ', margin_car: 'Margin รถ', margin_at: 'AT แคมเปญ', margin_honda: 'Honda แคมเปญ', privileges: 'สิทธิพิเศษ', margin_priv: 'สิทธิพิเศษ (Margin)', margin: 'รวม Margin' };
  return Object.keys(L).filter(k => (old[k] ?? null) !== (nw[k] ?? null)).map(k => `${L[k]} ${['campaign', 'privileges', 'rate', 'term'].includes(k) ? esc(old[k] ?? '–') : money(old[k])} → <b>${['campaign', 'privileges', 'rate', 'term'].includes(k) ? esc(nw[k] ?? '–') : money(nw[k])}</b>`);
}
// the web price plus what the sales add on top (a price above the list, e.g. extras); the add-on and why are kept (2/11)
function dealPriceAt(web, v) { return web ? web.price + (num(v.price_add) || 0) : null; }
function dealBox(a, m, D) { return '<div data-deal-box></div>' + dealBoxIn(a, m, D); }
function dealBoxIn(a, m, D) {
  const st = dealState(a), d = st.d, x = termsCtxAt(a, D), web = dealWeb(a, D);
  // the branch admin can change cash <-> finance here (2/11): the fields below follow the choice
  const swap = !!(m.deal && (m.dealMode === 'admin' || m.dealMode === 'first') && st.admin && m.deal.purchase_to);
  if (swap) x.cash = m.deal.purchase_to === 'ซื้อสด';
  const cash = x.cash;
  const drift = dealPriceDrift(a, D);
  const title = `<div class="font-medium text-sm">เงื่อนไขการขาย (${cash ? 'ซื้อสด' : 'ไฟแนนซ์'})</div>${drift ? `<div class="text-xs font-semibold mt-1" style="color:var(--bad)">ราคาไม่ตรง Model code: ที่บันทึก ${money(drift.from)} → ${esc(drift.src)} ${money(drift.to)} · กดแก้เงื่อนไขแล้วบันทึก เว็บใส่ราคาตาม Model code ให้เอง</div>` : ''}`;
  const editing = m.deal && m.dealMode && ((m.dealMode === 'first' && st.mayFirst) || (m.dealMode === 'admin' && st.mayAdmin) || (m.dealMode === 'req' && st.mayReq));
  if (editing) {
    const lockPrice = !!web && !st.admin;
    const v = { ...m.deal, ...(lockPrice || (web && num(m.deal.price_add)) ? { price: dealPriceAt(web, m.deal) } : {}) };
    const paint = web && num(v.price) === dealPriceAt(web, v) ? web.paint : 0;
    const priceNote = web ? `ดึงจากราคาในเว็บ (${esc(web.src)})${web.paint ? ` · รวมค่าสี ${money(web.paint)}` : ''}${num(v.price_add) ? ` · บวกเพิ่ม ${money(num(v.price_add))} (ราคาเว็บ ${money(web.price)})` : ''}${!lockPrice && num(v.price) && num(v.price) !== dealPriceAt(web, v) ? ` · <b style="color:var(--warn)">ไม่ตรงราคาในเว็บ ${money(web.price)}</b>` : ''}` : 'ยังไม่มีราคารุ่น/เกรด/สีนี้ในเว็บ ใส่เอง';
    const note = m.dealMode === 'first' ? 'ใช้ทั้งส่งบัญชีและคิดค่าคอม · เซลล์แก้ได้จนกว่าจะส่งเบิกค่าคอม · แอดมินแก้ทีหลังเปลี่ยนเฉพาะฝั่งบัญชี'
      : m.dealMode === 'req' ? 'ขอแก้ได้ครั้งเดียว · ส่งแล้วรอแอดมินสาขาหรือผู้จัดการอนุมัติ ตัวเลขเดิมยังใช้อยู่จนกว่าจะอนุมัติ' : st.admin ? 'แอดมินขึ้นไปแก้ได้เลย เปลี่ยนเฉพาะฝั่งบัญชี (ค่าคอมยังตามที่เซลล์เลือก) · ระบบเก็บตัวเลขเดิมไว้ในประวัติ' : 'เซลล์แก้ได้เลยจนกว่าจะส่งเบิกค่าคอม · แคมเปญ/สิทธิพิเศษที่เลือกใช้คิดค่าคอม · ระบบเก็บตัวเลขเดิมไว้ในประวัติ';
    const swapSel = swap ? `<div class="field mb-2"><label for="dl-purchase_to">เงื่อนไขการซื้อ</label><select id="dl-purchase_to" data-modal="deal.purchase_to"><option ${cash ? 'selected' : ''}>ซื้อสด</option><option ${cash ? '' : 'selected'}>ไฟแนนซ์</option></select>${(m.deal.purchase_to === 'ซื้อสด') !== isCash(a.rec) ? `<span class="text-xs" style="color:var(--warn)">เปลี่ยนจาก${isCash(a.rec) ? 'ซื้อสด' : 'ไฟแนนซ์'} · ${cash ? 'ข้ามขั้นไฟแนนซ์ ไม่ต้องใส่ดาวน์/ผ่อน' : 'ต้องมีขั้นไฟแนนซ์ผ่านและใส่ดาวน์ ดอกเบี้ย งวด'}</span>` : ''}</div>` : '';
    return `<div class="mt-2 p-3 rounded-lg border border-line" style="background:var(--surface-2)">${title}<div class="mt-2">${swapSel}
      ${termsFields(x, v, { attr: 'data-modal', pre: 'deal', idp: 'dl', paint, priceDisc: true, lockPrice, priceNote, priceAdd: !!web, adm: st.admin && m.dealMode !== 'req', finCo: true })}</div>
      ${m.dealMode === 'admin' && st.admin && poLocked(a) ? `<div class="field mt-2"><label for="dl-why" class="req">เหตุผลที่แก้หลังส่งมอบ (บังคับ · เก็บในประวัติ)</label><input id="dl-why" data-modal="dealWhy" value="${esc(m.dealWhy || '')}" autocomplete="off" placeholder="เช่น Honda แจ้งเปลี่ยนทางเลือก / บัญชีตรวจพบ"></div>` : ''}
      ${m.dealMode === 'req' ? `<div class="field mt-2"><label for="dl-why" class="req">เหตุผลที่ขอแก้</label><input id="dl-why" data-modal="dealWhy" value="${esc(m.dealWhy || '')}" autocomplete="off" placeholder="เช่น ไฟแนนซ์อนุมัติดาวน์ 25%"></div>` : ''}
      <div class="text-xs text-muted mt-2">${note}</div>
      <div class="flex gap-2 mt-2"><button class="btn btn-dark btn-sm" data-act="deal-save" data-id="${esc(a.id)}">${m.dealMode === 'req' ? 'ส่งขอแก้ไข' : 'บันทึก'}</button><button class="btn btn-ghost btn-sm" data-act="deal-close">ยกเลิก</button></div></div>`;
  }
  if (st.first) return st.mayFirst ? `<div class="mt-2 p-3 rounded-lg border border-line">${title}<div class="text-sm text-muted mt-1">ยังไม่ได้ใส่ราคา ส่วนลด ${cash ? '' : 'ดาวน์ ผ่อน '}แคมเปญ และ Margin (ใบจองจาก Google Form ใส่ที่นี่) · ใบสำคัญรับส่วนลดและค่าคอมใช้ตัวเลขชุดนี้</div>
      <button class="btn btn-dark btn-sm mt-2" data-act="deal-open" data-mode="first" data-id="${esc(a.id)}">ใส่เงื่อนไขการขาย</button></div>` : `<div class="mt-2 p-3 rounded-lg border border-line">${title}<div class="text-sm text-muted mt-1">ยังไม่มีเงื่อนไขการขายในใบจองนี้ · ${!perms().write ? 'บัญชีนี้ดูอย่างเดียว เพิ่มไม่ได้' : a.cancelled ? 'ใบจองถูกยกเลิกแล้ว' : `เพิ่มได้โดยแอดมินสาขา ${esc(a.br || '')} หรือผู้จัดการ/ผู้บริหาร`}</div></div>`;
  // 1/12: a seller sees the sale terms of their own bookings only
  if (isSales() && !isMine(a.sales)) return `<div class="mt-2 p-3 rounded-lg border border-line">${title}<div class="text-sm text-muted mt-1">ดูได้เฉพาะเซลล์เจ้าของใบจอง</div></div>`;
  const hist0 = d.hist || [], req = d.req;
  // 11/12: a seller sees only the edits a seller made (admin / manager / executive edits are hidden from sales)
  const bySales = h => !!h && (h.rk === 'sales' || /^เซลล์/.test(h.role || ''));
  const hist = isSales() ? hist0.filter(bySales) : hist0, lastEd = isSales() ? (bySales(d) && hist0.length ? d : hist[hist.length - 1]) : d;
  return `<div class="mt-2 p-3 rounded-lg border border-line">${title}
    <table class="tbl text-sm mt-1"><tbody>${dealRows(d, cash, a).filter(([k]) => !DEAL_CAMP_ROWS.test(k)).map(([k, v]) => `<tr><td class="text-muted nowrap">${k}</td><td class="num">${esc(v)}</td></tr>`).join('')}</tbody></table>
    ${dealCampTwo(a, d, D)}
    <div class="text-xs text-muted mt-1">ใส่โดย ${who(d.first || d)} ${fmtDT((d.first || d).at)}${d.src ? ` (${esc(d.src)})` : ''}${hist.length && lastEd ? ` · แก้ไขล่าสุด ${who(lastEd)} ${fmtDT(lastEd.at)} (แก้ไข ${hist.length} ครั้ง)` : ''}${st.usedReq ? ' · เซลล์ใช้สิทธิ์ขอแก้ไขแล้ว' : ''}</div>
    ${!d.campaign_id ? `<div class="mt-2 p-2 rounded-lg text-sm" style="background:var(--warn-soft)">ยังไม่ได้เลือกแคมเปญและ Margin (ใส่ไว้ก่อนมีช่องนี้)${st.admin ? ' · กด "แก้ไขเงื่อนไข" เพื่อใส่ให้ครบ' : ' · แจ้งแอดมินสาขาหรือผู้จัดการให้ใส่ หรือกดขอแก้ไข'}</div>` : ''}
    ${req && req.at ? `<div class="mt-2 p-2 rounded-lg text-sm" style="background:var(--warn-soft)"><b>เซลล์ขอแก้ไข รออนุมัติ</b> · ${who(req)} ${fmtDT(req.at)}${req.why ? ` · เหตุผล: ${esc(req.why)}` : ''}
      <div class="mt-1">${dealDiff(d, req.vals).join(' · ') || 'ไม่มีตัวเลขเปลี่ยน'}</div>
      ${st.admin ? `<div class="flex gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="deal-approve" data-id="${esc(a.id)}">อนุมัติ</button><button class="btn btn-ghost btn-sm" data-act="deal-reject" data-id="${esc(a.id)}">ไม่อนุมัติ</button></div>` : '<div class="text-xs mt-1">รอแอดมินสาขาหรือผู้จัดการอนุมัติ</div>'}</div>` : ''}
    <div class="flex flex-wrap gap-2 mt-2">${dealComBtn(a)}${st.mayAdmin ? `<button class="btn btn-ghost btn-sm" data-act="deal-open" data-mode="admin" data-id="${esc(a.id)}">แก้ไขเงื่อนไข</button>` : ''}
      ${st.mayReq ? `<button class="btn btn-ghost btn-sm" data-act="deal-open" data-mode="req" data-id="${esc(a.id)}">ขอแก้ไขเงื่อนไข (เหลือ 1 ครั้ง · แอดมินอนุมัติ)</button>` : ''}</div>
    ${st.mineEdit ? '<div class="text-xs text-muted mt-1">แก้ได้จนกว่าจะส่งเบิกค่าคอม</div>' : !st.admin && canEditBooking(a) && a.rec.claim && a.rec.claim.status === 'back' ? '<div class="text-xs text-muted mt-1">ผจก. ส่งกลับ · แก้ได้เฉพาะแคมเปญที่เบิกค่าคอม ฝั่งบัญชีแจ้งแอดมิน</div>' : !st.admin && st.clLock && canEditBooking(a) ? '<div class="text-xs text-muted mt-1">ส่งเบิกค่าคอมแล้ว แก้ไม่ได้ · ต้องแก้แจ้งแอดมินสาขาหรือผู้จัดการ</div>' : ''}
    ${false ? `<div class="text-xs text-muted mt-1">${st.usedReq ? 'ใช้สิทธิ์ขอแก้ไขครบแล้ว ต้องแก้อีก แจ้งแอดมินสาขาหรือผู้จัดการ' : !st.salesWindow ? 'ขอแก้ไขได้ 1 ครั้งเมื่อไฟแนนซ์ผ่าน' : ''}</div>` : ''}
    ${hist.length ? `<details class="mt-1"><summary class="text-xs cursor-pointer">ประวัติการแก้ไข</summary>${hist.slice().reverse().map(h => `<div class="text-xs text-muted">· ${fmtDT(h.at)} ${who(h)}${h.how ? ` (${esc(h.how)})` : ''}: ราคา ${money(h.price)} · ส่วนลด ${money(h.disc)}${h.down !== null && h.down !== undefined ? ` · ดาวน์ ${money(h.down)} · ${h.rate ?? '–'}% ${h.term ?? '–'} งวด` : ''}${isSales() ? '' : ` · ${esc(h.campaign || '–')} · Margin ${money(h.margin)}`}</div>`).join('')}</details>` : ''}</div>`;
}
// the commission and the discount receipt read these
function commDeal(a) {
  const dl = a.rec.deal || {}; if (!dl.at) return {};
  const o = { price: dl.price, discount: dl.disc, down: dl.down, down_disc: dl.down_disc, fin_amount: dl.fin_amount, rate: dl.rate, term: dl.term, campaign: dl.campaign, margin: dl.margin, margin_car: dl.margin_car, margin_at: dl.margin_at, margin_honda: dl.margin_honda, margin_priv: dl.margin_priv, privileges: dl.privileges };
  return Object.fromEntries(Object.entries(o).filter(([, x]) => x !== null && x !== undefined));
}
function dealOld(d) { return Object.fromEntries(['price', 'price_add', 'price_add_note', 'disc', 'down', 'fin_co', 'ins_credit', 'ins_credit_by', 'extra_pay', 'margin_extra', 'down_disc', 'fin_amount', 'rate', 'term', 'fn_pct', 'campaign_id', 'campaign', 'campaign_text', 'camp_month', 'at_step', 'margin_car', 'margin_at', 'margin_honda', 'priv_gtg', 'priv_ln', 'priv_td', 'priv_hk', 'ins1_by', 'ins1_kind', 'ins2_by', 'ins3_by', 'ins2_kind', 'ins3_kind', 'reg_by', 'reg_type', 'privileges', 'margin_priv', 'margin', 'paint', 'at', 'by', 'role', 'how', 'why'].map(k => [k, d[k] ?? null])); }
Object.assign(ACTIONS, {
  'deal-open'(el) {
    const a = atById(el.dataset.id); if (!a) return;
    const d = a.rec.deal || {}, cm = a.rec.comm || {}, r = a.rec, web = dealWeb(a, derive());
    const keep = ['price', 'price_add', 'price_add_note', 'disc', 'down', 'fin_co', 'ins_credit', 'ins_credit_by', 'extra_pay', 'down_disc', 'rate', 'term', 'inst_real', 'bal_real', 'fn_pct', 'campaign_id', 'campaign_text', 'at_step', 'margin_car', 'margin_at', 'margin_honda', 'priv_gtg', 'priv_ln', 'priv_td', 'priv_hk', 'priv_custom', 'margin_priv', 'ins1_by', 'ins1_kind', 'ins2_by', 'ins3_by', 'ins2_kind', 'ins3_kind', 'reg_by', 'reg_type', 'adv_inst'];
    // a first entry starts from what the booking or the old commission data already has
    S.modal.deal = d.at ? Object.fromEntries(keep.map(k => [k, k === 'extra_pay' ? xpArr(d.extra_pay).map(y => ({ ...y })) : k === 'priv_custom' ? privCustom(d).map(y => ({ ...y })) : d[k] ?? ''])) : { price: (web && web.price) || num(cm.price) || num(r.price) || '', ...(isCash(r) ? { disc: num(r.discount) || num(cm.discount) || '', down_disc: num(cm.down_disc) || '' } : { disc: '', down_disc: num(cm.down_disc) || num(r.discount) || num(cm.discount) || '' }), down: num(cm.down) || '', rate: cm.rate ?? '', term: cm.term ?? '', campaign_id: '', at_step: '' };
    // the sales' own campaign pick is kept; the admin decides the one that counts (same as the sales / own pick / uploaded sheet)
    // the finance company: the one confirmed at "ไฟแนนซ์ผ่าน", else the one applied to on the booking (10/11)
    if (!S.modal.deal.fin_co) S.modal.deal.fin_co = (r.flow && r.flow.fin && r.flow.fin.company) || (FINANCE.includes(r.finance) ? r.finance : '') || '';
    const dd = S.modal.deal; dd.sales_camp_id = d.sales_camp_id ?? (d.at && !/แอดมิน/.test(String(d.how || '')) ? d.campaign_id || '' : ''); dd.sales_camp = d.sales_camp ?? (dd.sales_camp_id && d.campaign ? d.campaign : '');
    dd.adm_mode = d.adm_mode || (dd.sales_camp_id && (!dd.campaign_id || dd.campaign_id === dd.sales_camp_id) ? 'same' : 'own');
    if (dd.adm_mode === 'same' && dd.sales_camp_id) dd.campaign_id = dd.sales_camp_id;
    // a campaign picked in the campaign report is already there: no need to choose it again (the money follows the campaign table)
    const pk = (((S.ref.get('honda_pay') || {}).picks || {})[String(atVin(a) || '').toUpperCase()]) || null;
    if (pk && dealState(a).admin && (!dd.campaign_id || dd.campaign_id === 'pending') && campOptions(termsCtxAt(a, derive())).opts.some(y => y.ok && y.value === pk.cid)) { dd.campaign_id = pk.cid; dd.margin_honda = ''; dd.margin_priv = ''; dd.adm_mode = 'own'; dd.adm_file = 'รายงานสรุปแคมเปญ'; }
    // 12/12 (user): the admin's privileges start from what the seller wrote (Gen to Gen / Local Native / Test Drive / เคียงข้างคุณ /
    // own rows) while the accounting has none of its own; they change only when the admin changes them
    const cpk = d.at && dealState(a).admin && d.com && d.com.at ? d.com : null;
    if (cpk && !COM_PRIV.some(k => !termEmpty(d[k])) && !privCustom(d).length && (COM_PRIV.some(k => !termEmpty(cpk[k])) || privCustom(cpk).length)) {
      COM_PRIV.forEach(k => { dd[k] = cpk[k] ?? ''; }); dd.priv_custom = privCustom(cpk).map(y => ({ ...y }));
      const sum = privCustom(cpk).reduce((n, y) => n + num(y.v), 0) + num(cpk.priv_hk);
      if (!num(d.margin_priv) || num(d.margin_priv) === sum) dd.margin_priv = '';
    }
    // the seller edits from their own commission set's privileges (not the accounting's)
    if (d.at && !dealState(a).admin && d.com && d.com.at) { COM_PRIV.forEach(k => { dd[k] = d.com[k] ?? ''; }); dd.priv_custom = privCustom(d.com).map(y => ({ ...y })); dd.margin_priv = ''; }
    S.modal.campMatch = null;
    // a margin on the car saved by the old rule (on the price with the add-on / cut) is worked out again on the real car price (10/11)
    if (d.at && !termEmpty(dd.margin_car)) { const xx = termsCtxAt(a, derive()), stp = marginStdFor(xx, dd.campaign_id), oldAuto = Math.round((num(d.price) - num(d.paint)) * stp.pct);
      if (xx.mbase && num(dd.margin_car) === oldAuto && Math.round(xx.mbase * stp.pct) !== oldAuto) dd.margin_car = '';
      if (xx.mold && xx.mbase && num(d.price) - num(d.price_add) === xx.mold.price && xx.mold.base !== xx.mbase && num(dd.margin_car) === Math.round(xx.mbase * stp.pct)) dd.margin_car = ''; }
    // a price taken from the price list under the old grade lookup ("EL+" read as "EL", fixed 11/11): the list price now, and the
    // car margin worked out again from it
    if (d.at && (/^ใบราคา/.test(String(d.price_src || '')) || dealPriceDrift(a, derive())) && web && web.price && num(d.price) !== web.price && num(d.price_add) === 0) {
      const xx = termsCtxAt(a, derive()), stp = marginStdFor(xx, dd.campaign_id), oldAuto = Math.round((num(d.price) - num(d.paint)) * stp.pct);
      toast(`ราคาตามใบราคาเป็น ${money(web.price)} บาท (ที่บันทึกไว้ ${money(num(d.price))}) ใส่ราคาใหม่ให้แล้ว ตรวจแล้วกดบันทึก`, 'bad');
      dd.price = web.price; if (num(dd.margin_car) === oldAuto) dd.margin_car = '';
    }
    // 2/1/2570: terms keyed before this car (with its own margin) was given to the booking: its margin is put in now
    if (csGap(a)) { dd.margin_car = ''; dd.margin_at = ''; }
    { const cs = csFor(a); if (cs && cs.stock) dd.at_step = ''; if (cs && cs.no_camp && !['', 'none', 'other', 'pending'].includes(dd.campaign_id || '')) { dd.campaign_id = 'none'; dd.margin_honda = ''; dd.margin_priv = ''; } }
    dd.purchase_to = isCash(r) ? 'ซื้อสด' : 'ไฟแนนซ์';
    if (d.at && !dealState(a).admin) { const p = dealComPick(d, a); if ((p.campaign_id || '') !== (dd.campaign_id || '') || COM_PRIV.some(k => String(p[k] ?? '') !== String(dd[k] ?? ''))) { dd.campaign_id = p.campaign_id || ''; COM_PRIV.forEach(k => { dd[k] = p[k] ?? ''; }); dd.margin_honda = ''; dd.margin_priv = ''; } }
    S.modal.dealMode = el.dataset.mode || 'first'; S.modal.dealWhy = ''; render();
  },
  'deal-close'() { S.modal.deal = null; S.modal.dealMode = null; render(); },
  async 'deal-save'(el) {
    const a = atById(el.dataset.id), v = S.modal.deal, mode = S.modal.dealMode; if (!a || !v) return;
    const D = derive(), st = dealState(a), prev = st.d;
    if (!((mode === 'first' && st.mayFirst) || (mode === 'admin' && st.mayAdmin) || (mode === 'req' && st.mayReq))) { toast('แก้เงื่อนไขไม่ได้ในขั้นนี้', 'bad'); return; }
    const x = termsCtxAt(a, D), web = dealWeb(a, D);
    const wasCash = isCash(a.rec); let newPur = null;
    if ((mode === 'admin' || mode === 'first') && st.admin && v.purchase_to && (v.purchase_to === 'ซื้อสด') !== wasCash) { newPur = v.purchase_to; x.cash = newPur === 'ซื้อสด'; }
    if (web && (!st.admin || num(v.price_add))) v.price = dealPriceAt(web, v);
    const ck = termsCheck(x, v); if (ck.err) { toast(ck.err, 'bad'); $('#dl-' + ck.id)?.focus(); return; }
    const paint = web && num(v.price) === dealPriceAt(web, v) ? web.paint : 0;
    const vals = { ...termsRecord(x, v, paint), price_src: web && num(v.price) === web.price ? web.src : web && num(v.price_add) && num(v.price) === dealPriceAt(web, v) ? web.src + ' + บวกราคา' : 'ใส่เอง', cash: x.cash, price_add: num(v.price_add) || null, price_add_note: num(v.price_add) ? String(v.price_add_note || '').trim() : null };
    // sales' pick vs the admin's: the sales' own choice is kept, the admin's is the one that counts
    if (!st.admin) {
      vals.sales_camp_id = vals.campaign_id; vals.sales_camp = vals.campaign; vals.com = { campaign_id: vals.campaign_id, ...Object.fromEntries(COM_PRIV.map(k => [k, vals[k] ?? null])), priv_custom: comTypedPriv(x, vals), ...actor(), src: 'เงื่อนไขขายที่เซลล์บันทึก' };
      const admTouched = !st.first && (prev.adm_camp_by || [...(prev.hist || []), prev].some(h => /แอดมิน|ผู้บริหาร|ผู้จัดการ/.test(h.how || '')));
      S.modal.admKept = !!admTouched;
      if (admTouched) Object.assign(vals, termsRecord(x, { ...v, campaign_id: prev.campaign_id || '', ...Object.fromEntries(COM_PRIV.map(k => [k, prev[k] ?? ''])), priv_custom: privCustom(prev), margin_honda: prev.margin_honda ?? '', margin_priv: prev.margin_priv ?? '' }, paint), { adm_mode: prev.adm_mode || null, adm_file: prev.adm_file || null });
    }
    else { vals.sales_camp_id = v.sales_camp_id || (prev.sales_camp_id ?? null) || null; vals.sales_camp = v.sales_camp || prev.sales_camp || null; vals.adm_mode = v.adm_mode || 'own'; vals.adm_file = v.adm_mode === 'own' ? v.adm_file || null : null; vals.adm_camp_by = vals.sales_camp_id && vals.campaign_id !== vals.sales_camp_id ? actor() : null; }
    if (mode === 'req') {
      const why = String(S.modal.dealWhy || '').trim(); if (!why) { toast('ใส่เหตุผลที่ขอแก้', 'bad'); $('#dl-why')?.focus(); return; }
      if (await saveFlow(a, { deal: { ...prev, req: { vals, why, ...actor() } } }, 'ส่งขอแก้ไขแล้ว รอแอดมินสาขาหรือผู้จัดการอนุมัติ')) { S.modal.deal = null; S.modal.dealMode = null; render(); }
      return;
    }
    const first = mode === 'first';
    const lockWhy = !first && st.admin && poLocked(a) ? String(S.modal.dealWhy || '').trim() : '';
    if (!first && st.admin && poLocked(a) && !lockWhy) { toast('ส่งมอบแล้ว ต้องใส่เหตุผลที่แก้', 'bad'); $('#dl-why')?.focus(); return; }
    const rec = { ...(first ? {} : prev), ...vals, ...actor(), how: first ? null : !st.admin ? 'เซลล์แก้' : (lockWhy ? 'แอดมินแก้หลังส่งมอบ' : 'แอดมินแก้'), why: lockWhy || null, first: first ? actor() : prev.first || { at: prev.at, by: prev.by, role: prev.role }, hist: first ? [] : [...(prev.hist || []), dealOld(prev)], src: first ? 'ขั้นไฟแนนซ์' : prev.src };
    if (await saveFlow(a, { deal: rec }, first ? 'บันทึกเงื่อนไขการขายแล้ว' : !st.admin && S.modal && S.modal.admKept ? 'แก้ไขเงื่อนไขแล้ว · แคมเปญ/สิทธิพิเศษที่แก้ ใช้คิดค่าคอมของเซลล์ (ฝั่งบัญชีคงตามที่แอดมิน/ผู้บริหารแก้ไว้)' : 'แก้ไขเงื่อนไขแล้ว')) {
      if (vals.fin_co && vals.fin_co !== a.rec.finance && !x.cash) await saveBk(a.id, 'เปลี่ยนบริษัทไฟแนนซ์', `${a.rec.finance || '–'} → ${vals.fin_co}`, r => { r.finance = vals.fin_co; });
      if (newPur) await saveBk(a.id, 'เปลี่ยนเงื่อนไขการซื้อ', `${wasCash ? 'ซื้อสด' : 'ไฟแนนซ์'} → ${newPur}${lockWhy ? ' · ' + lockWhy : ''}`, r => { r.purchase = newPur; });
      S.modal.deal = null; S.modal.dealMode = null; render(); }
  },
  async 'deal-approve'(el) {
    const a = atById(el.dataset.id); if (!a) return;
    const d = a.rec.deal || {}; if (!dealAdmin(a) || !(d.req && d.req.at)) return;
    const q = d.req;
    const rec = { ...d, ...q.vals, at: new Date().toISOString(), by: q.by, role: q.role, how: `เซลล์ขอแก้ · อนุมัติโดย ${roleLabel()}`, hist: [...(d.hist || []), dealOld(d)], req: null, sales_edit: { ...actor(), asked: q.at, why: q.why } };
    await saveFlow(a, { deal: rec }, 'อนุมัติแล้ว ใช้เงื่อนไขใหม่');
  },
  async 'deal-reject'(el) {
    const a = atById(el.dataset.id); if (!a) return;
    const d = a.rec.deal || {}; if (!dealAdmin(a) || !(d.req && d.req.at)) return;
    // a refused request does not use up the sales' one change
    await saveFlow(a, { deal: { ...d, req: null, rejected: [...(d.rejected || []), { ...d.req, rejected: actor() }] } }, 'ไม่อนุมัติ ใช้เงื่อนไขเดิม');
  },
  async 'po-skip'(el) {
    const a = atById(el.dataset.id); if (!a) return;
    if (!stepAllowed(a, 'po') || !(stepOpen(a, 'po') || poLocked(a)) || a.flow.done.po || a.flow.poSkip || poRO(a)) { toast('ข้ามใบสั่งแต่งรถไม่ได้ในขั้นตอนนี้', 'bad'); return; }   // any time before delivery, not only when it is the next step (ตกลง 3/11)
    await saveFlow(a, { flow: { po_skip: { ...actor() } } }, poLocked(a) ? 'ข้ามใบสั่งแต่งรถแล้ว (ส่งมอบแล้ว) · แอดมินขึ้นไปทำใบสั่งแต่งรถภายหลังได้' : 'ข้ามใบสั่งแต่งรถ ไว้ก่อนแล้ว ทำใบสั่งแต่งรถ ภายหลังได้จนถึงก่อนส่งมอบ');
  }
});
// ---- the commission set (1/12): the commission follows what the seller declared (the campaign option and the Honda privileges);
// the sale terms above are the accounting set, which the branch admin / manager may change to what Honda really pays. The seller's
// own changes (booking, sale terms keyed by the seller, "แคมเปญที่เบิกค่าคอม" before the claim is sent / when sent back) set it;
// the admin's changes never do. Not declared ("รอเลือกแคมเปญ") = no Honda campaign money in the commission. The manager checks
// a car whose commission set differs from the accounting set before confirming it.
// deal.com = { campaign_id, priv_gtg, priv_ln, priv_td, priv_hk, at, by, role, src }
const COM_PRIV = ['priv_gtg', 'priv_ln', 'priv_td', 'priv_hk'];
const COM_FROM = '2026-12-01T21:50:00+07:00';   // set to the go-live time of the commission set
function claimPre(a) { const c = a && a.rec && a.rec.claim; return !!(c && c.status === 'ok' && (!c.ok_at || new Date(c.ok_at) < new Date(COM_FROM))); }
// 11/12: the seller's own privilege rows and an amount typed straight into "4. สิทธิพิเศษ Honda" (more than the privileges add up to)
// go into the commission set too (before, only Gen to Gen / Local Native / Test Drive / เคียงข้างคุณ did, so a typed 15,000 counted 0)
function comTypedPriv(x, v) {
  const rows = privCustom(v).filter(y => String(y.l || '').trim() || num(y.v)).map(y => ({ l: String(y.l || '').trim(), v: num(y.v) }));
  const camp = campOptions(x).opts.find(y => y.value === v.campaign_id), extra = num(v.margin_priv) - privDefault(x, v, camp).amt;
  if (extra > 0) rows.push({ l: 'สิทธิพิเศษที่พิมพ์ในเงื่อนไขขาย', v: extra });
  return rows;
}
function dealComPick(d, a) {
  if (d.com && d.com.at) return { ...d.com, from: d.com.src || 'เซลล์เลือก (ค่าคอม)' };
  // 11/12: rows + an amount typed into สิทธิพิเศษ Honda, of the save the set comes from
  const typed = o => { try { return comTypedPriv(termsCtxAt(a, derive()), o); } catch (e) { return privCustom(o); } };
  // confirmed for the commission before the two sets started (user 1/12: "ใช้ยอดเดิม"): the sale terms as confirmed
  if (claimPre(a)) return { campaign_id: d.campaign_id || null, ...Object.fromEntries(COM_PRIV.map(k => [k, d[k] ?? null])), priv_custom: typed(d), from: 'ผจก. ยืนยันเบิกก่อนแยกชุดค่าคอม · ใช้ยอดเดิม' };
  // older bookings: the seller's last own save, else the first entry (the booking / quotation); the campaign the seller picked if kept
  const vs = [...(d.hist || []), d], sv = [...vs].reverse().find(v => /^เซลล์/.test(v.role || '')), b = sv || vs[0] || d;
  // nothing the seller declared on record (keyed before the campaign field existed): the commission follows the sale terms
  if (!sv && (d.sales_camp_id === undefined || d.sales_camp_id === null || d.sales_camp_id === '') && !b.campaign_id) return { campaign_id: d.campaign_id || null, ...Object.fromEntries(COM_PRIV.map(k => [k, d[k] ?? null])), priv_custom: typed(d), from: 'ตามเงื่อนไขขาย (ไม่มีข้อมูลที่เซลล์เลือกไว้)' };
  const p = Object.fromEntries(COM_PRIV.map(k => [k, b[k] ?? null])); p.priv_custom = typed(b);
  const cid = d.sales_camp_id !== undefined && d.sales_camp_id !== null && d.sales_camp_id !== '' ? d.sales_camp_id : b.campaign_id || null;
  if (cid === 'other') return { campaign_id: d.campaign_id || null, ...p, from: 'เซลล์พิมพ์ชื่อแคมเปญเอง · ใช้แคมเปญตามบัญชี' };
  if (cid === b.campaign_id && !termEmpty(b.margin_honda)) p.margin_honda = b.margin_honda;
  return { campaign_id: cid, ...p, from: sv ? 'ตามที่เซลล์บันทึก' : d.sales_camp_id ? 'ตามที่เซลล์เลือก' : 'ตามที่บันทึกครั้งแรก (ใบจอง)' };
}
const COM_CACHE = new WeakMap();
function dealCom(a, D) {
  const d = a.rec.deal || {}; if (!d.at) return null;
  const c0 = COM_CACHE.get(d); if (c0 && c0.v === S.dataV) return c0.r;
  const p = dealComPick(d, a), pend = !p.campaign_id || p.campaign_id === 'pending';
  // 11/12: an amount typed into the accounting's สิทธิพิเศษ Honda (beyond its privileges) counts as one of its rows, so a seller's set
  // without it is not "the same" (it showed the accounting margin 138,570 instead of the seller's)
  const xA = termsCtxAt(a, D || derive()), accRows = JSON.stringify(comTypedPriv(xA, d).map(y => [y.l, y.v]));
  const same = (p.campaign_id || '') === (d.campaign_id || '') && COM_PRIV.every(k => String(p[k] ?? '') === String(d[k] ?? '')) && comPcKey(p) === accRows && (termEmpty(p.margin_honda) || num(p.margin_honda) === num(d.margin_honda));
  let r;
  if (same) r = { same: true, pick: p, pend, campaign: d.campaign, privileges: d.privileges, margin_honda: num(d.margin_honda), margin_priv: num(d.margin_priv), margin: num(d.margin), diff: 0, bad: '' };
  else {
    const x = termsCtxAt(a, D || derive()), { v, ok } = dealComVals(x, d, p, pend);
    r = { same: false, pick: p, pend, campaign: pend ? 'รอเลือกแคมเปญ (ไม่ได้เลือก)' : ok ? v.campaign : 'แคมเปญที่เซลล์เลือกใช้กับคันนี้ไม่ได้', privileges: v.privileges, margin_honda: v.margin_honda, margin_priv: v.margin_priv, margin: v.margin, diff: v.margin - num(d.margin), bad: !pend && !ok ? 'แคมเปญที่เซลล์เลือกใช้กับคันนี้ไม่ได้ (เดือนไม่ตรง) · คิด Honda แคมเปญ 0' : '' };
  }
  COM_CACHE.set(d, { v: S.dataV, r }); return r;
}
// the commission margin of a pick: car margin / AT Step / extras as in the sale terms; not declared (or not usable) = Honda campaign 0,
// the privileges then follow the month of the accounting campaign
function dealComVals(x, d, p, pend) {
  // 12/12 (user): a campaign that does not fit the car in the seller's terms (e.g. another month) still counts when the admin / manager
  // chose the same campaign for the accounting (their choice approves it, e.g. a letter-approved special case); its money as theirs
  const byAdm = !pend && !!p.campaign_id && p.campaign_id === d.campaign_id;
  const ok = pend || byAdm || campOptions(x).opts.some(y => y.ok && y.value === p.campaign_id);
  const v = termsRecord(x, { ...d, campaign_id: pend || !ok ? (d.campaign_id === 'pending' ? '' : d.campaign_id || '') : p.campaign_id, ...Object.fromEntries(COM_PRIV.map(k => [k, p[k] ?? ''])), priv_custom: privCustom(p), margin_honda: pend || !ok ? 0 : byAdm && termEmpty(p.margin_honda) ? num(d.margin_honda) : termEmpty(p.margin_honda) ? '' : p.margin_honda, margin_priv: '', margin_car: d.margin_car, margin_at: d.margin_at, at_step: d.at_step }, d.paint || 0);
  return { v, ok };
}
// 11/12: privileges / campaigns the seller typed (name + amount), like the sale terms form
const comPcKey = o => JSON.stringify(privCustom(o).filter(y => String(y.l || '').trim() || num(y.v)).map(y => [String(y.l || '').trim(), num(y.v)]));
// 11/12: the manager / executive edits the commission set of a car waiting for confirmation
function dealComMgr(a) { const c = typeof claimOf === 'function' && claimOf(a); if (!c || !(a.rec.deal || {}).at) return false;
  // 12/12: also the executive fixing an approved sheet (แก้ไขหลังอนุมัติ)
  if (c.status === 'ok' && S.role.role === 'exec' && typeof crunDoc === 'function' && crunDoc(c.round, a.sales).state === 'exec_edit') return true;
  return !!(c.status === 'sent' && typeof claimApprover === 'function' && claimApprover() && claimScopeOk(a)); }
function dealComCan(a) { const d = a.rec.deal || {}; return !!d.at && isSales() && isMine(a.sales) && !a.cancelled && perms().write && !(typeof claimLocked === 'function' && claimLocked(a)); }
// the line under the sale terms / on the claim cards when the two sets differ
function dealComNote(a, D, short) {
  const c = dealCom(a, D); if (!c || c.same || isSales()) return '';
  const sg = c.diff > 0 ? '+' : '', t = `ค่าคอมคิดตามที่เซลล์เลือก: ${c.campaign}${c.privileges ? ' · ' + c.privileges : ''} · Margin ${money(c.margin)} (บัญชี ${money(num((a.rec.deal || {}).margin))} · ต่าง ${sg}${money(c.diff)})`;
  return short ? `<div class="text-xs mt-1 p-1 px-2 rounded" style="background:var(--warn-soft);color:var(--warn)">ค่าคอมตามเซลล์ ≠ บัญชี ${sg}${money(c.diff)} · ${esc(c.campaign)}${c.privileges ? ' · ' + esc(c.privileges) : ''}</div>` : `<div class="mt-2 p-2 rounded-lg text-sm" style="background:var(--warn-soft)">${esc(t)}${c.bad ? `<div class="text-xs" style="color:var(--bad)">${esc(c.bad)}</div>` : ''}<div class="text-xs text-muted">${esc(c.pick.from)} · แอดมินแก้เงื่อนไขฝั่งบัญชีไม่เปลี่ยนชุดค่าคอม · ผจก. ตรวจก่อนยืนยันเบิก</div></div>`;
}
function dealComBtn(a) { return dealComCan(a) ? `<button class="btn btn-ghost btn-sm" data-act="dcom-open" data-id="${esc(a.id)}">แคมเปญที่เบิกค่าคอม</button>` : ''; }
function dealComModal(m, D) {
  const a = atById(m.id); if (!a) return '';
  const d = a.rec.deal || {}, x = termsCtxAt(a, D), opts = campOptions(x).opts.filter(y => y.value !== 'pending'), v = m.v, pend = !v.campaign_id || v.campaign_id === 'pending';
  const pcid = pend ? d.campaign_id : v.campaign_id, camp = opts.find(y => y.value === pcid), pv = privDefault(x, { ...v, campaign_id: pcid }, camp);
  const fill = dealComVals(x, d, v, pend).v;
  const S2 = (k, label, list) => `<div class="field"><label for="dc-${k}">${label}</label><select id="dc-${k}" data-modal="v.${k}">${list.map(([val, t, off]) => `<option value="${val}" ${String(v[k] || '') === val ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  const groups = [...new Set(opts.map(y => y.group))], g = pv.pr.gtg, ln = pv.pr.ln;
  const sel = `<div class="field"><label for="dc-camp">แคมเปญ Honda ที่เซลล์เลือก</label><select id="dc-camp" data-modal="v.campaign_id"><option value="pending" ${!v.campaign_id || v.campaign_id === 'pending' ? 'selected' : ''}>ไม่เลือก (Honda แคมเปญ = 0)</option>${groups.map(gn => { const os = opts.filter(y => y.group === gn).map(y => `<option value="${esc(y.value)}" ${v.campaign_id === y.value ? 'selected' : ''} ${y.ok ? '' : 'disabled'}>${esc(y.name)}${y.ok ? '' : ' · ใช้ไม่ได้'}</option>`).join(''); return gn ? `<optgroup label="${esc(gn)}">${os}</optgroup>` : os; }).join('')}</select></div>`;
  return `<h2 class="font-head text-xl font-semibold mb-1">แคมเปญที่เบิกค่าคอม</h2><p class="text-sm text-muted mb-3">${esc(a.cust || '')} · ${esc(a.model || '')} ${esc(a.grade || '')} · ${m.mgr ? (S.role.role === 'exec' ? 'ผู้บริหารแก้แทน (บันทึกว่าผู้บริหารแก้)' : 'ผจก. แก้แทน (บันทึกว่า ผจก. แก้)') : 'แก้ได้ก่อนส่งเบิก หรือเมื่อ ผจก. ส่งกลับ'} · ไม่เปลี่ยนเงื่อนไขฝั่งบัญชี</p>
    <div class="flex flex-col gap-3">${sel}<div class="grid sm:grid-cols-2 gap-3">
      ${S2('priv_gtg', 'Gen to Gen', [['', 'ไม่ใช้'], ...(g && !pv.bl.gtg ? [['1', `รถฮอนด้าเดิม 1 คัน · ${money(g.a1)}`], ['2', `2 คันขึ้นไป · ${money(g.a2)}`]] : [])])}
      ${S2('priv_ln', 'Local Native', [['', 'ไม่ใช้'], ...(ln && !pv.bl.ln ? [['cash', `รับเงิน · ${money(ln.a1)}`], ['care', 'รับ Ultimate Care (ไม่เข้า Margin)']] : [])])}
      ${pv.pr.td ? S2('priv_td', 'e:N2 Test Drive', [['', 'ไม่ใช้'], ['1', `ทดลองขับ · ${money(pv.pr.td.a1)}`]]) : ''}
      <div class="field"><label for="dc-hk">ฮอนด้าเคียงข้างคุณ (บาท)</label><input id="dc-hk" type="number" min="0" step="1000" data-modal="v.priv_hk" value="${esc(v.priv_hk ?? '')}"></div></div>
      <div>${privCustom(v).map((y, i) => `<div class="flex gap-2 items-end mb-2"><div class="field grow"><label for="dc-pc${i}l">ชื่อสิทธิพิเศษ / แคมเปญ</label><input id="dc-pc${i}l" data-modal="v.priv_custom.${i}.l" value="${esc(y.l ?? '')}" autocomplete="off"></div>
        <div class="field w-36"><label for="dc-pc${i}v">ยอดเงิน (บาท)</label><input id="dc-pc${i}v" type="number" min="0" step="1" inputmode="decimal" data-modal="v.priv_custom.${i}.v" value="${esc(y.v ?? '')}"></div>
        <button type="button" class="btn btn-ghost btn-sm" data-act="terms-pc-del" data-attr="data-modal" data-pre="v" data-i="${i}" aria-label="ลบรายการ">×</button></div>`).join('')}
        <button type="button" class="btn btn-ghost btn-sm" data-act="terms-pc-add" data-attr="data-modal" data-pre="v">+ เพิ่มสิทธิพิเศษ / แคมเปญ</button></div>
      <table class="w-full text-sm"><tbody><tr class="border-t border-line"><td class="py-1 text-muted">Honda แคมเปญ</td><td class="py-1 num">${money(fill.margin_honda)}</td></tr><tr class="border-t border-line"><td class="py-1 text-muted">สิทธิพิเศษ</td><td class="py-1 num">${money(fill.margin_priv)}</td></tr><tr class="border-t border-line"><td class="py-1"><b>Margin ที่ใช้คิดค่าคอม</b></td><td class="py-1 num"><b>${money(fill.margin)}</b></td></tr></tbody></table>
      <div class="flex gap-2 justify-end"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-dark" data-act="dcom-save">บันทึก</button></div></div>`;
}
Object.assign(ACTIONS, {
  'dcom-open'(el) {
    const a = atById(el.dataset.id), mgr = !!el.dataset.mgr; if (!a || !(mgr ? dealComMgr(a) : dealComCan(a))) return;
    const p = dealComPick(a.rec.deal, a); S.modal = { kind: 'dealcom', id: a.id, mgr, v: { campaign_id: p.campaign_id || 'pending', ...Object.fromEntries(COM_PRIV.map(k => [k, p[k] ?? ''])), priv_custom: privCustom(p).map(y => ({ ...y })) } }; render();
  },
  async 'dcom-save'() {
    const m = S.modal; if (!m || m.kind !== 'dealcom') return; const a = atById(m.id); if (!a || !(m.mgr ? dealComMgr(a) : dealComCan(a))) return;
    const v = m.v; if (num(v.priv_hk) && (v.priv_gtg || v.priv_ln)) { toast('ฮอนด้าเคียงข้างคุณ ใช้ร่วมกับ Gen to Gen / Local Native ไม่ได้', 'bad'); return; }
    const pcs = privCustom(v).filter(y => String(y.l || '').trim() || num(y.v)); if (pcs.some(y => !String(y.l || '').trim())) { toast('สิทธิพิเศษ / แคมเปญที่เพิ่มเอง: ใส่ชื่อให้ครบ', 'bad'); return; }
    const d = a.rec.deal, com = { campaign_id: v.campaign_id || 'pending', ...Object.fromEntries(COM_PRIV.map(k => [k, k === 'priv_hk' ? (num(v.priv_hk) || null) : (v[k] || null)])), priv_custom: pcs.map(y => ({ l: String(y.l).trim(), v: num(y.v) })), ...actor(), src: m.mgr ? (S.role.role === 'exec' ? 'ผู้บริหารแก้ (ค่าคอม)' : 'ผจก. แก้ (ค่าคอม)') : 'เซลล์เลือก (ค่าคอม)' };
    if (await saveFlow(a, { deal: { ...d, com, com_hist: [...(d.com_hist || []), d.com || { ...dealComPick(d), at: null }].slice(-20) } }, m.mgr ? (S.role.role === 'exec' ? 'ผู้บริหารแก้แคมเปญที่ใช้คิดค่าคอม' : 'ผจก. แก้แคมเปญที่ใช้คิดค่าคอม') : 'บันทึกแคมเปญที่เบิกค่าคอมแล้ว')) { S.modal = null; render(); }
  }
});

// 1/12: the campaign part in two columns: the commission (what the seller picked) and the company's (the real accounting data);
// everything else (price, discount, down, finance, rate, car margin, AT Step) is one set for both
const DEAL_CAMP_ROWS = /^(เซลล์เลือกแคมเปญ|แคมเปญ Honda|Honda แคมเปญ|สิทธิพิเศษ Honda|สิทธิพิเศษ \(Margin\)|รวม Margin)/;
function dealCampTwo(a, d, D) {
  const c = dealCom(a, D) || {}, diff = num(c.margin) - num(d.margin);
  // the seller: the commission column only (the accounting column is the company's)
  if (isSales()) { if (!isMine(a.sales)) return ''; const r1 = (k, v, n) => `<tr class="border-t border-line align-top"><td class="py-1 pr-2 text-muted nowrap">${k}</td><td class="py-1 ${n ? 'num' : ''}">${v}</td></tr>`;
    return `<div class="mt-2"><div class="text-xs font-semibold mb-1">แคมเปญที่ใช้คิดค่าคอม</div><table class="w-full text-sm"><tbody>${r1('แคมเปญ Honda', esc(c.campaign || '–'))}${r1('สิทธิพิเศษ Honda', esc(c.privileges || '–'))}${r1('Honda แคมเปญ', money(c.margin_honda), true)}${r1('สิทธิพิเศษ (Margin)', money(c.margin_priv), true)}${r1('<b>รวม Margin</b>', `<b>${money(c.margin)}</b>`, true)}</tbody></table>${c.bad ? `<div class="text-xs" style="color:var(--bad)">${esc(c.bad)}</div>` : ''}</div>`; }
  const row = (k, l, r, n) => `<tr class="border-t border-line align-top"><td class="py-1 pr-2 text-muted nowrap">${k}</td><td class="py-1 pr-2 ${n ? 'num' : ''}">${l}</td><td class="py-1 ${n ? 'num' : ''}">${r}</td></tr>`;
  const t = v => esc(v || '–');
  return `<div class="mt-2 overflow-x-auto"><table class="w-full text-sm"><tbody><tr class="text-xs text-muted"><td class="py-1"></td><td class="py-1 font-semibold" style="color:var(--ink)">ค่าคอม (เซลล์เลือก)</td><td class="py-1 font-semibold" style="color:var(--ink)">บัญชี (บริษัทเลือก)</td></tr>
    ${row('แคมเปญ Honda', t(c.campaign), t(d.campaign))}
    ${row('สิทธิพิเศษ Honda', t(c.privileges), t(d.privileges))}
    ${row('Honda แคมเปญ', money(c.margin_honda), money(d.margin_honda), true)}
    ${row('สิทธิพิเศษ (Margin)', money(c.margin_priv), money(d.margin_priv), true)}
    ${row('<b>รวม Margin</b>', `<b>${money(c.margin)}</b>`, `<b>${money(d.margin)}</b>`, true)}</tbody></table>
    <div class="text-xs ${c.same ? 'text-muted' : ''}" ${c.same ? '' : 'style="color:var(--warn)"'}>${c.same ? 'ค่าคอมและบัญชีใช้แคมเปญเดียวกัน' : `ค่าคอมต่างจากบัญชี ${diff > 0 ? '+' : ''}${money(diff)} · ${esc((c.pick || {}).from || '')} · ผจก. ตรวจก่อนยืนยันเบิก`} · ส่วนอื่น (ราคา ส่วนลด ดาวน์ ไฟแนนซ์ ดอกเบี้ย Margin รถ AT Step) ใช้ชุดเดียวกัน${c.bad ? `<div style="color:var(--bad)">${esc(c.bad)}</div>` : ''}</div></div>`;
}
