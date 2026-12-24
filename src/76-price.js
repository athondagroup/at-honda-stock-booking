// ------------------------------------------------------------------ car prices and the accounts tab (ตกลง 14/10)
// Prices come from Honda's price list PDF (หลังบ้าน → รุ่น เกรด สี → เลือกไฟล์ PDF, or paste its text as before).
// Only the Retail Price incl. VAT is stored, per model + grade + colour + model year; everyone can see it, sales included.
// A booking keeps the price it was booked at (list_price); older bookings use the price list for the car's model year.
// Next step (not built yet): the cost of each FOC item, so the tab can show discount + freebies per car.
// Only function declarations here: the first render runs before this part of the file.
function catPrices() { return (S.ref.get('catalog') || {}).prices || []; }
function catIssue() { return (S.ref.get('catalog') || {}).price_issue || null; }
// grades on old bookings are sometimes written differently from the price list ("S+" vs "S")
function gradeExact(g) { return String(g || '').replace(/\s+/g, '').toUpperCase(); }
function gradeLoose(g) { return String(g || '').replace(/\s+/g, '').replace(/\+$/, '').toUpperCase(); }
var PRICE_MEMO = null;
function priceGroups() {
  const list = catPrices(); if (PRICE_MEMO && PRICE_MEMO.src === list) return PRICE_MEMO.by;
  const by = new Map();
  // exact grade first ("e:HEV EL+" and "e:HEV EL" are two grades, 11/11); the loose key ("S+" = "S") only when the exact one is missing
  const put = (k, p) => { if (!by.has(k)) by.set(k, []); by.get(k).push(p); };
  list.forEach(p => { put('=' + p.model + '|' + gradeExact(p.grade), p); put(p.model + '|' + gradeLoose(p.grade), p); });
  PRICE_MEMO = { src: list, by }; return by;
}
// → {price, base, extra, exact, year, qd, old} or null when the price list has no such model and grade
// tier 'cur' = current price; 'old' = ราคาเดิม (before the campaign adjustment), for cars IDS marks "ราคาเดิม".
// Prices saved before 14/10 have no tier: they count as current.
function priceTier(p) { return p.tier === 'old' ? 'old' : 'cur'; }
// City e:HEV SV ภายในเทาแพลทินัม: CBX / MTX ราคาเท่ากับ CBL / MTG ในใบราคา (30/11)
// 24/12: Accord e:HEV RS ภายในขาว LUX / UBX / PMX = LUS / UBG / PMW (when the list has no own price)
const PRICE_COLOR_ALIAS = { CBX: 'CBL', MTX: 'MTG', LUX: 'LUS', UBX: 'UBG', PMX: 'PMW' };
function priceOf(model, grade, color, year, old) {
  if (!model || !grade) return null;
  const G = priceGroups(), all = G.get('=' + model + '|' + gradeExact(grade)) || G.get(model + '|' + gradeLoose(grade)); if (!all || !all.length) return null;
  const years = [...new Set(all.map(p => p.year || 0))].sort((a, b) => b - a);
  const y = year && years.includes(Number(year)) ? Number(year) : years[0];
  const inY = all.filter(p => (p.year || 0) === y), oldList = inY.filter(p => priceTier(p) === 'old'), curList = inY.filter(p => priceTier(p) === 'cur');
  const pick = (list, c) => { if (!list.length) return null; const base = Math.min(...list.map(p => p.price)), cc = String(c || '').toUpperCase(), hit = c && (list.find(p => p.color === cc) || list.find(p => p.color === PRICE_COLOR_ALIAS[cc])); return { price: hit ? hit.price : base, base, extra: hit ? hit.price - base : 0, exact: !!hit, qd: (hit || list[0]).qd || null }; };
  const cur = pick(curList.length ? curList : oldList, color), op = pick(oldList, color);
  const main = old && op ? op : cur;
  return { ...main, year: y || null, isOld: !!(old && op), old: op ? op.price : null, cur: cur ? cur.price : null };
}
// a car sells at the price before the adjustment ("ราคาเดิม") when its model code is an old-price code (ตกลง 11/11: ราคาตาม model code),
// or its IDS model name says "ราคาเดิม" / "ราคาเก่า". The code comes from the IDS stock file, else from Honda's sales report (MTOC).
// Which codes are old: set on the price-list page; not set = Honda's model code list (MODEL_CODE 01/10/2026):
//   CITY family (GN…): the code ending in "1" is the old one (GN162VL1 → GN162VL from 1/10/2026)
//   HR-V e:HEV MY26 (RV…T…): the code ending in "2" (from 4/5/2026) is the new one, RV586TEN / RV589TJN … are old
function codeTiers() { return (S.ref.get('catalog') || {}).code_tier || {}; }
function codeAutoTier(code) {
  if (/^GN/.test(code)) return /1$/.test(code) ? 'old' : 'cur';
  if (/^RV\d{3}T/.test(code)) return /2$/.test(code) ? 'cur' : 'old';
  return 'cur';
}
function codeTierOf(code) { if (!code) return null; const t = codeTiers()[code]; return t ? { tier: t, auto: false } : { tier: codeAutoTier(code), auto: true }; }
var CODES_MEMO = null;
function knownCodes() {
  const D = derive(); if (CODES_MEMO && CODES_MEMO.D === D) return CODES_MEMO.list;
  const set = new Set(Object.keys(codeTiers())); [...D.cars.values(), ...D.deliveredOut, ...D.removed].forEach(c => { if (c.mcode) set.add(c.mcode); });
  const list = [...set].sort((a, b) => b.length - a.length); CODES_MEMO = { D, list }; return list;
}
function carCode(car) {
  if (!car) return null; if (car.mcode) return car.mcode;
  const rp = ((S.ref.get('honda_rpt') || {}).v || {})[String(car.vin || '').toUpperCase()], mt = rp && rp.mtoc ? String(rp.mtoc).toUpperCase() : '';
  if (!mt) return null;
  return knownCodes().find(c => mt.startsWith(c)) || (mt.length > 6 ? mt.slice(0, -6) : null);   // MTOC = code + 3 letters + colour
}
function carOldPrice(car) {
  if (!car) return false;
  if (/ราคาเดิม|ราคาเก่า/.test(String(car.note || ''))) return true;
  const t = codeTierOf(carCode(car)); return !!(t && t.tier === 'old');
}
function priceText(p) { return p ? `${money(p.price)} บาท${p.isOld ? ' (ราคาเดิม)' : ''}${p.extra ? ` (สีนี้ +${money(p.extra)})` : ''}${p.exact ? '' : ' · ไม่มีราคาสีนี้ ใช้ราคาเริ่มต้นของเกรด'}${!p.isOld && p.old && p.old !== p.price ? ` · รถที่ IDS ระบุ "ราคาเดิม" ${money(p.old)} บาท` : ''}` : ''; }
// the price of one booking: what it was booked at, else the price list for the allocated car's model year (else the newest year)
function bookPrice(a, D, vin0) {
  const r = a.rec || {};
  const v = atVin(a) || vin0 || null, car = v && D && (typeof carAny === 'function' ? carAny(v, D) : D.cars.get(v));
  // the allocated car is a "ราคาเดิม" car: its old price, whatever was snapshotted at booking time
  if (carOldPrice(car) || r.price_old) { const p = priceOf(a.model, a.grade, a.color, (car && car.year) || r.list_price_year || null, true); if (p && p.isOld) return { price: p.price, src: `ราคาเดิม (รถคันนี้${carCode(car) ? ' · Model code ' + carCode(car) : ''})`, exact: p.exact }; }
  // 16/12: a price snapshot that is not this colour's price (the quotation was made for another colour, e.g. PMW 739,000 for an MTG car):
  // the price of the colour booked
  if (r.list_price) { const q = priceOf(a.model, a.grade, a.color, r.list_price_year || (car && car.year) || null);
    const lp = Number(r.list_price), G = priceGroups(), all = (G.get('=' + a.model + '|' + gradeExact(a.grade)) || G.get(a.model + '|' + gradeLoose(a.grade)) || []).filter(p => (p.year || 0) === (q ? q.year || 0 : -1)), cc = String(a.color || '').toUpperCase();
    // only when the snapshot is another colour's price and never this colour's (a price list raised after booking keeps the booking's price)
    const otherColour = all.some(p => p.color !== cc && p.price === lp) && !all.some(p => p.color === cc && p.price === lp);
    if (q && q.exact && q.price && lp !== q.price && lp !== q.old && otherColour) return { price: q.price, src: `ใบราคา สี ${a.color} (ราคาตอนจอง ${money(r.list_price)} ไม่ใช่ราคาของสีนี้)`, exact: true, snapWrong: Number(r.list_price) };
    return { price: Number(r.list_price), src: 'ราคาตอนจอง' }; }
  const p = priceOf(a.model, a.grade, a.color, (car && car.year) || null);
  return p ? { price: p.price, src: car && car.year ? `ใบราคา MY'${String(p.year).slice(-2)}` : 'ใบราคาปัจจุบัน', exact: p.exact } : null;
}
// a car's own list price (no booking): its model code decides ราคาเดิม / current (11/11)
function carListPrice(vin, model, grade, color, D) {
  const car = (vin && (D.cars.get(vin) || (typeof carAny === 'function' ? carAny(vin, D) : null))) || { vin }, old = carOldPrice(car);
  const p = priceOf(model, grade, color, car.year || null, old); if (!p) return null;
  return { ...p, src: p.isOld ? `ราคาเดิม (Model code ${carCode(car) || '–'})` : 'ใบราคาปัจจุบัน' };
}
// the car sells at ราคาเดิม and the price list has one for it: the label under its model / grade
function carIsOldPrice(c) { if (!c || !carOldPrice(c)) return false; const p = priceOf(c.model, c.grade, c.color, c.year || null, true); return !!(p && p.isOld); }
function oldTag() { return '<div class="text-xs font-semibold" style="color:var(--warn)">ราคาเดิม</div>'; }
function bookYear(model) { return (typeof MODEL_YEAR === 'object' && MODEL_YEAR[model]) || catYearOf(model) || null; }
// the booking form: the price of the picked car and, once a discount is typed, the price after it
function bookFormPrice(d) {
  if (!d.model || !d.grade || !catPrices().length) return '<div id="bk-price" hidden></div>';
  const p = bookPriceOf(d), box = body => `<div id="bk-price" class="sm:col-span-2 lg:col-span-3 text-sm p-2 px-3 rounded-lg" style="background:var(--surface-2)" aria-live="polite">${body}</div>`;
  if (!p) return box('<span class="text-muted">ยังไม่มีราคารุ่น/เกรดนี้ในใบราคา</span>');
  if (!d.color) return box(`ราคารถ${p.year ? ` MY'${String(p.year).slice(-2)}` : ''} เริ่มต้น <b class="num">${money(p.base)}</b> บาท · เลือกสีแล้วจะเห็นราคาตามสี`);
  const disc = d.discount === '' || d.discount === null || d.discount === undefined ? null : Number(d.discount);
  return box(`ราคารถ${p.year ? ` MY'${String(p.year).slice(-2)}` : ''} <b class="num">${priceText(p)}</b>${disc !== null && !isNaN(disc) && p.price ? ` · หลังส่วนลด <b class="num">${money(p.price - disc)}</b> บาท (ลด ${pct1(disc / p.price * 100)})${disc / p.price * 100 > acctOddPct() ? ' <b style="color:var(--bad)">ส่วนลดสูงผิดปกติ ตรวจตัวเลข</b>' : ''}` : ''}`);
}
// typing the discount updates the price box only (the form is not redrawn while typing)
document.addEventListener('input', ev => {
  const t = ev.target; if (!t || t.id !== 'b-discount' || !S.draft || !S.draft.booking) return;
  const el = document.getElementById('bk-price'); if (el) el.outerHTML = bookFormPrice({ ...S.draft.booking, discount: t.value });
});
// kept on a new booking so a later price list does not change what it was booked at
function bookPriceSnap(d) { const p = bookPriceOf(d); return p && p.exact ? { list_price: p.price, list_price_year: p.year, list_price_qd: p.qd, ...(p.isOld ? { list_price_tier: 'old' } : {}) } : {}; }
function bookPriceLine(a, D) {
  const p = bookPrice(a, D); if (!p) return null;
  const d = bookDiscount(a);
  return `${money(p.price)} บาท (${p.src})${d !== null && p.price ? ` · หลังส่วนลด ${money(p.price - d)} (ลด ${pct1(d / p.price * 100)})` : ''}`;
}
function bookDiscount(a) { const c = (a.rec && a.rec.comm) || {}; const v = c.discount ?? (a.rec && a.rec.discount); return v === null || v === undefined || v === '' ? null : Number(v); }

// ---- reading the PDF in the browser (pdf.js, loaded from jsdelivr only when a file is picked)
// The legacy build also runs on older iPhones. The worker is imported onto the page itself, so pdf.js needs no
// separate worker file from another site (that also works inside claude.ai).
var PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
var pdfLoading = null;
function loadPdfJs() {
  if (pdfLoading) return pdfLoading;
  pdfLoading = (async () => {
    const lib = await import(PDFJS_URL + 'pdf.min.mjs');
    if (!globalThis.pdfjsWorker) globalThis.pdfjsWorker = await import(PDFJS_URL + 'pdf.worker.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = PDFJS_URL + 'pdf.worker.min.mjs';
    return lib;
  })().catch(e => { pdfLoading = null; throw e; });
  return pdfLoading;
}
// the text of every page, one line per row of the table (items on the same height joined left to right)
async function pdfText(file) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), tc = await page.getTextContent(), rows = [];
    tc.items.forEach(it => { if (!it.str || !it.str.trim()) return; const y = it.transform[5], x = it.transform[4]; let r = rows.find(r => Math.abs(r.y - y) < 3); if (!r) rows.push(r = { y, items: [] }); r.items.push({ x, s: it.str }); });
    rows.sort((a, b) => b.y - a.y).forEach(r => out.push(r.items.sort((a, b) => a.x - b.x).map(i => i.s).join(' ')));
  }
  return out.join('\n');
}
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t || !t.dataset || t.dataset.catPdf === undefined) return;
  const f = t.files && t.files[0]; t.value = ''; if (!f) return;
  S.adCat = { ...(S.adCat || {}), busy: `กำลังอ่าน ${f.name}`, file: f.name, parsed: null }; render();
  try {
    const text = await pdfText(f), P = catParseFull(text);
    S.adCat = { ...(S.adCat || {}), busy: null, text: '', parsed: P.rows, prices: P.prices, issue: P.issue };
  } catch (e) { S.adCat = { ...(S.adCat || {}), busy: null, parsed: [], prices: [], pdfErr: 'เปิดไฟล์ PDF ไม่ได้ ลองใหม่ หรือเปิด PDF แล้ว Ctrl+A, Ctrl+C วางในช่องข้อความแทน' }; }
  render();
});
// a new price list replaces the prices of the same model + grade + colour + year; other years stay
function priceMerge(cur, add) {
  const k = p => [p.model, p.grade, p.year || '', p.color, priceTier(p)].join('|'), m = new Map((cur || []).map(p => [k(p), p]));
  let changed = 0; add.forEach(p => { const o = m.get(k(p)); if (!o || o.price !== p.price) changed++; m.set(k(p), p); });
  // a new list that has no "ราคาเดิม" for a colour drops an old one kept from before
  const curKeys = new Set(add.filter(p => priceTier(p) === 'cur').map(p => [p.model, p.grade, p.year || '', p.color].join('|')));
  const hasOld = new Set(add.filter(p => priceTier(p) === 'old').map(p => [p.model, p.grade, p.year || '', p.color].join('|')));
  [...m.entries()].forEach(([kk, p]) => { const base = [p.model, p.grade, p.year || '', p.color].join('|'); if (priceTier(p) === 'old' && curKeys.has(base) && !hasOld.has(base)) m.delete(kk); });
  return { list: [...m.values()], changed };
}

