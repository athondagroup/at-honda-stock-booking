// ------------------------------------------------------------------ ใบจองจากหน้าใบเสนอราคา (quote/) (ขอ 24/11)
// 1. หน้าใบเสนอราคากด "ส่งเข้าเว็บ AT stock" → เก็บร่างใบจองไว้ในใบเสนอราคา (quotes/<id>.stock) แล้วเปิด ?qbk=<id>
//    ที่นี่เปิดฟอร์มใบจองที่กรอกไว้ให้: รุ่น เกรด สี ราคา เงื่อนไขการขาย FOC และรูปใบจองที่หน้าใบเสนอราคาสร้าง (แนบในข้อ 1)
//    เซลล์แนบสลิปมัดจำ ใส่เลขที่ใบจองแล้วบันทึกตามขั้นตอนเดิม · ใบจองเก็บ quote_id ไว้ ใบสั่งแต่งรถเริ่มจากของแถมในใบเสนอราคา
// 2. ?bk=<id> เปิดใบจองนั้น (ลิงก์จากประวัติในหน้าใบเสนอราคา)
// 3. สรุปรถว่างต่อสเปก (ref/avail) ให้หน้าใบเสนอราคาโชว์จำนวนรถในสต็อกตอนเลือกรุ่นและสี (ไม่มีชื่อลูกค้า มีแค่ตัวเลข)
// Only function declarations / ACTIONS / listeners here.
function qbkParam(k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } }
function qbkDropParam() { try { const u = new URL(location.href); ['qbk', 'bk', 'lead', 'name', 'tel'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* old browser */ } }
async function qbkFetch(id) {
  if (window.__WEB && window.__WEB.quoteDoc) return window.__WEB.quoteDoc(id);
  if (DB) { const s = await DB.collection('quotes').doc(id).get(); return s.exists ? s.data() : null; }
  return null;
}
async function qbkImage(img) {
  if (!img) return null;
  try {
    if (window.__WEB && window.__WEB.assetBlob) return await window.__WEB.assetBlob(img);
    return await (await fetch(imgSrc(img))).blob();
  } catch (e) { return null; }
}
// the quotation's draft → the booking form (the same keys as newBookingDraft and the sale terms box)
async function qbkOpen(id) {
  S.qbk = { id, state: 'loading' }; S.view = 'book'; S.sub.book = 'new'; S.modal = null; render();
  let q = null; try { q = await qbkFetch(id); } catch (e) { q = null; }
  const st = q && q.stock, g = st && st.draft;
  if (!g) { S.qbk = { id, state: 'missing' }; toast('ไม่พบร่างใบจองจากใบเสนอราคานี้', 'bad'); render(); return; }
  if (!perms().book) { S.qbk = { id, state: 'denied' }; toast('บัญชีนี้ลงใบจองไม่ได้', 'bad'); render(); return; }
  resetBooking();
  const d = S.draft.booking, filled = [];
  const set = (k, v) => { if (v !== undefined && v !== null && v !== '') { d[k] = typeof v === 'number' ? String(v) : v; filled.push(k); } };
  set('customer', g.customer); set('phone', g.phone); set('model', g.model); set('grade', g.grade); set('color', g.color);
  set('purchase', g.purchase); set('finance', g.finance); set('deposit', g.deposit); set('discount', g.discount);
  set('insurance', g.insurance); set('insurance_kind', g.insurance_kind); set('foc_total', g.foc_total); set('note', g.note);
  // แหล่งที่มา / Lead ID / รถเก่าเทิร์น (29/11) · a source this web doesn't list goes to อื่น ๆ
  if (g.source) { if (SOURCES.includes(g.source)) set('source', g.source); else { set('source', 'อื่น ๆ'); set('source_other', g.source); } }
  set('lead_id', g.lead_id);
  if (g.trade === 'no' || g.trade === 'yes') { set('trade', g.trade); if (g.trade === 'yes') { set('t_brand', g.t_brand); set('t_model', g.t_model); set('t_year', g.t_year); set('t_price', g.t_price); set('t_sale', g.t_sale); } }
  if (g.booking_date && g.booking_date <= todayISO()) set('booking_date', g.booking_date);
  if (S.role.role !== 'sales' && g.sales) set('sales', fitSales(g.sales) || g.sales);
  if (!myBranch() && g.br && BR[g.br]) set('br', g.br);
  d.deal = JSON.parse(JSON.stringify(g.deal || {}));
  // 2/12: the price year always comes along (HR-V MY26 'ราคาเก่า' vs MY27 have the same grade names)
  if (g.price_tier === 'old') d.price_tier = 'old';
  if (g.price_year) d.price_year = g.price_year;
  d.quote_id = id;
  d.quote = { id, at: st.at || null, by: st.by || null, sum: g.sum || null, po: Array.isArray(g.po) ? focFill(g.po, d.model || g.model, d.grade || g.grade) : [] };
  d.aiFields = filled;
  const blob = await qbkImage(st.img);
  if (blob) S.files.bk.push({ blob, url: URL.createObjectURL(blob), name: 'ใบจองจากใบเสนอราคา.png', quote: true });
  S.qbk = { id, state: blob ? 'ready' : 'noimg' };
  qbkDropParam(); render(); window.scrollTo(0, 0);
}
// the booking's price: the price list's current price, or ราคาเดิม when the quotation was made on an old-price model (ตกลง 24/11:
// ใบจองใช้ราคาตามรุ่นราคาที่เลือกในใบเสนอราคา · คีย์ผิด แอดมินแก้ใน AT stock ได้) · picking another model / grade here goes back to the current price
function bookPriceOf(d) { return priceOf(d.model, d.grade, d.color, d.price_year || bookYear(d.model), d.price_tier === 'old'); }
document.addEventListener('change', ev => { const k = ev.target && ev.target.dataset && ev.target.dataset.draft; if ((k === 'booking.model' || k === 'booking.grade') && S.draft.booking) { S.draft.booking.price_tier = ''; S.draft.booking.price_year = ''; } }, true);
// the banner over the booking form, and what goes to the accessories order later
function qbkHead(d) {
  if (!d || !d.quote_id) return S.qbk && S.qbk.state === 'loading' ? '<div class="p-3 rounded-lg text-sm" style="background:var(--surface-2)"><span class="spin"></span> กำลังดึงข้อมูลจากใบเสนอราคา…</div>' : '';
  const s = d.quote.sum || {}, img = S.files.bk.some(x => x.quote);
  return `<div class="p-4 rounded-lg border" style="border-color:var(--good);background:var(--good-soft, #ecfdf3)">
    <div class="flex flex-wrap items-start gap-3"><div class="flex-1 min-w-[220px]"><div class="font-head font-semibold">ใบจองจากใบเสนอราคา</div>
      <div class="text-sm mt-1">${esc([s.model, s.grade, s.color].filter(Boolean).join(' · '))}${s.net ? ` · ราคาสุทธิ <b class="num">${money(s.net)}</b>` : ''}${s.cash ? ' · ซื้อสด' : s.term ? ` · ดาวน์ <b class="num">${money(s.down)}</b> · ผ่อน ${esc(s.term)} งวด ${s.rate !== undefined && s.rate !== '' ? `ดอกเบี้ย ${esc(s.rate)}%` : ''}${s.monthly ? ` · งวดละ <b class="num">${money(s.monthly)}</b>` : ''}` : ''}</div>
      ${(() => { const p = typeof bookTermsPrice === 'function' ? bookTermsPrice(d) : null; return p && s.price && Math.abs(p.price - s.price) >= 1 ? `<div class="text-sm mt-1" style="color:var(--warn)">ราคารถในใบเสนอราคา <b class="num">${money(s.price)}</b>${s.tier === 'old' ? ' (ราคาเดิม)' : ''} ไม่ตรงกับใบราคาในเว็บ <b class="num">${money(p.price)}</b> · ยอดจัดและค่างวดด้านล่างคิดจากราคาในเว็บ ตรวจก่อนบันทึก</div>` : ''; })()}
      ${d.price_tier === 'old' ? '<div class="text-sm mt-1">ใช้<b>ราคาเดิม</b>ตามรุ่นราคาที่เลือกในใบเสนอราคา</div>' : ''}
      <div class="text-xs text-muted mt-1">ช่องที่มีแถบสีเขียวกรอกจากใบเสนอราคาแล้ว ตรวจอีกครั้ง · ${img ? 'รูปใบจองที่สร้างจากใบเสนอราคาแนบในข้อ 1 แล้ว' : '<span style="color:var(--warn)">ดึงรูปใบจองไม่ได้ แนบรูปเองในข้อ 1</span>'} · แนบสลิปมัดจำ ใส่เลขที่ใบจองแล้วกดบันทึก</div></div>
      <a class="btn btn-ghost btn-sm" href="${qUrl()}" ${window.__WEB ? '' : 'target="_blank" rel="noopener"'}>กลับใบเสนอราคา</a></div></div>`;
}
function qbkPoBox(d) {
  if (!d || !d.quote_id) return '';
  const po = d.quote.po || [];
  return `<fieldset class="p-4 rounded-lg border border-line"><legend class="font-head font-semibold px-1">ใบสั่งแต่งรถ (จากของแถมในใบเสนอราคา)</legend>
    ${po.length ? `<table class="tbl text-sm"><thead><tr><th>ลำดับ</th><th>รายการ</th><th class="text-right">ทุน FOC</th><th>ลูกค้าชำระ</th></tr></thead><tbody>${po.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}${x.part ? ` <span class="code text-xs">${esc(x.part)}</span>` : ''}${x.vendor ? ` ${chip(/honda/i.test(x.vendor) ? 'Honda' : 'Sub', /honda/i.test(x.vendor) ? 'bad' : 'ink')}` : ''}${x.nofoc ? ' <span class="text-xs" style="color:var(--warn)">ไม่มีในรายการ FOC · ใส่ทุนเอง</span>' : ''}</td><td class="num text-right">${x.cpay ? '–' : money(x.cost)}</td><td>${x.cpay ? `ชำระเพิ่ม ${money(x.cprice)}` : ''}</td></tr>`).join('')}</tbody></table>`
      : '<p class="text-sm text-muted">ใบเสนอราคาไม่มีรายการของแถม</p>'}
    <p class="text-xs text-muted mt-2">บันทึกใบจองแล้ว รายการนี้ขึ้นในใบสั่งแต่งรถของใบจองนี้ให้เลย (แก้เพิ่มได้ที่ขั้น "ใบสั่งแต่งรถ")</p></fieldset>`;
}
// the accessories order of a booking from the quotation starts from the quotation's gifts
function qbkPoItems(a) { const q = a && a.rec && a.rec.quote; return q && Array.isArray(q.po) ? poGpFix(focFill(q.po, a.model, a.grade).map(x => ({ qty: 1, part: '', vendor: '', sale: 0, ...x, custom: true, cat: x.cat || 'จากใบเสนอราคา' }))) : []; }
// ---- stock per spec for the quotation page: free cars, quota on the way, bookings waiting (counts only)
function qbkAvail(D) {
  const out = {};
  for (const [k, s] of Object.entries(D.specs || {})) {
    if (!(s.total || s.incoming || s.waiting)) continue;
    const b = {}; Object.entries(s.freeBy || {}).forEach(([br, n]) => { if (n) b[br] = n; });
    out[k] = { f: s.free || 0, i: s.incoming || 0, w: s.waiting || 0, ...(Object.keys(b).length ? { b } : {}) };
  }
  // ราคาเดิม (29/11): o = the old-price part of the counts (old model code / "ราคาเดิม" in IDS, carOldPrice) · Quota is always the new price
  const old = {}, od = k => (old[k] ||= { f: 0, n: 0, w: 0, b: {} });
  for (const c of (D.cars && D.cars.values ? D.cars.values() : [])) {
    if (!out[c.spec] || !carOldPrice(c)) continue;
    const o = od(c.spec); o.n++;
    if (c.status === 'free') { o.f++; o.b[c.br] = (o.b[c.br] || 0) + 1; }
  }
  (D.bookings || []).forEach(b => { const r = b.app && b.app.rec; if (b.state === 'waiting' && out[b.spec] && r && (r.price_tier === 'old' || r.price_old)) od(b.spec).w++; });
  for (const [k, o] of Object.entries(old)) out[k].o = { f: o.f, w: o.w, ...(Object.keys(o.b).length ? { b: o.b } : {}) };
  // 2/12: per model year (HR-V e:HEV MY26 ราคาเก่า / MY27 ใหม่ share grade names): y[year] = { n: cars in stock, f: free,
  // on / of: the old-price part of them, b: free per branch }
  const yr = {};
  for (const c of (D.cars && D.cars.values ? D.cars.values() : [])) {
    if (!out[c.spec] || !c.year) continue;
    const y = ((yr[c.spec] ||= {})[c.year] ||= { n: 0, f: 0, on: 0, of: 0, b: {} }), old = carOldPrice(c);
    y.n++; if (old) y.on++;
    if (c.status === 'free') { y.f++; if (old) y.of++; y.b[c.br] = (y.b[c.br] || 0) + 1; }
  }
  for (const [k, ys] of Object.entries(yr)) out[k].y = Object.fromEntries(Object.entries(ys).map(([y, v]) => [y, { n: v.n, f: v.f, on: v.on, of: v.of, ...(Object.keys(v.b).length ? { b: v.b } : {}) }]));
  return out;
}
// 30/11: same text whatever the key order (jsonb stores keys in its own order, so a plain compare always differed and every open web rewrote it)
function qbkStable(v) { return v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(qbkStable).join(',') + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + qbkStable(v[k])).join(',') + '}' : JSON.stringify(v); }
function qbkPublish() {
  if (!DB || S.mode !== 'shared' || !(typeof ltAllLoaded === 'function' ? ltAllLoaded() : S.colsLoaded)) return;
  if (S.qbkPubAt && Date.now() - S.qbkPubAt < 120000) return;
  S.qbkPubAt = Date.now();
  let specs; try { specs = qbkAvail(derive()); } catch (e) { return; }
  const cur = S.ref.get('avail');
  if (cur && qbkStable(cur.specs || {}) === qbkStable(specs)) return;
  write('ref', 'avail', { specs, at: new Date().toISOString(), ...actor() }).catch(() => { /* next round */ });
}
function qbkTick() {
  if (S.mode === 'connecting' || !S.me) return;
  const ready = S.mode !== 'shared' || (typeof ltAllLoaded === 'function' ? ltAllLoaded() : !!S.colsLoaded);
  if (!ready) return;
  if (!S.qbkDone) {
    S.qbkDone = true;
    const q = qbkParam('qbk'), b = qbkParam('bk');
    let L = qbkParam('lead'), Ln = qbkParam('name'), Lt = qbkParam('tel');
    try { const k = JSON.parse(localStorage.getItem('ath-lead') || 'null'); localStorage.removeItem('ath-lead'); if (!L && k && Date.now() - k.at < 30 * 60e3) { L = k.lead; Ln = k.name; Lt = k.tel; } } catch (e) { /* ignore */ }
    if (q) qbkOpen(q);
    else if (L) { S.leadPre = { id: String(L).trim(), name: String(Ln || '').trim(), tel: String(Lt || '').trim() }; qbkDropParam(); S.view = 'book'; S.sub.book = 'list';
      if (perms().book && qOk()) { S.modal = { kind: 'bkpick', v: 'quote' }; render(); } else leadOpenForm(); }
    else if (b) { qbkDropParam(); S.view = 'book'; S.sub.book = 'list'; S.modal = { kind: 'at', id: b }; render(); }
  }
  qbkPublish();
}
setInterval(qbkTick, 1500);
// the quotation page is for sales, managers and the executive: branch admins (แอดมิน) don't see it (ขอ 29/11)
// 30/11: the preview shows the same buttons and opens the real quote page (same login as the real web) in a new tab
function qOk() { return S.role.role !== 'admin'; }
function qUrl() { return window.__WEB ? 'quote/' : 'https://athondagroup.github.io/at-honda-stock-booking/quote/'; }
function qTarget() { return window.__WEB ? '' : 'target="_blank" rel="noopener"'; }
// sales get the bottom-bar link; managers and the executive get a button on the booking page instead (ขอ 29/11)
function qNav() { return qOk() && S.role.role === 'sales'; }
function qBookBtn() { return qOk() && S.role.role !== 'sales' ? `<a class="btn btn-ghost" href="${qUrl()}" ${qTarget()}>ใบเสนอราคา</a>` : ''; }
// sales and the branch admin see their own branch on the booking page, with no branch picker (ขอ 29/11)
function bookOwnBr() { const r = S.role.role; return r === 'admin' ? (S.role.branch || null) : r === 'sales' ? (salesBranch(S.role.sales) || null) : null; }
function withOwnBr(fn) {
  const own = bookOwnBr(); if (!own) return fn();
  const pb = S.br, ps = S.brScope; S.br = own; S.brScope = [own];
  try { return fn(); } finally { S.br = pb; S.brScope = ps; }
}
// ---- "+ ใบจอง AT Honda" on the web: start from the quotation page (recommended, ขอ 29/11) or the old form (keyed by hand, no AI)
function qbkPickModal(m) {
  const v = m.v || 'quote', o = (id, t, d, tag) => `<label class="flex gap-3 items-start p-3 rounded-lg border cursor-pointer" style="border-color:${v === id ? 'var(--red)' : 'var(--line)'};${v === id ? 'box-shadow:0 0 0 3px var(--red-soft, #fbe7e7)' : ''}">
    <input type="radio" name="bkpick" value="${id}" data-bkpick ${v === id ? 'checked' : ''} class="mt-1"><span><b class="font-head">${t}</b>${tag ? ' <span class="chip" style="background:var(--red);color:#fff">แนะนำ</span>' : ''}<span class="block text-sm text-muted mt-0.5">${d}</span></span></label>`;
  const L = S.leadPre;
  return `<div class="flex items-start justify-between gap-3 mb-3"><h2 class="font-head text-xl font-semibold">ลงใบจองใหม่</h2><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
    ${L ? `<div class="p-3 rounded-lg text-sm mb-3" style="background:var(--surface-2)"><b>จาก Lead Bot</b> · ${esc(L.id)}${L.name ? ' · ' + esc(L.name) : ''}${L.tel ? ' · ' + esc(L.tel) : ''}<span class="block text-xs text-muted mt-0.5">แหล่งที่มา Lead ID ชื่อ และเบอร์ลูกค้า ใส่ให้แล้วทั้ง 2 ทาง</span></div>` : ''}
    <div class="flex flex-col gap-3">
      ${o('quote', 'ทำจากใบเสนอราคา', 'เลือกรุ่น สี ไฟแนนซ์ ของแถม แหล่งที่มา รถเทิร์น → สร้างใบจอง → ส่งกลับมาแนบสลิป · ของแถมไปใบสั่งแต่งรถเอง', true)}
      ${o('old', 'ลงใบจองแบบเดิม', 'แนบรูปใบจองกระดาษกับสลิป แล้วกรอกข้อมูลเองทุกช่อง · ใช้เมื่อไม่ได้ทำใบเสนอราคา', false)}
    </div>
    <div class="flex flex-wrap gap-2 mt-4"><button class="btn btn-red" data-act="bk-pick-go">${v === 'quote' ? 'ไปหน้าใบเสนอราคา' : 'เปิดฟอร์มใบจอง'}</button><button class="btn btn-ghost" data-act="close">ยกเลิก</button></div>`;
}
Object.assign(ACTIONS, {
  'bk-pick'() { S.leadPre = null; S.modal = { kind: 'bkpick', v: 'quote' }; render(); },
  'bk-pick-go'() {
    const v = (S.modal && S.modal.v) || 'quote';
    const L = S.leadPre, u = qUrl() + (L ? '?' + new URLSearchParams({ lead: L.id, name: L.name || '', tel: L.tel || '' }).toString() : '');
    S.leadPre = null; // 13/12: one lead link fills one booking only, never a later one
    if (v === 'quote') { if (window.__WEB) location.href = u; else window.open(u, '_blank'); return; }
    if (L) { leadOpenForm(L); return; }
    if (S.draft.booking && S.draft.booking.from_lead) resetBooking(); // an unsaved form opened from a lead link is not carried into a new booking
    S.modal = null; S.sub.book = 'new'; setHash(); render();
  }
});
// 13/12: any other way into a new booking form (+ ใบจอง for admins, the summary page link) also drops an unsaved form
// that was filled from a lead link, so another customer's booking never starts with that lead's name and phone
(function () {
  const dropLead = el => { if (el && el.dataset && el.dataset.sub === 'new' && (el.dataset.key === 'book' || el.dataset.view === 'book') && S.draft.booking && S.draft.booking.from_lead) resetBooking(); };
  const g = ACTIONS.go, sb = ACTIONS.sub;
  ACTIONS.go = function (el) { dropLead(el); return g.apply(this, arguments); };
  ACTIONS.sub = function (el) { dropLead(el); return sb.apply(this, arguments); };
})();
// 12/12: the Lead Bot's "จอง" button in Telegram opens the web (?lead=LD-…&name=…&tel=…) instead of the Google Form
function leadOpenForm(L0) {
  const L = L0 || S.leadPre; S.leadPre = null; S.modal = null; S.view = 'book'; S.sub.book = 'new';
  if (!perms().book) { toast('บัญชีนี้ลงใบจองไม่ได้', 'bad'); render(); return; }
  resetBooking();
  if (L) { const d = S.draft.booking; d.source = 'Lead Bot — รับเคสผ่าน Telegram'; d.lead_id = L.id; d.from_lead = L.id; if (L.name) d.customer = L.name; if (L.tel) d.phone = L.tel; }
  setHash(); render(); window.scrollTo(0, 0);
}
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.bkpick !== undefined && S.modal && S.modal.kind === 'bkpick') { S.modal.v = t.value; render(); } });
// ---- รหัสอะไหล่ของแถมที่เซลล์พิมพ์เองในใบเสนอราคา (4/12): ชื่อไม่ตรงรายการ FOC ทุกตัวอักษร จึงไม่มีรหัส
// เทียบด้วยคำสำคัญในรุ่นนั้น ถ้าเจอหลายตัวใช้ทุนที่ใส่ตัดสิน · "… H" = ของแท้ชุด DVP ของรุ่น · สายลากจูง / สายพ่วงแบต = SAFETY SET
const FOC_SVC = /พ\.?ร\.?บ|พ่นกันสนิม|เคลือบสี|พ่นฆ่าเชื้อ|น้ำมัน\s*\d|จองภายใน|ประกัน|เช็กระยะ|เช็คระยะ|ค่าจด|ช่วยเหลือฉุกเฉิน|ส่วนลด/;
const FOC_KEYS = [['ไฟส่องเท้า'], ['บันได'], ['กันสาด'], ['ถาดท้าย'], ['สัญญาณกะระยะ', 'เซ็นเซอร์'], ['xtra cole', 'ฟิล์ม'], ['กรอบป้าย'], ['พรม'], ['ผ้ายาง', 'ยางปูพื้น'], ['ม่าน', 'บังแดด'], ['ผ้าคลุม'], ['สเกิร์ต'], ['สปอยเลอร์'], ['กล้อง'], ['memory', 'เมม'], ['เซรามิก']];
const focNorm = s => String(s || '').toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
function focGuess(x, model, grade) {
  const name = focNorm(x && x.name);
  if (!name || (x && x.part) || (x && (x.ult || x.hon))) return null;
  if (FOC_SVC.test(name)) return { svc: true };
  const codes = [...(MODEL_CODES[model] || []), 'OT', 'ALL'], cat = focCatalog().filter(i => codes.includes(i.model) && focFits(i, model)), cost = Number(x.cost) || 0;
  const pick = (i, extra) => ({ part: i.part || '', vendor: i.vendor || '', cat: i.cat || '', fname: i.name, ...(extra || {}) });
  const same = cat.find(i => focNorm(i.name) === name); if (same) return pick(same);
  // ของแท้ชุด DVP: คิ้วบันได H / คิ้วกันสาด H / ถาดท้ายรถ H → ชิ้นในชุด DVP ของรุ่น (City e:HEV ใช้ชุด eHEV)
  if (/\sh$/.test(name) && /บันได|กันสาด|ถาดท้าย|กันรอย/.test(name)) {
    const hev = /e:hev/i.test(`${model} ${grade}`), dv = cat.filter(i => i.cat === 'DVP Package' && (MODEL_CODES[model] || []).includes(i.model));
    const pk = dv.find(i => /ehev|e:hev/i.test(i.name) === hev) || dv[0];
    const w = ['บันได', 'กันสาด', 'ถาดท้าย', 'กันรอย'].find(k => name.includes(k));
    const pc = pk && String(pk.pieces || '').split('|').map(t => t.split('~')).find(([n]) => String(n || '').includes(w));
    if (pc) return { part: (pc[1] || '').trim(), vendor: pk.vendor || 'Honda แท้', cat: 'DVP Package', ptag: '(DVP)', note: pk.part || '', fname: `${pc[0].trim()} · ${pk.name.replace(/\s*[:(].*$/, '').trim()}` };
  }
  if (/สาย\s*(ลาก|ราก)|ลากจูง|สายพ่วง|safety|เซฟตี้/.test(name)) { const s = cat.find(i => /safety set/i.test(i.name)); if (s) return pick(s); }
  const key = FOC_KEYS.find(ks => ks.some(k => name.includes(k)));
  if (!key) return { cands: [] };
  const c = cat.filter(i => i.cat !== 'DVP Package' && !/แพ|package/i.test(i.cat || '') && key.some(k => focNorm(i.name).includes(k)));
  if (c.length === 1) return pick(c[0]);
  const byCost = cost ? c.filter(i => Number(i.cost) === cost) : [];
  if (byCost.length === 1) return pick(byCost[0]);
  // "2 จุด" / "4 จุด" และคำอื่นในชื่อช่วยแยก
  const words = name.split(' ').filter(w => w.length > 1), scored = (byCost.length ? byCost : c).map(i => [i, words.filter(w => focNorm(i.name).includes(w)).length]).sort((p, q) => q[1] - p[1]);
  if (scored.length && scored[0][1] > (scored[1] ? scored[1][1] : -1) && scored[0][1] > 1) return pick(scored[0][0]);
  return { cands: c.slice(0, 6) };
}
// ใส่รหัสให้รายการที่ไม่มีรหัส (ไม่แก้ชื่อ ทุน จำนวน) · คืนรายการใหม่
function focFill(items, model, grade) {
  return (items || []).map(x => {
    const g = focGuess(x, model, grade);
    if (!g || g.cands) return x;
    if (g.svc) { const { nofoc, ...y } = x; return { ...y, svc: true }; }
    const { nofoc, fname, ...h } = g, y = { ...x, ...h, auto: fname || true };
    delete y.nofoc; if (!x.note && !h.note) delete y.note; return y;
  });
}
