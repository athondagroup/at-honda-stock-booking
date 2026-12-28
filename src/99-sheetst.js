// ------------------------------------------------------------------ each car against the Stock sheet (19/11)
// ✓ ตรงกับชีต   the sheet's booking cell (as last read) says what the web holds (the lock's text / its customer, or the IDS allocation)
// ⏳ รอเขียน    the web has a lock the sheet does not show yet (written after the last read, or the write failed / is waiting)
// ⚠ ไม่ตรง     the two differ: keep the web's (write over the sheet) or take the sheet's (change the lock)
// Only function declarations / ACTIONS here.
function shN(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase(); }
// 4/12: names typed by hand are compared the same way the web matches a form with IDS (nameKey + keyScore ≥ 2), on the customer part
// of the text ("nick / customer" → customer)
const shCust = v => String(v || '').split('/').pop().trim();
// 6/12: the cell holds only the seller's nickname of the lock ("เอ็ม" for "เอ็ม / ณัฐริกา รวมธรรม"): the customer's name is still to be written
function shNickOnly(t, w) { const a = String(t || '').trim(), b = String(w || ''); return !!a && !a.includes('/') && b.includes('/') && shN(a) === shN(b.split('/')[0]); }
// 6/12: one rule for "the sheet says what the web says", used by the stock page and by "ดึงเฉพาะที่แก้ในชีต"
function shWebSame(t, l, c) {
  const s = String(t || '').trim();
  if (l) { const w = ltTextOf(l), cu = (l.booking && l.booking.cust) || l.prospect || l.dealer_name || '';
    return !!s && (shN(s) === shN(w) || shNameOk(s, cu) || shNameOk(s, w) || shNickOnly(s, w)); }
  const no = c && (c.bkno || c.bk || c.advBk), cu = c && (c.cust || c.advCust);
  if (no) return !s || shN(s).includes(shN(no)) || (!!cu && shNameOk(s, cu));
  return !s;
}
function shNameOk(a, b) { const x = shCust(a), y = shCust(b); return !!(x && y && keyScore(nameKey(x), nameKey(y)) >= 2); }
// 20/11: a car not in the stock tab yet (received here, or the stock tab has no row) whose Ref is still a quota row in the sheet
// (Vin Number cell holding a name, no frame number): that row is the sheet's side. The quota lock follows the car.
function carQuotaRow(c, D) { return c && c.ref ? D.quota.find(q => q.ref === c.ref && !q.vin) || null : null; }
// 30/11: IDS allocated this car to a booking (booking no. + customer): that is the web's side, whatever the locks say
function carAlloc(c) { return !!c && !c.advFake && !!c.bk && !!c.cust && (c.status || c.st) === 'booked'; }
function allocSt(c, sheet, where, readAt) {
  const cu = String(c.cust || ''), f = shN(cu.split(/\s+/)[0] || ''), s = shN(sheet), w = where ? ` · ${where}` : '';
  if (!s) return { k: 'wait', al: true, why: `IDS จัดสรร ${c.bk} · ช่องใบจองในชีตยังว่าง${w}`, readAt };
  if (s === shN(cu) || (f.length >= 3 && s.includes(f)) || s.includes(shN(c.bk))) return { k: 'ok', why: `IDS จัดสรร ${c.bk} · ${cu}${w}`, readAt };
  return { k: 'bad', al: true, web: `จัดสรรให้ ${cu} (${c.bk})`, sheet: String(sheet), where, readAt };
}
// 3/12: the real sheet (read on the Stock page) is the sheet's side whenever it has the car: "the web wrote it once" is not enough,
// the stock tabs get replaced by a new IDS paste and the typed text is gone
function shLiveSt(c, l, lv) {
  const lat = SH_LIVE && SH_LIVE.at, where2 = `ชีต ${lv.tab} แถว ${lv.row}`, k2 = lv.k;
  if (lv.dup) return { k: 'dup', web: l ? ltTextOf(l) : '', sheet: k2, where: where2 + ' · เลขตัวถังนี้มีมากกว่า 1 แถวในชีต ลบแถวที่เกิน', l, readAt: lat };
  if (!l) return k2 ? { k: 'bad', web: '', sheet: k2, where: where2, readAt: lat } : { k: 'ok', why: `อยู่ใน${where2} · ช่องใบจองว่าง (อ่านชีตจริง ${fmtDT(lat)})`, readAt: lat };
  const w2 = ltTextOf(l), cu2 = (l.booking && l.booking.cust) || l.prospect || l.dealer_name || '';
  if (shNickOnly(k2, w2)) return { k: 'wait', web: w2, why: `ชีตมีแค่ "${k2}" (${where2}) · ชื่อลูกค้ายังไม่ครบ`, l, readAt: lat, live: true, cur: k2 };
  if (k2 && (shN(k2) === shN(w2) || shNameOk(k2, cu2) || shNameOk(k2, w2))) return { k: 'ok', why: `${k2} (${where2})`, l, readAt: lat };
  // 3/12: the cell holds IDS's booking number and the customer column the same name as the lock: IDS gave the car to this customer
  const lcu = String(cu2).split('/').pop().trim();
  if (k2 && lv.cu && lcu && typeof keyScore === 'function' && keyScore(nameKey(lcu), nameKey(lv.cu)) >= 2) return { k: 'ok', why: `IDS จัดสรร ${k2} · ${lv.cu} = ลูกค้าของล็อกนี้ (${where2})`, l, readAt: lat };
  return k2 ? { k: 'bad', web: w2, sheet: k2 + (lv.cu ? ' · ' + lv.cu : ''), where: where2, l, readAt: lat } : { k: 'wait', web: w2, why: `อยู่ใน${where2} แต่ช่องใบจองยังว่าง`, l, readAt: lat, live: true };
}
// 15/12: the sheet's cell holds only IDS's booking number (e.g. "5101149064") of the web booking IDS gave this car to: that is the
// same as the web (no lock: the booking holds the car through IDS); the customer's name can be added to the cell after a tap
var SH_BKV = new WeakMap();
function shAck(vin) { const d = S.ref && S.ref.get('sheet_ack'); return d && d.acks ? d.acks[vin] : null; }
function shBkOfCar(c, D) {
  let m = SH_BKV.get(D); if (!m) { m = new Map(); (D.at || []).forEach(x => { const v = !x.cancelled && !x.demo && x.no && typeof atVin === 'function' ? atVin(x) : null; if (v && !m.has(v)) m.set(v, x); }); SH_BKV.set(D, m); }
  const a = m.get(c.vin);
  if (a) return { no: String(a.no), cust: String(a.cust || '') };
  const no = c.bkno || c.bk || c.advBk, cu = c.cust || c.advCust; return no && cu ? { no: String(no), cust: String(cu) } : null;
}
function shBkByNo(no, D) {
  no = String(no || '').trim(); if (!/^\d{8,12}$/.test(no)) return null;
  const a = (D.at || []).find(x => !x.cancelled && String(x.no || '') === no); if (a && a.cust) return { no, cust: String(a.cust) };
  for (const c of D.cars.values()) { if (String(c.bkno || c.bk || '') === no && c.cust) return { no, cust: String(c.cust) }; if (String(c.advBk || '') === no && c.advCust) return { no, cust: String(c.advCust) }; }
  return null;
}
function carSheetSt(c, D) {
  const s = carSheetSt0(c, D);
  if (!s || s.l || !s.sheet || (s.k !== 'bad' && s.k !== 'wait')) return s;
  const bk = shBkOfCar(c, D), t = String(s.sheet).split(' · ')[0].trim();
  if (!bk || !shN(t).includes(shN(bk.no))) return s;
  const named = shNameOk(t, bk.cust) || (String(bk.cust).split(/\s+/)[0].length >= 3 && shN(t).includes(shN(String(bk.cust).split(/\s+/)[0])));
  return { k: 'ok', why: `IDS จัดสรร ${bk.no} · ${bk.cust}${s.where ? ' (' + s.where + ')' : ''}`, readAt: s.readAt, bkFill: named ? null : { cur: t, value: `${bk.no} · ${bk.cust}` } };
}
function carSheetSt0(c, D) {
  if (!c || c.quota || c.gone) return null;
  const ids = c.src === 'IDS', qrow = carQuotaRow(c, D), l = typeof ltLockOf === 'function' ? ltLockOf(c, D) : null, sy0 = l && l.sheet_sync;
  // the stock tab is the sheet's side while the car has a stock row; otherwise the quota row (the web found no stock row, or it is not an IDS stock car)
  const useQ = !!qrow && (!ids || (!String(c.bknote || '').trim() && (!!qrow.vnote || (sy0 && sy0.error === 'not_found'))));
  const qdoc = useQ ? S.ids.get(`quota_${qrow.br}_${qrow.m}`) : null, doc = useQ ? qdoc : S.ids.get('stock_' + c.br), readAt = doc && doc.at ? String(doc.at) : '';
  const sheet = String((useQ ? qrow.vnote : c.bknote) || '').trim(), where = useQ ? 'Quota ' + qrow.ref : '';
  if (!useQ && SH_LIVE && SH_LIVE.vins && !(SH_LIVE.bad || []).length) { const lv0 = shLiveGet(c.vin); if (lv0) {
    if (c.advFake && !l && !lv0.dup && c.advBk && lv0.k && (shN(lv0.k).includes(shN(c.advBk)) || shNameOk(lv0.k, c.advCust) || (lv0.cu && c.advCust && shNameOk(lv0.cu, c.advCust))))
      return { k: 'ok', why: `Advance (ออกใบกำกับแล้ว รอส่งมอบ) · IDS ${c.advBk}${c.advCust ? ' · ' + c.advCust : ''} (ชีต ${lv0.tab} แถว ${lv0.row})`, readAt: SH_LIVE.at };
    if (!(c.bkno || c.bk)) return shLiveSt(c, l, lv0);
    // 3/12: an IDS allocation in the web is checked against the real sheet too: the web's IDS copy can be older than the sheet
    const no = String(c.bkno || c.bk), k3 = lv0.k, w3 = `ชีต ${lv0.tab} แถว ${lv0.row}`;
    if (lv0.dup) return shLiveSt(c, l, lv0);
    if (!lv0.dup && k3 && (shN(k3).includes(shN(no)) || shNameOk(k3, c.cust) || (lv0.cu && c.cust && keyScore(nameKey(lv0.cu), nameKey(c.cust)) >= 2))) return { k: 'ok', why: `IDS จัดสรร ${no} · ${c.cust || ''} (${w3})`, l, readAt: SH_LIVE.at };
    // 15/12: the manager picks: the web's IDS allocation written into the sheet, or the sheet kept as it is (remembered per car)
    const ak = shAck(c.vin), sheetTxt = k3 + (lv0.cu ? ' · ' + lv0.cu : '');
    if (ak && shN(ak.sheet) === shN(sheetTxt) && shN(ak.no) === shN(no)) return { k: 'ok', why: `ใช้ตามชีต · ${ak.role || ''} ยืนยัน ${fmtD(String(ak.at || '').slice(0, 10))} (IDS ในเว็บ ${no} ${c.cust || ''})`, l, readAt: SH_LIVE.at };
    return { k: 'bad', web: `IDS ในเว็บ: ${no} ${c.cust || ''}`, sheet: sheetTxt, where: `${w3} · ข้อมูล IDS ในเว็บอาจเก่ากว่าชีต อัปเดต IDS สาขานี้`, l, readAt: SH_LIVE.at, ids: { no, cust: c.cust || '', cur: k3 || '' } };
  } }
  if (!ids && !useQ && carAlloc(c) && !l) {
    const lv = shLiveGet(c.vin);
    return lv && !lv.dup ? allocSt(c, lv.k, `ชีต ${lv.tab} แถว ${lv.row}`, SH_LIVE && SH_LIVE.at) : { k: 'ok', why: 'IDS จัดสรร ' + c.bk + ' · ' + c.cust, readAt, live: !SH_LIVE };
  }
  if (!ids && !useQ) {
    // 23/11: no sheet copy for this car yet, but the lock itself came from the sheet (a name typed there, moved with the car),
    // or the web wrote it / found it when writing: that is the sheet's side
    const sy1 = l && l.sheet_sync;
    if (l && sy1 && sy1.conflict && sy1.current != null) { const w = ltTextOf(l), cu = (l.booking && l.booking.cust) || l.prospect || '', f1 = shN(String(cu).split(/\s+/)[0] || '');
      return shN(sy1.current) === shN(w) || (f1.length >= 3 && shN(sy1.current).includes(f1)) ? { k: 'ok', why: String(sy1.current), l, readAt } : { k: 'bad', web: w, sheet: String(sy1.current), l, readAt }; }
    if (l && sy1 && sy1.at && !sy1.error) return { k: 'ok', why: `เขียนลงชีตแล้ว ${fmtDT(sy1.at)}`, l, readAt };
    if (l && (l.imported || l.sheet_text) && !l.typed) return { k: 'ok', why: `ล็อกนี้มาจากชื่อในชีต "${l.sheet_text || ltTextOf(l)}"`, l, readAt };
    // 26/11: the web's Stock copy (pasted IDS file) does not list this car (pulled back as special, received here, moved, Advance):
    // the real sheet, read for these cars (shLiveRead), is the sheet's side
    const lv = shLiveGet(c.vin), lat = SH_LIVE && SH_LIVE.at;
    if (lv) return shLiveSt(c, l, lv);
    const pasted = S.ids.get('stock_' + c.br), pd = pasted && (pasted.asof || pasted.at) ? fmtD(String(pasted.asof || pasted.at).slice(0, 10)) : '';
    if (SH_LIVE && SH_LIVE.vins && !(SH_LIVE.bad || []).length) return { k: 'na', why: `ไม่พบเลขตัวถังนี้ในชีต Stock ทั้ง 4 สาขา (อ่านชีตจริง ${fmtDT(lat)})`, readAt: lat };
    return { k: 'na', why: `ไฟล์ Stock ${c.br || ''} ที่วางในเว็บ${pd ? ' (' + pd + ')' : ''} ไม่มีคันนี้${SH_LIVE && SH_LIVE.busy ? ' · กำลังตรวจชีตจริง…' : SH_LIVE && SH_LIVE.err ? ' · อ่านชีตจริงไม่ได้' : ''}`, readAt, live: true };
  }
  if (carAlloc(c) && !l && !c.bkno && sheet) return allocSt(c, sheet, where, readAt);   // the stock row's booking-no column already shows it: as before
  if (c.bkno || c.bk) return { k: 'ok', why: 'IDS จัดสรร ' + (c.bkno || c.bk), readAt };
  if (!l) return sheet ? { k: 'bad', web: '', sheet, where, readAt } : { k: 'ok', why: where ? `ว่างทั้งสองฝั่ง (${where})` : 'ว่างทั้งสองฝั่ง', readAt };
  const web = ltTextOf(l), sy = l.sheet_sync || null, cust = (l.booking && l.booking.cust) || l.prospect || l.dealer_name || '';
  const first = shN(String(cust).split(/\s+/)[0] || '');
  // the newest known sheet text: what a write found in the cell (conflict) if that is newer than the last read
  // 20/11: or whenever the copy shows the cell empty (the copy may not cover this car's row: a car keyed in another branch's tab)
  const now = sy && sy.conflict && sy.current != null && (!readAt || String(sy.at) > readAt || !sheet) ? String(sy.current) : sheet;
  // 19/11: the same customer (first name in the cell) or the same text counts as the same, nickname spelt any way
  const same = !!now && (shN(now) === shN(web) || (first.length >= 3 && shN(now).includes(first)));
  if (!same && now && shNickOnly(now, web)) return { k: 'wait', web, why: `ชีตมีแค่ "${now}" · ชื่อลูกค้ายังไม่ครบ`, l, readAt, cur: now };
  if (same) return { k: 'ok', why: now, l, readAt };
  if (sy && sy.conflict) return { k: 'bad', web, sheet: now, where, l, readAt };
  if (sy && sy.at && String(sy.at) > readAt && sy.value && !sy.error && !sy.conflict && shN(sy.value) !== shN(web)) return { k: 'wait', web, why: `ชีตมี "${sy.value}" ยังไม่ครบ · กำลังเขียนใหม่`, l, readAt };
  if (same) return { k: 'ok', why: sheet, l, readAt };
  if (sy && sy.at && !sy.error && String(sy.at) > readAt) return { k: 'ok', why: `เขียนลงชีตแล้ว ${fmtDT(sy.at)} (รออ่านชีตรอบหน้า)`, l, readAt };
  // 20/11: written OK (the cell was empty and now holds this text), but the sheet copy was pasted before / from an older file: still written
  if (!sheet && sy && sy.at && sy.value && !sy.error && !sy.conflict && shN(sy.value) === shN(web)) return { k: 'ok', why: `เขียนลงชีตแล้ว ${fmtDT(sy.at)}`, l, readAt };
  if (!sheet || (sy && sy.error)) return { k: 'wait', web, why: sy && sy.error ? ltSheetWhy(sy) : 'ยังไม่ได้เขียนลงชีต', l, readAt };
  return { k: 'bad', web, sheet, where, l, readAt };
}
var SHEET_ST = { ok: ['✓ ตรงกับชีต', 'good'], wait: ['⏳ รอเขียนลงชีต', 'neutral'], bad: ['⚠ ไม่ตรง', 'bad'], dup: ['⚠ แถวซ้ำในชีต', 'warn'], na: ['ยังไม่มีในชีต', 'muted'] };
function sheetStCell(c, D) {
  const s = carSheetSt(c, D); if (!s) return '<span class="text-xs text-muted">–</span>';
  const can = typeof ltCan === 'function' && ltCan(), q = x => `"${esc(x || '')}"`;
  const btn = (act, label, extra, red) => `<button class="btn ${red ? 'btn-red' : 'btn-ghost'} btn-sm" data-act="${act}" ${extra}>${label}</button>`;
  let body = '';
  if (s.k === 'ok' || s.k === 'na') body = (s.why ? `<div class="text-xs text-muted">${esc(s.why)}</div>` : '') + (s.bkFill && can ? `<div class="text-xs text-muted">ชีตมีแค่เลขใบจอง</div>${btn('sh-bk-fill', 'เติมชื่อลูกค้าลงชีต', `data-vin="${esc(c.vin)}"`)}` : '');
  else if (s.k === 'wait' && s.al) body = `<div class="text-xs text-muted">${esc(s.why)}</div>${can ? btn('al-sheet', 'เขียนชื่อลูกค้าลงชีต', `data-vin="${esc(c.vin)}"`) : ''}`;
  else if (s.k === 'bad' && s.al) body = `<div class="text-xs">${s.where ? `<span class="text-muted">${esc(s.where)}</span><br>` : ''}เว็บ: <b>${esc(s.web)}</b><br>ชีต: <b>${q(s.sheet)}</b></div>${can ? `<div class="flex flex-wrap gap-1 mt-1 items-center">${btn('al-sheet', 'เขียนชื่อตาม IDS ลงชีต', `data-vin="${esc(c.vin)}" data-cur="${esc(s.sheet)}"`, true)}<span class="text-xs text-muted">ถ้า IDS ผิด แก้ใน IDS แล้วอัปไฟล์ใหม่</span></div>` : ''}`;
  else if (s.k === 'bad' && s.ids && s.ids.no) body = `<div class="text-xs">${s.where ? `<span class="text-muted">${esc(s.where)}</span><br>` : ''}เว็บ: <b>${q(s.web)}</b><br>ชีต: <b>${s.sheet ? q(s.sheet) : '(ว่าง)'}</b></div>
    ${can ? `<div class="flex flex-wrap gap-1 mt-1">${S.shAsk && S.shAsk.vin === c.vin ? `<span class="text-xs">${S.shAsk.k === 'web' ? `เขียน "${esc(s.ids.no)} · ${esc(s.ids.cust)}" ลงชีต?` : 'ใช้ตามชีต ไม่แก้ชีต?'}</span>${btn(S.shAsk.k === 'web' ? 'sh-ids-web' : 'sh-ids-sheet', 'ยืนยัน', `data-vin="${esc(c.vin)}"`, true)}${btn('sh-ask', 'ยกเลิก', 'data-vin="" data-k=""')}`
      : `${btn('sh-ask', 'ใช้ตามเว็บ (เขียนลงชีต)', `data-vin="${esc(c.vin)}" data-k="web"`, true)}${btn('sh-ask', 'ใช้ตามชีต', `data-vin="${esc(c.vin)}" data-k="sheet"`)}${s.sheet && !s.l ? btn('sheet-use', 'ล็อกตามชีต', `data-vin="${esc(c.vin)}"`) : ''}`}</div>` : ''}`;
  else if (s.k === 'wait') body = `<div class="text-xs text-muted">${esc(s.why)}</div>${can && s.l ? btn('lt-force', 'เขียนลงชีตตอนนี้', `data-id="${esc(s.l.id)}"`) : ''}`;
  else body = `<div class="text-xs">${s.where ? `<span class="text-muted">${esc(s.where)}</span><br>` : ''}เว็บ: <b>${s.web ? q(s.web) : '(ว่าง)'}</b><br>ชีต: <b>${s.sheet ? q(s.sheet) : '(ว่าง)'}</b></div>
    ${can ? `<div class="flex flex-wrap gap-1 mt-1">${s.l ? btn('lt-force', 'ใช้ของเว็บ (เขียนทับชีต)', `data-id="${esc(s.l.id)}"`, true) : ''}${s.sheet ? btn('sheet-use', s.l ? 'ใช้ของชีต (แก้ล็อก)' : 'ล็อกตามชีต', `data-vin="${esc(c.vin)}"`) : ''}</div>` : ''}`;
  return `${chip(SHEET_ST[s.k][0], SHEET_ST[s.k][1])}${body}${shCuLine(c, s, body)}`;
}
// 28/12: the customer's name in column M of the car's row (the real sheet when read, else the web's copy of it), so a booking no. in
// column K shows whose it is; checked against the web's customer (the lock's booking / IDS allocation)
function shCuLine(c, s, body) {
  if (!s || s.k === 'na') return '';
  const lv = typeof shLiveGet === 'function' ? shLiveGet(c.vin) : null, cu = String(lv ? lv.cu || '' : c.src === 'IDS' ? c.cust || '' : '').trim();
  if (!cu || String(body || '').includes(esc(cu))) return '';
  const l = s.l || null, b = l && l.bkref ? derive().bookingByKey.get(l.bkref) : null, w = String((b && b.cust) || (l && l.prospect) || c.cust || c.advCust || '').split('/').pop().trim();
  const same = w && keyScore(nameKey(cu), nameKey(w)) >= 2;
  return `<div class="text-xs mt-1">ชื่อลูกค้าในชีต (M): <b>${esc(cu)}</b>${w && w !== cu ? (same ? ' <span style="color:var(--good)">✓</span>' : ` <span style="color:var(--bad)">✗ เว็บ: ${esc(w)}</span>`) : ''}</div>`;
}
// 26/11: the four stock tabs of the real sheet, read once (and on the button) for the cars the pasted Stock copy does not list
var SH_LIVE = null;
function shLiveGet(vin) { return SH_LIVE && SH_LIVE.vins ? SH_LIVE.vins.get(String(vin || '').toUpperCase()) : undefined; }
async function shLiveRead(force) {
  if (SH_LIVE && SH_LIVE.busy) return;
  if (!force && SH_LIVE && SH_LIVE.t && Date.now() - SH_LIVE.t < 10 * 60e3) return;
  SH_LIVE = { ...(SH_LIVE || {}), busy: true, err: null }; shDiag('read:start'); render();
  const mcp = await gsUse().catch(() => null);
  if (!mcp) { SH_LIVE = { busy: false, err: 'nomcp', t: Date.now() }; render(); return; }
  const id = idsGsId(), vins = new Map(), bad = [];
  // the four tabs at the same time (about one call's wait); the page is already drawn, it redraws once when they are in
  // 4/12: one read for the four tabs (Google allows 60 reads a minute for the whole web); the Claude preview has no batch: one call per tab
  let batch = null;
  try { const pb = idsGsPayload(await mcp.callTool('Google Sheets', 'batch_get', { spreadsheetId: id, ranges: BRS.map(t => `'${t}'!A1:AD800`) }, { cache: false })); if (pb && Array.isArray(pb.valueRanges)) batch = pb.valueRanges; } catch (e) { batch = null; }
  await Promise.all(BRS.map(async (t, ti) => {
    try {
      const p = batch ? batch[ti] : idsGsPayload(await mcp.callTool('Google Sheets', 'get_values', { spreadsheetId: id, range: `'${t}'!A1:AD800` }, { cache: false }));
      const rows = p && Array.isArray(p.values) ? p.values : null; if (!rows) { bad.push(t); return; }
      const h = rows.findIndex(x => (x || []).some(v => String(v).includes('หมายเลขตัวถัง')) && (x || []).some(v => String(v).includes('เลขที่ใบสั่งจอง'))); if (h < 0) { bad.push(t); return; }
      const vi = rows[h].findIndex(v => String(v).includes('หมายเลขตัวถัง')), bi = rows[h].findIndex(v => String(v).includes('เลขที่ใบสั่งจอง')), ci = rows[h].findIndex(v => String(v).trim() === 'ชื่อลูกค้า');
      rows.forEach((x, i) => { if (i <= h) return; const v = String((x || [])[vi] || '').toUpperCase().trim(); if (!/^[A-Z0-9]{17}$/.test(v)) return;
        const o = vins.get(v); if (o) o.dup = true; else vins.set(v, { tab: t, row: i + 1, k: String((x || [])[bi] == null ? '' : x[bi]).trim(), cu: ci >= 0 ? String((x || [])[ci] == null ? '' : x[ci]).trim() : '' }); });
    } catch (e) { bad.push(t); }
  }));
  SH_LIVE = { busy: false, at: new Date().toISOString(), t: Date.now(), vins, bad }; shDiag('read:done ' + vins.size + ' bad ' + bad.join(',')); render();
}
function sheetStBar(cars, D) {
  try { shDiag('bar:start'); const out = sheetStBarNow(cars, D); shDiag('bar:end'); return out; }
  catch (e) { console.error('sheetStBar', e); shDiag('bar:error ' + String(e && e.message).slice(0, 200)); return `<div class="text-xs mb-2" style="color:var(--bad)">เทียบกับชีต Stock ไม่ได้ตอนนี้ (${esc(String(e && e.message).slice(0, 120))})</div>`; }
}
function sheetStBarNow(cars, D) {
  if (typeof ltCan !== 'function' || !(ltCan() || S.role.role === 'admin')) return '';
  const n = { ok: 0, wait: 0, bad: 0, dup: 0 }; let read = '', na = 0;
  for (const c of cars) { const s = carSheetSt(c, D); if (!s) continue; if (s.live) na++; if (!(s.k in n)) continue; n[s.k]++; if (s.readAt > read) read = s.readAt; }
  if (!(SH_LIVE && (SH_LIVE.busy || SH_LIVE.t))) setTimeout(() => shLiveRead(), 0);
  shDiag('bar:loop ' + cars.length);
  if (typeof lockIdsAuto === 'function') { try { lockIdsAuto(D); } catch (e) { console.error('lockIdsAuto', e); } }
  shDiag('bar:auto');
  const todo = shBulkTargets(D), can = typeof ltCan === 'function' && ltCan();
  const f = S.filters.shst || '', pill = (k) => `<button class="chip ${f === k ? 'ring-2' : ''}" style="cursor:pointer" data-act="sheet-filter" data-v="${k}" aria-pressed="${f === k}">${SHEET_ST[k][0]} ${n[k]}</button>`;
  return `<div class="bg-surface border border-line rounded-lg p-3 mb-3 flex flex-wrap gap-2 items-center text-sm"><b>เทียบกับชีต Stock</b>${read ? `<span class="text-xs text-muted">อ่านชีตล่าสุด ${fmtDT(read)}</span>` : ''}
    ${pill('ok')}${pill('wait')}${pill('bad')}${n.dup || f === 'dup' ? pill('dup') : ''}${f ? '<button class="text-xs underline" data-act="sheet-filter" data-v="">ดูทั้งหมด</button>' : '<span class="text-xs text-muted">กดเพื่อกรอง</span>'}
    ${can && todo.length && SH_LIVE && SH_LIVE.at ? `<button class="btn btn-red btn-sm" data-act="sheet-bulk" ${S.shBulk ? 'disabled' : ''} title="เขียนเฉพาะช่องที่ว่างในชีต (Stock และแถวโควต้าของคันนั้น) ไม่ทับช่องที่มีข้อมูล">${S.shBulk ? `กำลังเขียน ${S.shBulk.i}/${S.shBulk.n}…` : `เขียนล็อกลงชีต (${todo.length} ใบ)`}</button>` : ''}
    <button class="text-xs underline ml-auto" data-act="sheet-live" ${SH_LIVE && SH_LIVE.busy ? 'disabled' : ''}>${SH_LIVE && SH_LIVE.busy ? 'กำลังอ่านชีตจริง…' : 'อ่านชีตจริงอีกครั้ง'}</button>${SH_LIVE && SH_LIVE.at ? `<span class="text-xs text-muted">ชีตจริง ${fmtDT(SH_LIVE.at)}${(SH_LIVE.bad || []).length ? ' · อ่านไม่ได้: ' + esc(SH_LIVE.bad.join(', ')) : ''}</span>` : ''}</div>`;
}
// 3/12: every live lock the real sheet does not show yet: a car whose stock row has an empty booking cell, or a quota slot with no car
// (the server writes only an empty cell: a cell holding something else comes back as a conflict and stays for the manager)
function shBulkTargets(D) {
  return D.locks.filter(l => l.live && ['approved', 'allocated'].includes(l.status) && (l.vin ? (() => { const c = D.cars.get(l.vin), s = c && carSheetSt(c, D); return !!(s && s.k === 'wait' && !s.al && s.l && s.l.id === l.id); })() : !!l.ref));
}
Object.assign(ACTIONS, {
  'sheet-live'() { shLiveRead(true); },
  async 'sheet-bulk'() {
    if (S.shBulk || !(typeof ltCan === 'function' && ltCan())) return;
    const list = shBulkTargets(derive()), r = { ok: 0, conflict: 0, nf: 0, err: 0 };
    if (!list.length) return;
    S.shBulk = { i: 0, n: list.length }; render();
    for (const l of list) {
      S.shBulk.i++; render();
      const cs = l.vin ? carSheetSt(derive().cars.get(l.vin), derive()) : null;
      const res = await ltSheet(l.id, ltTextOf(l), (cs && cs.cur) || '', false, true, { silent: true }).catch(() => null);
      if (res && res.ok) r.ok++; else if (res && res.code === 'conflict') r.conflict++; else if (res && res.code === 'not_found') r.nf++; else r.err++;
    }
    S.shBulk = null;
    toast(`${window.__WEB ? 'เขียนลงชีตแล้ว' : 'เว็บตัวอย่าง (ไม่เขียนจริง): จะเขียน'} ${r.ok} ใบ${r.conflict ? ` · ช่องมีข้อมูลอยู่แล้ว ${r.conflict}` : ''}${r.nf ? ` · ไม่พบในชีต ${r.nf}` : ''}${r.err ? ` · ไม่สำเร็จ ${r.err} (ลองใหม่)` : ''}`, r.err ? 'bad' : undefined);
    shLiveRead(true);
  },
  // 30/11: a car IDS allocated: write the booking's customer into the sheet's booking cell (over what is there, after a tap)
  async 'al-sheet'(el) {
    const D = derive(), c = D.cars.get(el.dataset.vin); if (!c || !carAlloc(c) || !(typeof ltCan === 'function' && ltCan())) return;
    const input = { br: c.br, vin: c.vin, ref: c.ref || '', value: String(c.cust), expect: el.dataset.cur || '', force: true, stock_only: true };
    if (window.__STALE) { toast('เว็บในเครื่องนี้เป็นเวอร์ชันเก่า กดอัปเดตก่อน', 'bad'); return; }
    if (!window.__WEB) { toast(`เว็บตัวอย่างไม่เขียนชีตจริง · เว็บจริงจะเขียน "${input.value}" ลงช่องใบจองของ ${c.vin}`); return; }
    el.disabled = true;
    let res = null; try { const mcp = await gsUse(); if (mcp) res = idsGsPayload(await mcp.callTool('Google Sheets', 'lock_cell', input, { cache: false })); } catch (e) { res = { code: (e && e.code) || 'error' }; }
    if (res && res.ok) { toast(`เขียนลงชีตแล้ว "${input.value}" (${c.vin})`); shLiveRead(true); }
    else toast(typeof ltSheetWhy === 'function' ? ltSheetWhy(res) : 'เขียนชีตไม่สำเร็จ', 'bad');
    el.disabled = false;
  },
  // 15/12: the cell holds only the booking number of the booking IDS gave this car to: write "number · customer"
  'sh-ask'(el) { S.shAsk = el.dataset.vin ? { vin: el.dataset.vin, k: el.dataset.k } : null; render(); },
  async 'sh-ids-web'(el) {
    const D = derive(), c = D.cars.get(el.dataset.vin), s = c && carSheetSt(c, D); S.shAsk = null;
    if (!s || !s.ids || !(typeof ltCan === 'function' && ltCan())) { render(); return; }
    const input = { br: c.br, vin: c.vin, ref: c.ref || '', value: `${s.ids.no} · ${s.ids.cust}`.trim(), expect: s.ids.cur, force: true, stock_only: true };
    if (window.__STALE) { toast('เว็บในเครื่องนี้เป็นเวอร์ชันเก่า กดอัปเดตก่อน', 'bad'); render(); return; }
    if (!window.__WEB) { toast(`เว็บตัวอย่างไม่เขียนชีตจริง · เว็บจริงจะเขียน "${input.value}" ลงช่องใบจองของ ${c.vin}`); render(); return; }
    let res = null; try { const mcp = await gsUse(); if (mcp) res = idsGsPayload(await mcp.callTool('Google Sheets', 'lock_cell', input, { cache: false })); } catch (e) { res = { code: (e && e.code) || 'error' }; }
    if (res && res.ok) { toast(`เขียนลงชีตแล้ว "${input.value}" (${c.vin})`); shLiveRead(true); } else toast(typeof ltSheetWhy === 'function' ? ltSheetWhy(res) : 'เขียนชีตไม่สำเร็จ', 'bad');
    render();
  },
  async 'sh-ids-sheet'(el) {
    const D = derive(), c = D.cars.get(el.dataset.vin), s = c && carSheetSt(c, D); S.shAsk = null;
    if (!s || !s.ids || !(typeof ltCan === 'function' && ltCan())) { render(); return; }
    const doc = S.ref.get('sheet_ack') ? await claimFresh('ref', 'sheet_ack', () => true) : { acks: {} }; if (!doc) return;
    doc.acks = doc.acks || {}; doc.acks[c.vin] = { sheet: s.sheet || '', no: s.ids.no, cust: s.ids.cust, ...actor() };
    if (await write('ref', 'sheet_ack', doc)) toast(`ใช้ตามชีตสำหรับ ${c.vin} แล้ว (ถ้าชีตหรือ IDS เปลี่ยน จะเทียบใหม่)`);
    render();
  },
  async 'sh-bk-fill'(el) {
    const D = derive(), c = D.cars.get(el.dataset.vin), s = c && carSheetSt(c, D); if (!s || !s.bkFill || !(typeof ltCan === 'function' && ltCan())) return;
    const input = { br: c.br, vin: c.vin, ref: c.ref || '', value: s.bkFill.value, expect: s.bkFill.cur, force: true, stock_only: true };
    if (window.__STALE) { toast('เว็บในเครื่องนี้เป็นเวอร์ชันเก่า กดอัปเดตก่อน', 'bad'); return; }
    if (!window.__WEB) { toast(`เว็บตัวอย่างไม่เขียนชีตจริง · เว็บจริงจะเขียน "${input.value}" ลงช่องใบจองของ ${c.vin}`); return; }
    el.disabled = true;
    let res = null; try { const mcp = await gsUse(); if (mcp) res = idsGsPayload(await mcp.callTool('Google Sheets', 'lock_cell', input, { cache: false })); } catch (e) { res = { code: (e && e.code) || 'error' }; }
    if (res && res.ok) { toast(`เขียนลงชีตแล้ว "${input.value}" (${c.vin})`); shLiveRead(true); }
    else toast(typeof ltSheetWhy === 'function' ? ltSheetWhy(res) : 'เขียนชีตไม่สำเร็จ', 'bad');
    el.disabled = false;
  },
  'sheet-filter'(el) { S.filters.shst = S.filters.shst === el.dataset.v ? '' : el.dataset.v; render(); },
  // take the sheet's text: the lock box opens with it typed in (the usual picker: booking / temporary / dealer)
  'sheet-use'(el) {
    const D = derive(), c = D.cars.get(el.dataset.vin), s = c && carSheetSt(c, D); if (!s || !s.sheet) return;
    // 15/12: a cell with only a booking number brings its customer's name (the booking picker searches by name)
    const no = String(s.sheet).split(' · ')[0].trim(), hit = shBkByNo(no, D);
    S.lt = { vin: c.vin, q: hit ? hit.cust : s.sheet, mode: s.l ? 'edit' : 'new', old: s.l ? s.l.id : null }; render();
    if (hit) toast(`ชีตมีเลขใบจอง ${no} = ${hit.cust}`);
    setTimeout(() => { const i = document.getElementById('lt-in'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }, 0);
  }
});

// 3/12 diagnostics (live only): each step of the stock-page sheet bar is noted in this browser; if the page froze, the next
// visit sends the last step reached to ref/diag_client so the cause can be found. Nothing is sent when every step finished.
function shDiag(step) { try { if (!window.__WEB) return; localStorage.setItem('ath-diag', JSON.stringify({ step, t: Date.now(), v: S.view, r: S.role && S.role.role, sh: !!(SH_LIVE && SH_LIVE.at), n: SH_LIVE && SH_LIVE.vins ? SH_LIVE.vins.size : null })); } catch (e) { /* storage off */ } }
setTimeout(() => { try {
  if (!window.__WEB) return; const d = JSON.parse(localStorage.getItem('ath-diag') || 'null'); if (!d || d.step === 'render:end' || d.sent || Date.now() - d.t > 6 * 3600e3) return;
  localStorage.setItem('ath-diag', JSON.stringify({ ...d, sent: true }));
  setTimeout(() => { try { write('ref', 'diag_client', { at: new Date().toISOString(), by: (window.__WEB && window.__WEB.email) || null, last: d, ua: navigator.userAgent.slice(0, 160) }); } catch (e) { /* best effort */ } }, 8000);
} catch (e) { /* ignore */ } }, 0);