// ---- the accounts tab: list price, the discount the sales gave, FOC, per booking / sales / model
function acctRows(D, E) {
  // by TAX INVOICE (27/10): the cars invoiced in the period (DL file, not company cars, a re-issued invoice once = the newest), branch = the
  // branch that issued the invoice; joined by frame number with the booking for the sales' discount and FOC and the campaign money
  const advs = new Map(); for (const [vin] of S.vehicles) { const a = advRec(vin); if (a) advs.set(vin, a); }
  const pay = (S.ref.get('honda_pay') || {}), picks = pay.picks || {}, pv = pay.v || {};
  // basis (10/11): by tax invoice (the invoice date) or by delivery (the delivery date) · discount / FOC: the admin's (sale terms / PO) when keyed, else what the sales typed at booking (grey)
  const dv = saleBasis() === 'dv', dOf = i => dv ? i.ddate : i.idate;
  return D.X.inv.filter(i => !i.company && dOf(i) && dOf(i) >= E.from && dOf(i) <= E.to && inBr(i) && !(i.vin && advs.has(i.vin)) && !(i.vin && D.invByVin.get(i.vin) !== i)).map(i => {
    const a = i.vin ? carBookingOf(i.vin, D) : null, deal = a && a.rec && a.rec.deal, vin = String(i.vin || '').toUpperCase();
    const p = a ? bookPrice(a, D, i.vin) : carListPrice(i.vin, i.model, i.grade, i.color, D);
    const dOk = !!(deal && deal.at), fo = a ? saleFoc(a) : { v: null, src: '' }, focOff = fo.src === 'ตามใบสั่งแต่งรถ';
    const disc = a ? (dOk ? num(deal.disc) + num(deal.down_disc) : bookDiscount(a)) : null, foc = fo.v;
    const real = deal && deal.at && deal.campaign_id && !['pending', 'none'].includes(deal.campaign_id), pk = picks[vin];
    // campaign money: what Honda's money file paid, else the admin's campaign in the sale terms, else the campaign picked in the report
    const reward = pv[vin] && Number(pv[vin].amt) ? Number(pv[vin].amt) : real ? Number(deal.margin_honda) || 0 : pk && pk.cid ? Number(pk.sup) || 0 : null;
    const pct = p && disc !== null && p.price ? disc / p.price * 100 : null;
    // a discount above 30% of the price is almost always a typing slip (an extra 0): shown, but left out of the averages
    return { a, i, vin, br: i.br, cust: (a && a.cust) || i.cust || '', sales: (a && a.sales) || i.sales || '', model: (a && a.model) || i.model || '', grade: (a && a.grade) || i.grade || '', color: (a && a.color) || i.color || '', date: dOf(i), discOff: dOk, focOff,
      price: p ? p.price : null, src: p ? p.src : null, disc, foc, reward, net: p && disc !== null ? p.price - disc : null, pct, odd: pct !== null && pct > acctOddPct() };
  });
}
function acctOddPct() { return 30; }
function pct1(x) { return x === null || x === undefined || isNaN(x) ? '–' : (Math.round(x * 100) / 100).toFixed(2) + '%'; }
function acctGroup(rows, key) {
  const g = {};
  rows.forEach(r => { const k = key(r) || 'ไม่ระบุ', x = (g[k] ||= { k, n: 0, np: 0, price: 0, disc: 0, foc: 0, max: 0, rew: 0 }); x.n++; x.rew += r.reward || 0; if (r.price !== null && r.disc !== null && !r.odd) { x.np++; x.price += r.price; x.disc += r.disc; x.max = Math.max(x.max, r.disc); } x.foc += r.foc || 0; });
  return Object.values(g).map(x => ({ ...x, avg: x.np ? x.disc / x.np : null, pct: x.price ? x.disc / x.price * 100 : null, focAvg: x.n ? x.foc / x.n : 0 })).sort((a, b) => b.n - a.n);
}
function dashAcct(D) {
  const E = execData(D), rows = acctRows(D, E), ok = rows.filter(r => r.price !== null && r.disc !== null && !r.odd), odd = rows.filter(r => r.odd);
  const sumP = ok.reduce((n, r) => n + r.price, 0), sumD = ok.reduce((n, r) => n + r.disc, 0), sumF = rows.reduce((n, r) => n + (r.foc || 0), 0), sumR = rows.reduce((n, r) => n + (r.reward || 0), 0), nR = rows.filter(r => r.reward !== null).length, noBk = rows.filter(r => !r.a).length;
  const avgPct = sumP ? sumD / sumP * 100 : null, noPrice = rows.filter(r => r.price === null).length, iss = catIssue();
  const hi = r => r.pct !== null && avgPct && r.pct > avgPct * 1.5;
  const gTable = (list, label) => `<div class="scroll-x max-h-96 overflow-auto"><table class="tbl text-sm"><thead><tr><th>${label}</th><th class="text-right">ใบกำกับ</th><th class="text-right">ราคารถรวม</th><th class="text-right">เงินรางวัลแคมเปญ</th><th class="text-right">ส่วนลดเฉลี่ย/คัน</th><th class="text-right">% ส่วนลด</th><th class="text-right">ลดสูงสุด</th><th class="text-right">FOC เฉลี่ย/คัน</th></tr></thead><tbody>
    ${list.map(x => `<tr><td class="nowrap">${label === 'เซลล์' ? salesName(x.k) : esc(x.k)}</td><td class="num text-right">${fmtN(x.n)}</td><td class="num text-right">${x.np ? money(x.price) : '–'}</td><td class="num text-right">${x.rew ? money(x.rew) : '–'}</td><td class="num text-right font-semibold">${x.avg === null ? '–' : money(Math.round(x.avg))}</td><td class="num text-right" ${x.pct !== null && avgPct && x.pct > avgPct * 1.5 ? 'style="color:var(--bad)"' : ''}>${pct1(x.pct)}</td><td class="num text-right">${x.np ? money(x.max) : '–'}</td><td class="num text-right">${money(Math.round(x.focAvg))}</td></tr>`).join('') || '<tr><td colspan="8" class="text-muted">ไม่มีข้อมูลในช่วงนี้</td></tr>'}</tbody></table></div>`;
  const list = acxApply(rows), fIn = k => acxHead(k, rows);
  const grey = (v, off) => off ? v : `<span class="text-muted" style="opacity:.6" title="ยังไม่ official: ตัวเลขที่เซลล์ลงตอนจอง (แอดมินยังไม่คีย์)">${v}</span>`;
  const basisSeg = `<div class="seg mb-3" role="group" aria-label="ดูจาก">${[['inv', 'ใบกำกับภาษี'], ['dv', 'ส่งมอบ']].map(([k, t]) => `<button data-act="sale-basis" data-k="${k}" aria-pressed="${saleBasis() === k}">${t}</button>`).join('')}</div>`;
  const oddBox = odd.length ? `<p class="mb-4 p-3 rounded-lg text-sm" style="background:var(--surface-2)"><b style="color:var(--bad)">ส่วนลดเกิน ${acctOddPct()}% ของราคารถ ${fmtN(odd.length)} ใบ</b> น่าจะพิมพ์ตัวเลขผิด (เช่น เกิน 0 ไป 1 ตัว) ระบบไม่นับใบเหล่านี้ในยอดรวมและค่าเฉลี่ย แก้ส่วนลดได้ที่ใบจอง (ปุ่ม "แก้ไขใบจอง") · ${odd.slice(0, 6).map(r => `${esc(r.cust && !isSales() ? r.cust : r.sales || '')} ลด ${money(r.disc)}`).join(' · ')}${odd.length > 6 ? ' …' : ''}</p>` : '';
  return `${pageHead('บัญชี', `${saleBasis() === 'dv' ? 'รถที่ส่งมอบในช่วงนี้' : 'รถที่ออกใบกำกับภาษีในช่วงนี้'} (${fmtD(E.from)} – ${fmtD(E.to)}) · ราคาเต็มตามใบราคา Honda (รวม VAT) เทียบเงินรางวัลแคมเปญ ส่วนลด และ FOC ของใบจองคันนั้น · ไม่รวมรถบริษัท ใบกำกับที่ออกซ้ำนับครั้งเดียว`)}
  ${dashTabs()}${periodBar(E)}${basisSeg}
  ${catPrices().length ? '' : `<p class="mb-4 p-3 rounded-lg text-sm" style="background:var(--surface-2);color:var(--warn)">ยังไม่มีราคารถ ไปที่ หลังบ้าน → รุ่น เกรด สี แล้วเลือกไฟล์ PDF ใบราคา Honda</p>`}
  ${tiles([
    tile(saleBasis() === 'dv' ? 'ส่งมอบในช่วงนี้' : 'ใบกำกับในช่วงนี้', fmtN(rows.length), { tone: odd.length ? 'warn' : '', sub2: [noPrice ? `ไม่มีราคา ${fmtN(noPrice)} คัน` : 'มีราคาครบ', noBk ? `ไม่พบใบจอง ${fmtN(noBk)} คัน` : '', odd.length ? `ส่วนลดน่าจะกรอกผิด ${fmtN(odd.length)} คัน` : ''].filter(Boolean).join(' · ') }),
    tile('ราคารถยนต์ (ราคาเต็ม)', rows.some(r => r.price !== null) ? money(rows.reduce((n, r) => n + (r.price || 0), 0)) : '–', { sub2: `${fmtN(rows.length - noPrice)} คันที่มีราคา` }),
    tile('เงินรางวัลแคมเปญ', nR ? money(sumR) : '–', { sub2: nR ? `${fmtN(nR)} คัน · ยังไม่มีเงิน ${fmtN(rows.length - nR)} คัน` : 'ยังไม่มีข้อมูลเงินรางวัล' }),
    tile('ส่วนลดรวม', ok.length ? money(sumD) : '–', { sub2: ok.length ? `เฉลี่ย ${money(Math.round(sumD / ok.length))} บาท/คัน · ${pct1(avgPct)} ของราคา` : 'ยังไม่มีส่วนลดในใบจอง' }),
    tile('FOC รวม', money(sumF), { sub2: rows.length ? `เฉลี่ย ${money(Math.round(sumF / rows.length))} บาท/คัน` : '' })
  ], 'lg:grid-cols-5')}
  ${oddBox}
  ${dCard('เปรียบเทียบสาขา', gTable(acctGroup(rows, r => r.br), 'สาขา'), 'สาขาที่ออกรถ · ตัวแดง = % ส่วนลดสูงกว่าค่าเฉลี่ยเกิน 1.5 เท่า')}
  <div class="grid lg:grid-cols-2 gap-5 my-5">
    ${dCard('แยกเซลล์', gTable(acctGroup(rows, r => r.sales), 'เซลล์'), `ตัวแดง = % ส่วนลดสูงกว่าค่าเฉลี่ยเกิน 1.5 เท่า · ไม่นับใบที่ส่วนลดเกิน ${acctOddPct()}%`)}
    ${dCard('แยกรุ่น เกรด', gTable(acctGroup(rows, r => `${r.model || ''} ${gradeShort(r.model, r.grade) || r.grade || ''}`.trim()), 'รุ่น เกรด'))}
  </div>
  ${dCard(`รายคัน <span class="text-muted text-sm font-normal">กด ▾ ที่หัวคอลัมน์เพื่อเรียงหรือกรองแบบ Excel · ค่าเริ่มต้นเรียง % ส่วนลดมากไปน้อย · กดแถวเพื่อเปิดใบจอง กดเลขตัวถังเพื่อดูรถ</span>`, `<div class="scroll-x max-h-96 overflow-auto"><table class="tbl text-sm"><thead><tr><th>${saleBasis() === 'dv' ? 'ส่งมอบ' : 'ออกใบกำกับ'}${fIn('date')}</th><th>สาขา${fIn('br')}</th><th>เลขตัวถัง${fIn('vin')}</th><th>เซลล์${fIn('sales')}</th>${isSales() ? '' : `<th>ลูกค้า${fIn('cust')}</th>`}<th>รุ่น เกรด สี${fIn('spec')}</th><th class="text-right">ราคาเต็ม${fIn('price')}</th><th class="text-right">เงินรางวัลแคมเปญ${fIn('reward')}</th><th class="text-right">ส่วนลด${fIn('disc')}</th><th class="text-right">%${fIn('pct')}</th><th class="text-right">ราคาหลังลด${fIn('net')}</th><th class="text-right">FOC${fIn('foc')}</th></tr></thead><tbody>
    ${list.slice(0, 1500).map(r => `<tr ${r.a ? `class="cursor-pointer" data-act="at-open" data-id="${esc(r.a.id)}"` : ''}><td class="num nowrap">${fmtD(r.date)}</td><td>${esc(r.br || '')}</td><td class="nowrap">${r.vin ? vinLink({ vin: r.vin }) : ''}</td><td class="nowrap">${salesName(r.sales || '')}${r.a ? '' : ' <span class="text-xs text-muted">ไม่พบใบจอง</span>'}</td>${isSales() ? '' : `<td class="truncate" style="max-width:160px">${esc(r.cust || '')}</td>`}<td class="nowrap">${esc(r.model || '')} ${esc(gradeShort(r.model, r.grade) || r.grade || '')} ${esc(r.color || '')}${/^ราคาเดิม/.test(r.src || '') ? oldTag() : ''}</td>
      <td class="num text-right" title="${esc(r.src || '')}">${r.price === null ? '<span class="text-muted">ไม่มีราคา</span>' : money(r.price)}</td><td class="num text-right">${r.reward === null ? '–' : money(r.reward)}</td><td class="num text-right nowrap">${r.disc === null ? '–' : grey(money(r.disc), r.discOff)}${r.odd ? ' ' + chip('ตรวจ', 'bad') : ''}</td><td class="num text-right font-semibold" ${hi(r) ? 'style="color:var(--bad)"' : ''}>${pct1(r.pct)}</td><td class="num text-right">${r.net === null ? '–' : money(r.net)}</td><td class="num text-right">${r.foc === null ? '–' : grey(money(r.foc), r.focOff)}</td></tr>`).join('') || `<tr><td colspan="12" class="text-muted">${acxOn() ? 'ไม่มีรายการตามตัวกรอง' : 'ไม่มีรายการในช่วงนี้'}</td></tr>`}</tbody></table></div>`,
    `ราคาเต็ม: ใบจองใหม่เก็บราคาตอนจองไว้ (คันที่ไม่พบใบจองใช้ใบราคาปัจจุบัน) · เงินรางวัลแคมเปญ: ตามไฟล์เงิน Honda ถ้ามี ไม่งั้นตามแคมเปญที่เลือกไว้ · ราคารถ · ใบจองเดิมใช้ใบราคาตามปีรุ่นของรถที่จัดสรร (ยังไม่จัดสรรใช้ปีล่าสุด)${iss && iss.no ? ` · ใบราคาที่ใช้ Issued No. ${esc(iss.no)}${iss.date ? ' (' + esc(iss.date) + ')' : ''}` : ''} · ส่วนลด: ยอดส่วนลดรวมที่แอดมินคีย์ในเงื่อนไขการขาย · FOC: ตามใบสั่งแต่งรถ · ตัวเลขสีเทาจาง = ยังไม่ official (ที่เซลล์ลงตอนจอง) · ขั้นต่อไป: ใส่ต้นทุนของแถม (FOC) แต่ละรายการ`)}`;
}

