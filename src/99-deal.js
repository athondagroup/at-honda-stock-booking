// ---------- the sale terms in the finance step (24/10): price, discounts, down, instalments, campaign, margin
// Keyed on the booking (Google Form bookings: here, the first time, by the sales). After that the sales may change
// them once more, when the finance is approved (cash: before delivery), and the branch admin or a manager approves;
// the branch admin, the managers and the executive change them directly. Every change keeps the old values.
// The PO cannot change once the car is delivered (in this web or in the IDS DL file).
// Only function declarations here: the first render runs before this part of the file.
function poLocked(a) { const fl = a.flow || {}; return !!(fl.done && fl.done.delivered) || !!fl.lateUpdate || !!fl.history || !!a.done; }
function dealAdmin(a) { return perms().write && (adminOwns(a) || canApproveBr(a.br)); }
function dealMonthly(v) {
  const amt = num(v.fin_amount), rate = Number(v.rate), term = parseInt(v.term, 10);
  if (!amt || !term || !(rate >= 0)) return null;
  return Math.round(amt * (1 + rate / 100 * term / 12) / term);
}
// the car price comes from the web price list (model + grade + colour, as the booking price);
// the colour surcharge is split out because the margin is worked out on the price without it (23/10)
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
  const d = a.rec.deal || {}, fl = a.flow || {}, conf = !!(fl.done && fl.done.confirmed), live = !a.cancelled && perms().write, open = live && !conf;
  const first = !d.at, admin = live && dealAdmin(a), own = open && canEditBooking(a);
  const reqOpen = !!(d.req && d.req.at);
  const salesWindow = isCash(a.rec) || !!(fl.done && fl.done.fin);
  return { d, first, admin, mayFirst: first && (own || admin), mayAdmin: !first && admin, mayReq: !first && own && !admin && !reqOpen && !d.sales_edit && salesWindow && !poLocked(a),
    usedReq: !!d.sales_edit, reqOpen, salesWindow };
}
function dealRows(d, cash) {
  const r = [['ราคารถ (ราคาเต็ม)', money(d.price)]];
  if (d.price_add) r.push(['บวกราคารถ', `${money(d.price_add)}${d.price_add_note ? ' · ' + d.price_add_note : ''}`]);
  r.push(['ส่วนลดราคารถ', money(d.disc)]);
  if (!cash && d.fin_co) r.push(['บริษัทไฟแนนซ์', d.fin_co]);
  if (!cash) r.push(['เงินดาวน์', money(d.down)]);
  if (!cash && num(d.ins_credit)) r.push(['ค่าประกันคุ้มครองสินเชื่อ', `${money(d.ins_credit)} · ${d.ins_credit_by === 'down' ? 'หักจากเงินดาวน์' : d.ins_credit_by === 'pay' ? 'ชำระวันรับรถ' : 'ยังไม่ระบุ'}`]);
  if (!cash && d.ins_credit_by === 'down' && num(d.ins_credit)) r.push(['เงินดาวน์สุทธิ', money(num(d.down) - num(d.ins_credit))]);
  if (!cash) r.push(['ส่วนลดดาวน์', money(d.down_disc)], ['ยอดจัด', money(d.fin_amount)], ['ดอกเบี้ย', d.rate !== null && d.rate !== undefined ? d.rate + ' %' : '–'], ['จำนวนงวด', d.term ? d.term + ' งวด' : '–']);
  if (!cash && !termEmpty(d.fn_pct)) r.push(['คอมไฟแนนซ์', `${d.fn_pct} %${num(d.fn_amt) ? ` · โดยประมาณ ${money(d.fn_amt)} บาท` : ''}`]);
  const mo = cash ? null : dealMonthly(d); if (mo) r.push(['ค่างวดโดยประมาณ', `${money(mo)} บาท / เดือน${d.adv_inst ? ' · ผ่อนต้นงวด (ชำระงวดแรกวันรับรถ)' : ''}`]);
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
  const title = `<div class="font-medium text-sm">เงื่อนไขการขาย (${cash ? 'ซื้อสด' : 'ไฟแนนซ์'})</div>`;
  const editing = m.deal && m.dealMode && ((m.dealMode === 'first' && st.mayFirst) || (m.dealMode === 'admin' && st.mayAdmin) || (m.dealMode === 'req' && st.mayReq));
  if (editing) {
    const lockPrice = !!web && !st.admin;
    const v = { ...m.deal, ...(lockPrice || (web && num(m.deal.price_add)) ? { price: dealPriceAt(web, m.deal) } : {}) };
    const paint = web && num(v.price) === dealPriceAt(web, v) ? web.paint : 0;
    const priceNote = web ? `ดึงจากราคาในเว็บ (${esc(web.src)})${web.paint ? ` · รวมค่าสี ${money(web.paint)}` : ''}${num(v.price_add) ? ` · บวกเพิ่ม ${money(num(v.price_add))} (ราคาเว็บ ${money(web.price)})` : ''}${!lockPrice && num(v.price) && num(v.price) !== dealPriceAt(web, v) ? ` · <b style="color:var(--warn)">ไม่ตรงราคาในเว็บ ${money(web.price)}</b>` : ''}` : 'ยังไม่มีราคารุ่น/เกรด/สีนี้ในเว็บ ใส่เอง';
    const note = m.dealMode === 'first' ? 'บันทึกแล้ว เซลล์ขอแก้ได้อีก 1 ครั้งตอนไฟแนนซ์ผ่าน (แอดมินสาขาหรือผู้จัดการอนุมัติ)'
      : m.dealMode === 'req' ? 'ขอแก้ได้ครั้งเดียว · ส่งแล้วรอแอดมินสาขาหรือผู้จัดการอนุมัติ ตัวเลขเดิมยังใช้อยู่จนกว่าจะอนุมัติ' : 'แอดมินขึ้นไปแก้ได้เลย ระบบเก็บตัวเลขเดิมไว้ในประวัติ';
    const swapSel = swap ? `<div class="field mb-2"><label for="dl-purchase_to">เงื่อนไขการซื้อ</label><select id="dl-purchase_to" data-modal="deal.purchase_to"><option ${cash ? 'selected' : ''}>ซื้อสด</option><option ${cash ? '' : 'selected'}>ไฟแนนซ์</option></select>${(m.deal.purchase_to === 'ซื้อสด') !== isCash(a.rec) ? `<span class="text-xs" style="color:var(--warn)">เปลี่ยนจาก${isCash(a.rec) ? 'ซื้อสด' : 'ไฟแนนซ์'} · ${cash ? 'ข้ามขั้นไฟแนนซ์ ไม่ต้องใส่ดาวน์/ผ่อน' : 'ต้องมีขั้นไฟแนนซ์ผ่านและใส่ดาวน์ ดอกเบี้ย งวด'}</span>` : ''}</div>` : '';
    return `<div class="mt-2 p-3 rounded-lg border border-line" style="background:var(--surface-2)">${title}<div class="mt-2">${swapSel}
      ${termsFields(x, v, { attr: 'data-modal', pre: 'deal', idp: 'dl', paint, priceDisc: true, lockPrice, priceNote, priceAdd: !!web, adm: st.admin && m.dealMode !== 'req', finCo: true })}</div>
      ${m.dealMode === 'admin' && poLocked(a) ? `<div class="field mt-2"><label for="dl-why" class="req">เหตุผลที่แก้หลังส่งมอบ (บังคับ · เก็บในประวัติ)</label><input id="dl-why" data-modal="dealWhy" value="${esc(m.dealWhy || '')}" autocomplete="off" placeholder="เช่น Honda แจ้งเปลี่ยนทางเลือก / บัญชีตรวจพบ"></div>` : ''}
      ${m.dealMode === 'req' ? `<div class="field mt-2"><label for="dl-why" class="req">เหตุผลที่ขอแก้</label><input id="dl-why" data-modal="dealWhy" value="${esc(m.dealWhy || '')}" autocomplete="off" placeholder="เช่น ไฟแนนซ์อนุมัติดาวน์ 25%"></div>` : ''}
      <div class="text-xs text-muted mt-2">${note}</div>
      <div class="flex gap-2 mt-2"><button class="btn btn-dark btn-sm" data-act="deal-save" data-id="${esc(a.id)}">${m.dealMode === 'req' ? 'ส่งขอแก้ไข' : 'บันทึก'}</button><button class="btn btn-ghost btn-sm" data-act="deal-close">ยกเลิก</button></div></div>`;
  }
  if (st.first) return st.mayFirst ? `<div class="mt-2 p-3 rounded-lg border border-line">${title}<div class="text-sm text-muted mt-1">ยังไม่ได้ใส่ราคา ส่วนลด ${cash ? '' : 'ดาวน์ ผ่อน '}แคมเปญ และ Margin (ใบจองจาก Google Form ใส่ที่นี่) · ใบสำคัญรับส่วนลดและค่าคอมใช้ตัวเลขชุดนี้</div>
      <button class="btn btn-dark btn-sm mt-2" data-act="deal-open" data-mode="first" data-id="${esc(a.id)}">ใส่เงื่อนไขการขาย</button></div>` : `<div class="mt-2 p-3 rounded-lg border border-line">${title}<div class="text-sm text-muted mt-1">ยังไม่มีเงื่อนไขการขายในใบจองนี้ · ${!perms().write ? 'บัญชีนี้ดูอย่างเดียว เพิ่มไม่ได้' : a.cancelled ? 'ใบจองถูกยกเลิกแล้ว' : `เพิ่มได้โดยแอดมินสาขา ${esc(a.br || '')} หรือผู้จัดการ/ผู้บริหาร`}</div></div>`;
  const hist = d.hist || [], req = d.req;
  return `<div class="mt-2 p-3 rounded-lg border border-line">${title}
    <table class="tbl text-sm mt-1"><tbody>${dealRows(d, cash).map(([k, v]) => `<tr><td class="text-muted nowrap">${k}</td><td class="${k === 'แคมเปญ Honda' ? '' : 'num'}">${esc(v)}</td></tr>`).join('')}</tbody></table>
    <div class="text-xs text-muted mt-1">ใส่โดย ${who(d.first || d)} ${fmtDT((d.first || d).at)}${d.src ? ` (${esc(d.src)})` : ''}${hist.length ? ` · แก้ไขล่าสุด ${who(d)} ${fmtDT(d.at)} (แก้ไข ${hist.length} ครั้ง)` : ''}${st.usedReq ? ' · เซลล์ใช้สิทธิ์ขอแก้ไขแล้ว' : ''}</div>
    ${!d.campaign_id ? `<div class="mt-2 p-2 rounded-lg text-sm" style="background:var(--warn-soft)">ยังไม่ได้เลือกแคมเปญและ Margin (ใส่ไว้ก่อนมีช่องนี้)${st.admin ? ' · กด "แก้ไขเงื่อนไข" เพื่อใส่ให้ครบ' : ' · แจ้งแอดมินสาขาหรือผู้จัดการให้ใส่ หรือกดขอแก้ไข'}</div>` : ''}
    ${req && req.at ? `<div class="mt-2 p-2 rounded-lg text-sm" style="background:var(--warn-soft)"><b>เซลล์ขอแก้ไข รออนุมัติ</b> · ${who(req)} ${fmtDT(req.at)}${req.why ? ` · เหตุผล: ${esc(req.why)}` : ''}
      <div class="mt-1">${dealDiff(d, req.vals).join(' · ') || 'ไม่มีตัวเลขเปลี่ยน'}</div>
      ${st.admin ? `<div class="flex gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="deal-approve" data-id="${esc(a.id)}">อนุมัติ</button><button class="btn btn-ghost btn-sm" data-act="deal-reject" data-id="${esc(a.id)}">ไม่อนุมัติ</button></div>` : '<div class="text-xs mt-1">รอแอดมินสาขาหรือผู้จัดการอนุมัติ</div>'}</div>` : ''}
    <div class="flex flex-wrap gap-2 mt-2">${st.mayAdmin ? `<button class="btn btn-ghost btn-sm" data-act="deal-open" data-mode="admin" data-id="${esc(a.id)}">แก้ไขเงื่อนไข</button>` : ''}
      ${st.mayReq ? `<button class="btn btn-ghost btn-sm" data-act="deal-open" data-mode="req" data-id="${esc(a.id)}">ขอแก้ไขเงื่อนไข (เหลือ 1 ครั้ง · แอดมินอนุมัติ)</button>` : ''}</div>
    ${!st.admin && canEditBooking(a) && !st.reqOpen && !st.mayReq && !poLocked(a) ? `<div class="text-xs text-muted mt-1">${st.usedReq ? 'ใช้สิทธิ์ขอแก้ไขครบแล้ว ต้องแก้อีก แจ้งแอดมินสาขาหรือผู้จัดการ' : !st.salesWindow ? 'ขอแก้ไขได้ 1 ครั้งเมื่อไฟแนนซ์ผ่าน' : ''}</div>` : ''}
    ${hist.length ? `<details class="mt-1"><summary class="text-xs cursor-pointer">ประวัติการแก้ไข</summary>${hist.slice().reverse().map(h => `<div class="text-xs text-muted">· ${fmtDT(h.at)} ${who(h)}${h.how ? ` (${esc(h.how)})` : ''}: ราคา ${money(h.price)} · ส่วนลด ${money(h.disc)}${h.down !== null && h.down !== undefined ? ` · ดาวน์ ${money(h.down)} · ${h.rate ?? '–'}% ${h.term ?? '–'} งวด` : ''} · ${esc(h.campaign || '–')} · Margin ${money(h.margin)}</div>`).join('')}</details>` : ''}</div>`;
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
    const keep = ['price', 'price_add', 'price_add_note', 'disc', 'down', 'fin_co', 'ins_credit', 'ins_credit_by', 'extra_pay', 'down_disc', 'rate', 'term', 'fn_pct', 'campaign_id', 'campaign_text', 'at_step', 'margin_car', 'margin_at', 'margin_honda', 'priv_gtg', 'priv_ln', 'priv_td', 'priv_hk', 'margin_priv', 'ins1_by', 'ins1_kind', 'ins2_by', 'ins3_by', 'ins2_kind', 'ins3_kind', 'reg_by', 'reg_type', 'adv_inst'];
    // a first entry starts from what the booking or the old commission data already has
    S.modal.deal = d.at ? Object.fromEntries(keep.map(k => [k, k === 'extra_pay' ? xpArr(d.extra_pay).map(y => ({ ...y })) : d[k] ?? ''])) : { price: (web && web.price) || num(cm.price) || num(r.price) || '', ...(isCash(r) ? { disc: num(r.discount) || num(cm.discount) || '', down_disc: num(cm.down_disc) || '' } : { disc: '', down_disc: num(cm.down_disc) || num(r.discount) || num(cm.discount) || '' }), down: num(cm.down) || '', rate: cm.rate ?? '', term: cm.term ?? '', campaign_id: '', at_step: '' };
    // the sales' own campaign pick is kept; the admin decides the one that counts (same as the sales / own pick / uploaded sheet)
    // the finance company: the one confirmed at "ไฟแนนซ์ผ่าน", else the one applied to on the booking (10/11)
    if (!S.modal.deal.fin_co) S.modal.deal.fin_co = (r.flow && r.flow.fin && r.flow.fin.company) || (FINANCE.includes(r.finance) ? r.finance : '') || '';
    const dd = S.modal.deal; dd.sales_camp_id = d.sales_camp_id ?? (d.at && !/แอดมิน/.test(String(d.how || '')) ? d.campaign_id || '' : ''); dd.sales_camp = d.sales_camp ?? (dd.sales_camp_id && d.campaign ? d.campaign : '');
    dd.adm_mode = d.adm_mode || (dd.sales_camp_id && (!dd.campaign_id || dd.campaign_id === dd.sales_camp_id) ? 'same' : 'own');
    if (dd.adm_mode === 'same' && dd.sales_camp_id) dd.campaign_id = dd.sales_camp_id;
    // a campaign picked in the campaign report is already there: no need to choose it again (the money follows the campaign table)
    const pk = (((S.ref.get('honda_pay') || {}).picks || {})[String(atVin(a) || '').toUpperCase()]) || null;
    if (pk && dealState(a).admin && (!dd.campaign_id || dd.campaign_id === 'pending') && campOptions(termsCtxAt(a, derive())).opts.some(y => y.ok && y.value === pk.cid)) { dd.campaign_id = pk.cid; dd.margin_honda = ''; dd.margin_priv = ''; dd.adm_mode = 'own'; dd.adm_file = 'รายงานสรุปแคมเปญ'; }
    S.modal.campMatch = null;
    // a margin on the car saved by the old rule (on the price with the add-on / cut) is worked out again on the real car price (10/11)
    if (d.at && !termEmpty(dd.margin_car)) { const xx = termsCtxAt(a, derive()), stp = marginStdFor(xx, dd.campaign_id), oldAuto = Math.round((num(d.price) - num(d.paint)) * stp.pct);
      if (xx.mbase && num(dd.margin_car) === oldAuto && Math.round(xx.mbase * stp.pct) !== oldAuto) dd.margin_car = ''; }
    // a price taken from the price list under the old grade lookup ("EL+" read as "EL", fixed 11/11): the list price now, and the
    // car margin worked out again from it
    if (d.at && /^ใบราคา/.test(String(d.price_src || '')) && web && web.price && num(d.price) !== web.price && num(d.price_add) === 0) {
      const xx = termsCtxAt(a, derive()), stp = marginStdFor(xx, dd.campaign_id), oldAuto = Math.round((num(d.price) - num(d.paint)) * stp.pct);
      toast(`ราคาตามใบราคาเป็น ${money(web.price)} บาท (ที่บันทึกไว้ ${money(num(d.price))}) ใส่ราคาใหม่ให้แล้ว ตรวจแล้วกดบันทึก`, 'bad');
      dd.price = web.price; if (num(dd.margin_car) === oldAuto) dd.margin_car = '';
    }
    dd.purchase_to = isCash(r) ? 'ซื้อสด' : 'ไฟแนนซ์';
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
    if (!st.admin) { vals.sales_camp_id = vals.campaign_id; vals.sales_camp = vals.campaign; }
    else { vals.sales_camp_id = v.sales_camp_id || (prev.sales_camp_id ?? null) || null; vals.sales_camp = v.sales_camp || prev.sales_camp || null; vals.adm_mode = v.adm_mode || 'own'; vals.adm_file = v.adm_mode === 'own' ? v.adm_file || null : null; vals.adm_camp_by = vals.sales_camp_id && vals.campaign_id !== vals.sales_camp_id ? actor() : null; }
    if (mode === 'req') {
      const why = String(S.modal.dealWhy || '').trim(); if (!why) { toast('ใส่เหตุผลที่ขอแก้', 'bad'); $('#dl-why')?.focus(); return; }
      if (await saveFlow(a, { deal: { ...prev, req: { vals, why, ...actor() } } }, 'ส่งขอแก้ไขแล้ว รอแอดมินสาขาหรือผู้จัดการอนุมัติ')) { S.modal.deal = null; S.modal.dealMode = null; render(); }
      return;
    }
    const first = mode === 'first';
    const lockWhy = !first && poLocked(a) ? String(S.modal.dealWhy || '').trim() : '';
    if (!first && poLocked(a) && !lockWhy) { toast('ส่งมอบแล้ว ต้องใส่เหตุผลที่แก้', 'bad'); $('#dl-why')?.focus(); return; }
    const rec = { ...(first ? {} : prev), ...vals, ...actor(), how: first ? null : (lockWhy ? 'แอดมินแก้หลังส่งมอบ' : 'แอดมินแก้'), why: lockWhy || null, first: first ? actor() : prev.first || { at: prev.at, by: prev.by, role: prev.role }, hist: first ? [] : [...(prev.hist || []), dealOld(prev)], src: first ? 'ขั้นไฟแนนซ์' : prev.src };
    if (await saveFlow(a, { deal: rec }, first ? 'บันทึกเงื่อนไขการขายแล้ว' : 'แก้ไขเงื่อนไขแล้ว')) {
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