// ---- editing one model + grade by hand (ตกลง 14/10): name, colours, current price and ราคาเดิม per colour
// ---- หน้าใบเสนอราคาสร้างรุ่นจากรายการนี้ (30/11): รุ่นที่ไม่มีในใบเสนอราคาเดิม ใช้ชื่อรุ่น ชื่อสีภาษาไทย สีที่โชว์ และกลุ่มค่าจด/ประกัน/แคมเปญ ที่กรอกที่นี่
// catalog.quote = { models: { MODEL: { label, fee, camp } }, colors: { CODE: { th, hex } } }
const QB_BUILTIN = ['CITY', 'CITY e:HEV', 'CITY HATCHBACK', 'CITY HATCHBACK e:HEV', 'CIVIC e:HEV', 'HR-V e:HEV', 'CR-V e:HEV', 'ACCORD e:HEV', 'e:N2', 'STEP WGN e:HEV'];
const QB_GROUPS = [['city', 'City'], ['cityHb', 'City Hatchback'], ['civic', 'Civic e:HEV'], ['civicEL', 'Civic e:HEV EL'], ['hrv', 'HR-V e:HEV'], ['crv', 'CR-V e:HEV'], ['accord', 'Accord e:HEV'], ['en2', 'e:N2'], ['step', 'STEP WGN'], ['avancier', 'Avancier']];
const QC_TH = { LUX: 'สีเงินลูน่า', UBX: 'สีเทาเออร์เบิน', PMX: 'สีขาวแพลทินัม', TTW: 'สีขาวทาฟเฟต้า', PMW: 'สีขาวแพลทินัม', MTG: 'สีเทาเมทิเออรอยด์', MTX: 'สีเทาเมทิเออรอยด์', CBL: 'สีดำคริสตัล', CBX: 'สีดำคริสตัล', BSB: 'สีน้ำเงินบริลเลียนท์สปอร์ตตี้', BZR: 'สีแดงเบลซิง', UBG: 'สีเทาเออร์เบิน', UBB: 'สีเทาเออร์เบิน หลังคาดำ', CYB: 'สีน้ำเงินแคนยอนริเวอร์', LUS: 'สีเงินลูน่า', IRB: 'สีแดง Ignite', PSW: 'สีขาว Sunlight', SKC: 'สี Sand Khaki', DMD: 'สีขาวไดมอนด์', TWB: 'สีน้ำเงิน Twilight', PMB: 'สีขาวแพลทินัม หลังคาดำ', RSG: 'สีเทา' };
const QC_HEX = { LUX: '#c0c4c8', UBX: '#787c83', PMX: '#ffffff', TTW: '#f5f5f5', PMW: '#ffffff', PMB: '#ffffff', MTG: '#656868', MTX: '#656868', CBL: '#000000', CBX: '#000000', BSB: '#1f3a60', BZR: '#9e0e1b', UBG: '#787c83', UBB: '#787c83', CYB: '#2c3e57', LUS: '#c0c4c8', DMD: '#f2f2f0' };
function catQuote() { return (S.ref.get('catalog') || {}).quote || {}; }
function catQuoteBox(m, cs) {
  if (QB_BUILTIN.includes(String(m.model || '').trim())) return '<p class="text-xs text-muted mt-3">หน้าใบเสนอราคา: รุ่นนี้ใช้ชื่อเกรด สี และแคมเปญที่ตั้งไว้ในใบเสนอราคาแล้ว ราคาจากตารางนี้</p>';
  const sel = (k, v, none) => `<select data-modal="${k}"><option value="">${none}</option>${QB_GROUPS.map(([id, t]) => `<option value="${id}" ${v === id ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return `<fieldset class="p-3 rounded-lg border border-line mt-3"><legend class="font-head font-semibold px-1">ในหน้าใบเสนอราคา</legend>
    <div class="grid sm:grid-cols-3 gap-3">
      <div class="field"><label for="ce-ql">ชื่อรุ่นที่โชว์</label><input id="ce-ql" data-modal="ql" value="${esc(m.ql || '')}" placeholder="${esc(m.model || '')}"></div>
      <div class="field"><label>ค่าจดทะเบียน / ประกันภัย ใช้อัตราของ</label>${sel('qfee', m.qfee, 'ไม่มี (ใส่เองในใบเสนอราคา)')}</div>
      <div class="field"><label>ทางเลือกแคมเปญ Honda</label>${sel('qcamp', m.qcamp, 'ไม่มีแคมเปญ (ดอกเบี้ยปกติ)')}</div></div>
    <table class="tbl text-sm mt-2"><thead><tr><th>รหัสสี</th><th>ชื่อสีภาษาไทย</th><th>สีที่โชว์</th></tr></thead><tbody>
      ${cs.map(c => { const x = (m.qc || {})[c] || {}; return `<tr><td class="code">${esc(c)}</td><td><input class="w-64" data-modal="qc.${c}.th" value="${esc(x.th || QC_TH[c] || '')}" placeholder="เช่น สีดำคริสตัล"></td><td><input type="color" data-modal="qc.${c}.hex" value="${esc(x.hex || QC_HEX[c] || '#9ca3af')}" aria-label="สีที่โชว์ ${esc(c)}"></td></tr>`; }).join('')}</tbody></table>
    <p class="text-xs text-muted mt-1">บันทึกแล้วรุ่นนี้ขึ้นในหน้าใบเสนอราคาเอง · เกรดและราคาตามตารางด้านบน</p></fieldset>`;
}
function catEditOpen(mo, g) {
  const row = catRows().find(r => r.model === mo && r.grade === g), cs = (CATALOG[mo] || {})[g] || (row ? row.colors : []) || [];
  const all = catPrices().filter(p => p.model === mo && p.grade === g), y = Math.max(0, ...all.map(p => p.year || 0)) || (row && row.year) || bookYear(mo) || Number(todayISO().slice(0, 4));
  const pr = {}; [...new Set([...cs, ...all.filter(p => (p.year || 0) === y).map(p => p.color)])].forEach(c => { pr[c] = { cur: '', old: '' }; });
  all.filter(p => (p.year || 0) === y).forEach(p => { (pr[p.color] ||= { cur: '', old: '' })[priceTier(p)] = String(p.price); });
  const qm = catQuote(), qmo = (qm.models || {})[mo] || {}, qc = {};
  Object.keys(pr).forEach(c => { const x = (qm.colors || {})[c] || {}; qc[c] = { th: x.th || QC_TH[c] || '', hex: x.hex || QC_HEX[c] || '#9ca3af' }; });
  S.modal = { kind: 'catedit', omo: mo, og: g, model: mo, grade: g, year: String(y), colors: Object.keys(pr).sort().join(', '), pr, ql: qmo.label || '', qfee: qmo.fee || '', qcamp: qmo.camp || '', qc };
  render();
}
function catEditColors(m) { return [...new Set(String(m.colors || '').split(/[,\s]+/).map(c => c.trim().toUpperCase()).filter(Boolean))]; }
function catEditModal(m) {
  const cs = catEditColors(m), bad = cs.filter(c => !/^[A-Z][A-Z0-9]{2}$/.test(c));
  const inp = (c, t) => `<input class="w-32 text-right" inputmode="numeric" data-modal="pr.${c}.${t}" value="${esc(((m.pr || {})[c] || {})[t] || '')}" placeholder="${t === 'cur' ? 'เช่น 649000' : 'ถ้ามี'}" aria-label="${t === 'cur' ? 'ราคาปัจจุบัน' : 'ราคาเดิม'} ${esc(c)}">`;
  return `<div class="flex items-start justify-between gap-3 mb-3"><h2 class="font-head text-xl font-semibold">แก้รุ่น เกรด สี และราคา</h2><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
    <div class="grid sm:grid-cols-4 gap-3 mb-3">
      <div class="field sm:col-span-2"><label for="ce-m">รุ่น</label><input id="ce-m" data-modal="model" value="${esc(m.model)}" list="ce-ms"><datalist id="ce-ms">${Object.keys(CATALOG).map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="ce-g">เกรด</label><input id="ce-g" data-modal="grade" value="${esc(m.grade)}"></div>
      <div class="field"><label for="ce-y">ปีรุ่น (ค.ศ.)</label><input id="ce-y" data-modal="year" inputmode="numeric" value="${esc(m.year)}"></div>
      <div class="field sm:col-span-4"><label for="ce-c">รหัสสี (คั่นด้วยจุลภาค) แล้วกดนอกช่องเพื่ออัปเดตตารางราคา</label><input id="ce-c" data-modal="colors" data-ce-colors="1" value="${esc(m.colors)}"></div></div>
    ${bad.length ? `<p class="text-sm mb-2" style="color:var(--bad)">รหัสสีต้องเป็น 3 ตัว (อังกฤษ/ตัวเลข ขึ้นต้นด้วยอังกฤษ): ${bad.map(esc).join(', ')}</p>` : ''}
    <div class="scroll-x"><table class="tbl text-sm"><thead><tr><th>สี</th><th class="text-right">ราคาปัจจุบัน (บาท รวม VAT)</th><th class="text-right">ราคาเดิม / ก่อนปรับแคมเปญ</th></tr></thead><tbody>
      ${cs.map(c => `<tr><td class="code">${esc(c)}</td><td class="text-right">${inp(c, 'cur')}</td><td class="text-right">${inp(c, 'old')}</td></tr>`).join('') || '<tr><td colspan="3" class="text-muted">ใส่รหัสสีก่อน</td></tr>'}</tbody></table></div>
    ${catQuoteBox(m, cs)}
    <p class="text-xs text-muted mt-2">ราคาเดิมใช้กับรถที่ IDS ระบุ "ราคาเดิม" ในชื่อรุ่น (เช่น CITY ที่ปรับราคาตามแคมเปญ) เว้นว่างได้ · เปลี่ยนชื่อรุ่น/เกรดที่นี่ ไม่เปลี่ยนใบจองเดิม</p>
    <div class="flex justify-end gap-2 mt-4"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="cat-edit-save">บันทึก</button></div>`;
}
async function catEditSave() {
  const m = S.modal; if (!m || m.kind !== 'catedit' || !adminWrite()) return;
  const model = String(m.model || '').trim(), grade = String(m.grade || '').trim(), year = parseInt(m.year, 10) || null, cs = catEditColors(m);
  if (!model || !grade) { toast('ใส่รุ่นและเกรด', 'bad'); return; }
  if (!cs.length || cs.some(c => !/^[A-Z][A-Z0-9]{2}$/.test(c))) { toast('รหัสสีใช้ 3 ตัว ขึ้นต้นด้วยอังกฤษ เช่น MTG / RS2', 'bad'); return; }
  const num2 = v => { const n = Number(String(v || '').replace(/[^\d.]/g, '')); return n > 0 ? Math.round(n) : null; };
  const add = [];
  for (const c of cs) {
    const x = (m.pr || {})[c] || {}, cur = num2(x.cur), old = num2(x.old);
    if ((x.cur && !cur) || (x.old && !old)) { toast(`ราคาของสี ${c} ต้องเป็นตัวเลข`, 'bad'); return; }
    if (cur && cur < 100000 || old && old < 100000) { toast(`ราคาของสี ${c} ดูน้อยเกินไป ใส่เป็นบาท เช่น 649000`, 'bad'); return; }
    if (cur) add.push({ model, grade, year, color: c, price: cur, qd: 'manual', tier: 'cur' });
    if (old) add.push({ model, grade, year, color: c, price: old, qd: 'manual', tier: 'old' });
  }
  const extra = cur => {
    // this year's prices of the edited model + grade are replaced; other years follow a rename
    const keep = (cur.prices || []).filter(p => !(p.model === m.omo && p.grade === m.og && (p.year || null) === year)).map(p => p.model === m.omo && p.grade === m.og ? { ...p, model, grade } : p);
    const qm = JSON.parse(JSON.stringify(cur.quote || {})); qm.models ||= {}; qm.colors ||= {};
    if (m.omo !== model) delete qm.models[m.omo];
    if (!QB_BUILTIN.includes(model)) qm.models[model] = { label: String(m.ql || '').trim(), fee: m.qfee || '', camp: m.qcamp || '' };
    cs.forEach(c => { const x = (m.qc || {})[c] || {}; if (String(x.th || '').trim() || x.hex) qm.colors[c] = { th: String(x.th || '').trim(), hex: x.hex || '' }; });
    return { prices: [...keep, ...add], quote: qm };
  };
  const ok = await catSave(rows => {
    const i = rows.findIndex(r => r.model === m.omo && r.grade === m.og); if (i >= 0) rows.splice(i, 1);
    const j = rows.findIndex(r => r.model === model && r.grade === grade); if (j >= 0) rows.splice(j, 1);
    rows.push({ model, grade, year, colors: cs.slice().sort(), manual: true });
  }, 'หลังบ้าน: แก้รุ่น/ราคา', `${m.omo} ${m.og}${m.omo !== model || m.og !== grade ? ` → ${model} ${grade}` : ''} · ${cs.join(' ')} · ราคา ${add.length} รายการ`, extra);
  if (ok) { S.modal = null; toast('บันทึกแล้ว'); render(); }
}
Object.assign(ACTIONS, {
  'cat-edit'(el) { const [mo, g] = el.dataset.k.split('|'); catEditOpen(mo, g); },
  'cat-edit-save'() { catEditSave(); }
});
// the colour list redraws the price table when the field is left
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.dataset || !t.dataset.ceColors || !S.modal || S.modal.kind !== 'catedit') return;
  const cs = catEditColors(S.modal); S.modal.pr = Object.fromEntries(cs.map(c => [c, (S.modal.pr || {})[c] || { cur: '', old: '' }])); render();
});

// the per-car table: Excel-like column menus (10/11): sort A→Z / Z→A, search, tick the values to show
const ACX_COL = {
  date: [r => fmtD(r.date), r => r.date || ''], br: [r => r.br || '', r => r.br || ''], vin: [r => r.vin || '', r => r.vin || ''],
  sales: [r => salesName(r.sales || '') || '', r => r.sales || ''], cust: [r => r.cust || '', r => r.cust || ''],
  spec: [r => `${r.model || ''} ${gradeShort(r.model, r.grade) || r.grade || ''} ${r.color || ''}`.trim(), r => `${r.model || ''} ${r.grade || ''} ${r.color || ''}`],
  price: [r => r.price === null ? '(ไม่มี)' : money(r.price), r => r.price ?? -1], reward: [r => r.reward === null ? '(ไม่มี)' : money(r.reward), r => r.reward ?? -1],
  disc: [r => r.disc === null ? '(ไม่มี)' : money(r.disc), r => r.disc ?? -1], pct: [r => pct1(r.pct), r => r.pct ?? -1],
  net: [r => r.net === null ? '(ไม่มี)' : money(r.net), r => r.net ?? -1], foc: [r => r.foc === null ? '(ไม่มี)' : money(r.foc), r => r.foc ?? -1]
};
function acxSt() { return S.filters.acx = S.filters.acx || { open: null, q: '', sort: null, sel: {} }; }
function acxOn() { const x = acxSt(); return Object.values(x.sel).some(v => v); }
function acxApply(rows) {
  const x = acxSt();
  let out = rows.filter(r => Object.entries(x.sel).every(([k, v]) => !v || !ACX_COL[k] || v.includes(String(ACX_COL[k][0](r)))));
  if (x.sort && ACX_COL[x.sort.k]) { const f = ACX_COL[x.sort.k][1], d = x.sort.dir === 'desc' ? -1 : 1; out = out.slice().sort((a, b) => { const p = f(a), q = f(b); return (typeof p === 'number' && typeof q === 'number' ? p - q : String(p).localeCompare(String(q), 'th')) * d; }); }
  else out = out.slice().sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
  return out;
}
function acxHead(k, rows) {
  const x = acxSt(), on = !!x.sel[k], so = x.sort && x.sort.k === k ? (x.sort.dir === 'desc' ? '↓' : '↑') : '';
  const btn = `<button id="acx-b-${k}" class="acx-btn ${on || so ? 'on' : ''}" data-act="acx-open" data-k="${k}" title="เรียง / กรอง">${so}${on ? '⧩' : '▾'}</button>`;
  if (x.open !== k) return btn;
  const vals = [...new Set(rows.map(r => String(ACX_COL[k][0](r))))].sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
  const q = searchKey(x.q || ''), shown = vals.filter(v => !q || searchKey(v).includes(q)).slice(0, 400), dr = x.draft || new Set(vals);
  return `${btn}<div class="acx-pop">
    <button class="acx-it" data-act="acx-sort" data-k="${k}" data-v="asc">↑ เรียงน้อย → มาก (A→Z)</button>
    <button class="acx-it" data-act="acx-sort" data-k="${k}" data-v="desc">↓ เรียงมาก → น้อย (Z→A)</button>
    ${on ? `<button class="acx-it" data-act="acx-clear" data-k="${k}">✕ ล้างตัวกรองคอลัมน์นี้</button>` : ''}
    <input id="acx-q" data-acxq="1" value="${esc(x.q || '')}" placeholder="ค้นหา" class="w-full my-1 p-1 text-xs rounded border border-line" style="background:var(--surface)" autocomplete="off">
    <label class="acx-row"><input type="checkbox" data-acxall="1" ${shown.every(v => dr.has(v)) ? 'checked' : ''}> <b>(เลือกทั้งหมด${q ? 'ที่ค้นเจอ' : ''})</b></label>
    <div class="acx-list">${shown.map(v => `<label class="acx-row"><input type="checkbox" data-acxv="${esc(v)}" ${dr.has(v) ? 'checked' : ''}> ${esc(v || '(ว่าง)')}</label>`).join('')}</div>
    <div class="flex justify-end gap-2 mt-2"><button class="btn btn-ghost btn-sm" data-act="acx-close">ยกเลิก</button><button class="btn btn-dark btn-sm" data-act="acx-ok" data-k="${k}">ตกลง</button></div></div>`;
}
function acxVals(k) { const E = execData(derive()); return [...new Set(acctRows(derive(), E).map(r => String(ACX_COL[k][0](r))))]; }
Object.assign(ACTIONS, {
  'acx-open'(el) { const x = acxSt(), k = el.dataset.k; if (x.open === k) { x.open = null; render(); return; } x.open = k; x.q = ''; x.draft = new Set(x.sel[k] || acxVals(k)); render(); },
  'acx-close'() { acxSt().open = null; render(); },
  'acx-sort'(el) { const x = acxSt(); x.sort = { k: el.dataset.k, dir: el.dataset.v }; x.open = null; render(); },
  'acx-clear'(el) { const x = acxSt(); delete x.sel[el.dataset.k]; x.open = null; render(); },
  'acx-ok'(el) { const x = acxSt(), k = el.dataset.k, all = acxVals(k); x.sel[k] = x.draft && x.draft.size < all.length ? [...x.draft] : null; if (!x.sel[k]) delete x.sel[k]; x.open = null; render(); }
});
document.addEventListener('input', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.acxq) return; acxSt().q = t.value; render(); });
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.dataset) return; const x = S.filters && S.filters.acx; if (!x || !x.open) return;
  if (t.dataset.acxv !== undefined) { x.draft = x.draft || new Set(); t.checked ? x.draft.add(t.dataset.acxv) : x.draft.delete(t.dataset.acxv); render(); }
  if (t.dataset.acxall) { const q = searchKey(x.q || ''), vs = acxVals(x.open).filter(v => !q || searchKey(v).includes(q)); x.draft = x.draft || new Set(); vs.forEach(v => t.checked ? x.draft.add(v) : x.draft.delete(v)); render(); }
});
// the menu floats over the page (the table scrolls inside its box)
function acxPlace() { const p = document.querySelector('.acx-pop'), b = p && p.previousElementSibling; if (!p || !b) return; const r = b.getBoundingClientRect(), w = Math.min(280, window.innerWidth - 16); p.style.position = 'fixed'; p.style.width = w + 'px'; p.style.top = (r.bottom + 4) + 'px'; p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px'; }
new MutationObserver(() => acxPlace()).observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('scroll', acxPlace, true);
