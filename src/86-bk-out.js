// ------------------------------------------------------------------ IDS bookings that change or disappear (ตกลง 19/10)
// 1. Same customer, new model / booking no.: "แก้ไขการจอง" changes the web booking to the IDS model and number and the
//    same row in the form's response sheet; "จองเพิ่ม" keeps it and adds a second booking (as before).
// 2. A Booking IDS upload lists the IDS bookings that are gone. One that had a web booking and no invoice is flagged;
//    the executive or branch manager says what happened, one by one or all at once:
//      ยกเลิก (the web booking is cancelled at once, its locks released, the sheet row marked ยกเลิก)
//      แก้ไขใบจอง (paired with a new IDS booking: the system suggests the ones with the same sales, branch and model
//        that have no web booking yet (A), or any of them can be picked by hand (B); the web booking takes the new
//        customer name, number and model)
//      อื่น ๆ (a note)
// Only function declarations here: the first render runs before this part of the file.
// ---- the sheet row of a booking (web: Edge Function; elsewhere nothing is sent)
function bkSheetSet(rec, f) {
  const set = {};
  if ('customer' in f) set[5] = f.customer || '';
  if ('model' in f) set[6] = GF_MODEL[f.model] || f.model || '';
  if ('grade' in f) set[7] = String(f.grade || '').replace(/^e:HEV\s+/i, '');
  if ('color' in f) set[8] = f.color || '';
  if (f.cancel) set[2] = 'ยกเลิก';
  if (f.uncancel) set[2] = '';
  return set;
}
async function bkSheetSync(id, rec, f) {
  if (!(window.__WEB && window.__WEB.sheetUpdate)) return 'skip';
  const set = bkSheetSet(rec, f); if (!Object.keys(set).length) return 'skip';
  const c = gsCfg(), driveId = (rec && rec.sheet_drive_id) || (id.startsWith('F_') ? id.slice(2) : ''), webId = driveId ? '' : id;
  const r = await window.__WEB.sheetUpdate({ sheetId: c.id, tab: (c.range || 'Booking!A2:U').split('!')[0], webId, driveId, set });
  return (r && r.sheet) || 'error';
}
function bkSheetMsg(st) { return st === 'ok' ? ' · แก้ในชีตแล้ว' : st === 'notfound' ? ' · ไม่พบแถวนี้ในชีต (ไม่ได้แก้ชีต)' : st === 'off' ? ' · ยังไม่ได้ตั้งค่าการแก้ชีต' : st === 'error' ? ' · แก้ชีตไม่สำเร็จ' : ''; }
// change a web booking to an IDS booking (model, number, and the customer name when it changed)
async function bkTakeIds(a, r, act, withName) {
  const f = { model: r.model || a.model, grade: r.grade || a.grade, color: r.color || a.color };
  if (withName && r.name) f.customer = r.name;
  const ch = [['customer', 'ลูกค้า'], ['model', 'รุ่น'], ['grade', 'เกรด'], ['color', 'สี']].filter(([k]) => k in f && f[k] !== a.rec[k]).map(([k, t]) => `${t} ${a.rec[k] || '–'} → ${f[k]}`);
  if (r.no && r.no !== a.rec.booking_no) ch.push(`เลขที่ใบจอง ${a.rec.booking_no || '–'} → ${r.no}`);
  const saved = await saveBk(a.id, act, ch.join(' · '), x => {
    Object.assign(x, f); if (r.no) x.booking_no = r.no;
    x.match_pick = { key: r.key, ...actor() }; x.match_skip = (x.match_skip || []).filter(k => k !== r.key);
  });
  if (!saved) return null;
  const st = await bkSheetSync(a.id, saved, f);
  return { ch, st };
}
// ---- case 1: the button in the match box
Object.assign(ACTIONS, {
  async 'match-edit'(el) {
    const a = atById(el.dataset.id); if (!a || !canEditBooking(a) || !a.match) return;
    const r = a.match.recs.find(x => x.key === el.dataset.key); if (!r) return;
    const res = await bkTakeIds(a, r, 'แก้ไขการจองตาม IDS', false);
    if (res) { toast(`แก้ไขการจองแล้ว${res.ch.length ? ': ' + res.ch.join(' · ') : ''}${bkSheetMsg(res.st)}`, res.st === 'error' ? 'bad' : 'good'); render(); }
  }
});
// ---- case 2: the IDS bookings gone since the last Booking upload of that branch
function bkOutDiff(r, D) {
  const prev = D.X.bookings.filter(b => b.br === r.br && !b.seed), now = new Set(r.rows.map(b => String(b.no)));
  const atBy = new Map(D.at.filter(a => a.ids).map(a => [a.ids.key, a]));
  return prev.filter(b => b.no && !now.has(String(b.no))).map(b => {
    const a = atBy.get('ids:' + b.no) || null, inv = (b.vin && D.invByVin.get(b.vin)) || D.X.inv.find(i => i.no && String(i.no) === String(b.no));
    let why, flag = false;
    if (inv && !inv.company) why = inv.ddate ? `ส่งมอบแล้ว ${fmtD(inv.ddate)}` : `ออกใบกำกับแล้ว ${fmtD(inv.idate)}`;
    else if (D.cars && [...D.cars.values()].some(c => String(c.bkno || c.bk || '') === String(b.no))) why = 'IDS จัดสรรรถแล้ว (อยู่ในไฟล์ Stock)';
    else if (a && a.cancelled) why = 'ใบจองในเว็บยกเลิกแล้ว';
    else if (a && a.done) why = 'ส่งมอบแล้วตามข้อมูลในเว็บ';
    else if (a) { why = 'หายจาก IDS: ยกเลิก หรือเปลี่ยนใบจอง ต้องตรวจสอบ'; flag = true; }
    else { why = 'ไม่อยู่ในไฟล์ IDS ล่าสุด · ไม่มีใบจองในเว็บ'; flag = true; }
    return { no: b.no, cust: b.cust, sales: b.sales, spec: specKey(b.model, b.grade, b.color), date: b.date, why, flag, atId: a ? a.id : null };
  });
}
// IDS bookings with no web booking yet, best guesses first: same sales, same branch, same model (grade and colour score more)
function bkCands(a, D, all) {
  const list = D.idsOnly.filter(b => b.br === a.br || all);
  const score = b => (salesCanon(b.sales || '') === a.sales ? 4 : 0) + (b.model === a.model ? 3 : 0) + (b.grade === a.grade ? 1 : 0) + (b.color === a.color ? 1 : 0) - (b.date && a.date ? Math.min(2, Math.abs(daysBetween(a.date, b.date)) / 30) : 0);
  const sorted = list.map(b => ({ b, s: score(b) })).sort((x, y) => y.s - x.s);
  return all ? sorted.map(x => x.b) : sorted.filter(x => x.s >= 7 && salesCanon(x.b.sales || '') === a.sales && x.b.model === a.model).slice(0, 3).map(x => x.b);
}
// the web booking has already been paired (same customer name) with another IDS booking that is in IDS now
function bkOutAuto(o) {
  const a = o && o.atId && typeof atById === 'function' ? atById(o.atId) : null;
  return a && !a.cancelled && a.ids && String(a.ids.no) !== String(o.no) ? a.ids : null;
}
// gone from the Booking file because the car was delivered (DL has that booking number, or the booking is delivered)
function bkOutDelivered(o) {
  if (!o) return null;
  const a = o.atId && typeof atById === 'function' ? atById(o.atId) : null;
  if (a && !a.cancelled && a.flow && a.flow.done && a.flow.done.delivered) return { date: a.flow.deliveredDate || (a.rec.flow && a.rec.flow.delivered && a.rec.flow.delivered.date) || null };
  const X = derive().X, inv = o.no ? X.inv.find(i => String(i.no || '') === String(o.no) && !i.company) : null;
  if (inv) return { date: inv.ddate || inv.idate || null, inv: inv.inv };
  // the DL row carries another booking number (IDS re-keyed it): the same customer and model in the DL is the same sale (12/11)
  const k = searchKey(o.cust || ''), [m] = String(o.spec || '').split('|');
  const byName = k.length >= 4 ? X.inv.find(i => !i.company && i.cust && searchKey(i.cust) === k && (!m || !i.model || i.model === m) && (!o.date || (i.idate || i.ddate || '') >= o.date)) : null;   // not an earlier car of a repeat customer
  return byName ? { date: byName.ddate || byName.idate || null, inv: byName.inv, byName: true } : null;
}
// gone from the Booking file because a car is now allocated to it (the Stock file lists the car with this booking no., or the web booking has the car): not lost
function bkOutAlloc(o) {
  if (!o) return null;
  const D = derive(), no = String(o.no || ''), a = o.atId && typeof atById === 'function' ? atById(o.atId) : null;
  const car = no ? [...D.cars.values()].find(c => String(c.bkno || c.bk || '') === no) : null;
  if (car) return { vin: car.vin, br: car.br };
  const vin = a && !a.cancelled ? atVin(a) : null;
  return vin ? { vin, br: a.br } : null;
}
// the booking is in the current Booking table again (a later upload has it): it never really left
function bkOutBack(o) { return !!(o && o.no && derive().X.bookings.some(b => String(b.no) === String(o.no))); }
function bkOutPending(o, br) { return !!(o && (o.flag || o.why === 'ไม่มีใบจองในเว็บ') && !o.res && !bkOutAuto(o) && !bkOutDelivered(o) && !bkOutAlloc(o) && !bkOutBack(o) && !bkOutWebCx(o, br)); }
// gone from IDS and the web booking of that customer (same branch) is already cancelled: nothing to check (12/11)
// (a cancelled web booking no longer pairs with its IDS booking, so the upload did not see it)
function bkOutWebCx(o, br) {
  if (!o) return null; const k = searchKey(o.cust || ''); if (k.length < 4) return null;
  const a0 = o.atId && typeof atById === 'function' ? atById(o.atId) : null; if (a0 && a0.cancelled) return a0;
  for (const [id, r] of S.bookings) if (r && r.status === 'cancelled' && (!br || r.br === br) && searchKey(r.customer || '') === k && (!r.booking_no || String(r.booking_no) === String(o.no))) return { id, rec: r };
  return null;
}
// one booking's row (also shown inside the notice, 19/11)
function bkOutRow(u, o, i, D) {
  const can = bkOutCanGone(u.br), F = S.bkOut && S.bkOut.id === u.id ? S.bkOut : { sel: {}, pick: {} };
    const fl = (o.flag || o.why === 'ไม่มีใบจองในเว็บ') && !o.res;   // older uploads wrote the no-web case without the flag
    const a = o.atId ? atById(o.atId) : null, auto = fl ? bkOutAuto(o) : null, open = bkOutPending(o, u.br) && a && !a.cancelled;
    const wcx = fl ? bkOutWebCx(o, u.br) : null;
    if (wcx && !(a && !a.cancelled)) return `<div class="py-2 border-t border-line flex flex-wrap gap-x-4 items-center"><span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span style="color:var(--good)">ใบจองในเว็บยกเลิกแล้ว · ไม่ต้องตรวจ</span> <button class="underline text-xs" data-act="at-open" data-id="${esc(wcx.id)}">เปิด</button></div>`;
    const dv = fl && !auto ? bkOutDelivered(o) : null;
    if (fl && !auto && !dv && bkOutBack(o)) return `<div class="py-2 border-t border-line flex flex-wrap gap-x-4 items-center"><span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span style="color:var(--good)">กลับมาอยู่ใน IDS แล้ว (ไฟล์ Booking รอบหลังมีใบจองนี้)</span><span class="text-xs text-muted line-through">${esc(o.why)}</span>${a ? `<button class="underline text-xs" data-act="at-open" data-id="${esc(a.id)}">เปิด</button>` : ''}</div>`;
    const al = fl && !auto && !dv ? bkOutAlloc(o) : null;
    if (al) return `<div class="py-2 border-t border-line flex flex-wrap gap-x-4 items-center"><span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span style="color:var(--good)">IDS จัดสรรรถแล้ว · <span class="code">${esc(al.vin)}</span> ${a && a.logVin === al.vin ? `(รถออกจาก Stock IDS ${a.logOut && a.logOut.d ? fmtD(a.logOut.d) : ''} น่าจะออกใบกำกับแล้ว · รอ DL)` : '(ใบจองย้ายไปอยู่ในไฟล์ Stock)'}</span>${a ? `<button class="underline text-xs" data-act="at-open" data-id="${esc(a.id)}">เปิด</button>` : ''}</div>`;
    if (dv) return `<div class="py-2 border-t border-line flex flex-wrap gap-x-4 items-center"><span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span style="color:var(--good)">ส่งมอบแล้ว${dv.date ? ' ' + fmtD(dv.date) : ''}${dv.inv ? ` (DL ใบกำกับ ${esc(dv.inv)}${dv.byName ? ' · ชื่อลูกค้าตรง เลขใบจองต่างกัน' : ''})` : ''} · หายจากไฟล์ Booking เพราะส่งมอบ ไม่ต้องทำอะไร</span></div>`;
    if (auto) return `<div class="py-2 border-t border-line"><div class="flex flex-wrap gap-x-4 items-center"><span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span class="text-muted">${esc(o.sales || '')}</span>
      <span style="color:var(--good)">ระบบจับคู่กับ IDS ใบใหม่แล้ว: ${esc(auto.no)} · ${esc(auto.cust || '')} · ${specLabel(auto.spec)}</span></div>
      <div class="text-xs text-muted mt-1">ใบจองในเว็บจับคู่กับใบใหม่นี้แล้ว (ส่วนใหญ่ IDS ออกเลขใบจองใหม่) ไม่ต้องยกเลิก <button class="underline" data-act="at-open" data-id="${esc(a.id)}">เปิด</button>
      ${can ? ` · <button class="underline" data-act="bkout-relink" data-id="${esc(u.id)}" data-i="${i}" data-key="${esc(auto.key)}">ยืนยัน (บันทึกเลขใหม่ในใบจองและชีต)</button>` : ''}</div></div>`;
    const head = `<div class="flex flex-wrap gap-x-4 items-center">${can && open ? `<input type="checkbox" class="w-4 h-4" data-bkout="${esc(u.id)}" data-i="${i}" ${F.sel[i] ? 'checked' : ''} aria-label="เลือกใบจอง ${esc(o.no)}">` : ''}
      <span class="code">${esc(o.no)}</span><span>${esc(o.cust || '')}</span><span class="text-muted">${specLabel(o.spec)}</span><span class="text-muted">${esc(o.sales || '')}</span>
      ${o.res ? `<span style="color:var(--good)">ทำแล้ว: ${esc(o.res.text)}</span>${a ? ` <button class="underline text-xs" data-act="at-open" data-id="${esc(a.id)}">เปิด</button>` : ''}<span class="text-xs text-muted">${fmtDT(o.res.at)} ${esc(o.res.role || '')}</span>${can && bkOutHeld(o) && !bkOutDelivered(o) ? ` <button class="text-xs underline" style="color:var(--accent, #2563eb)" data-act="bkout-undo" data-id="${esc(u.id)}" data-i="${i}" title="กลับไปเป็นรายการต้องตรวจ เลือกจับคู่ใบ IDS ใหม่ / ยกเลิก ได้อีกครั้ง">↶ กลับมาจัดการใหม่</button>` : ''}` : `<span style="color:var(--${o.flag ? 'bad' : 'muted'})">${esc(o.why)}</span>`}</div>`;
    if (bkOutPending(o, u.br) && !a && bkOutCanGone(u.br)) return `<div class="py-2 border-t border-line">${head}<div class="mt-1 flex flex-wrap gap-2 items-center"><span class="text-xs text-muted">ตรวจใน DL แล้ว ไม่พบ (ทั้งเลขใบจองและชื่อลูกค้า) · ตรวจใน IDS แล้วเลือก: ยังจองอยู่ = กลับเข้าคิว · ยกเลิก / ไม่มีแล้ว = ปิดใบนี้ (ไม่นับคิว)</span>
      <button class="btn btn-ghost btn-sm" data-act="bkout-gone" data-id="${esc(u.id)}" data-i="${i}" data-v="still">ยังจองอยู่ (ไฟล์ไม่ครบ)</button>
      <button class="btn btn-red btn-sm" data-act="bkout-gone" data-id="${esc(u.id)}" data-i="${i}" data-v="closed">ยกเลิก / ไม่มีแล้ว</button></div></div>`;
    if (bkOutPending(o, u.br) && !a) return `<div class="py-1">${head}<div class="text-xs mt-1" style="color:var(--warn)">ตรวจใน DL แล้ว ไม่พบ · ให้แอดมินสาขา ${esc(u.br)} หรือ${esc(mgrNameOf(u.br) || 'ผู้จัดการสาขา')} ดูใน IDS แล้วกด "ยังจองอยู่" หรือ "ยกเลิก / ไม่มีแล้ว"</div></div>`;
    if (!open || !can) return `<div class="py-1">${head}</div>`;
    const sug = bkCands(a, D, false), all = bkCands(a, D, true), pick = F.pick[i] || '';
    const opt = b => `${b.no} · ${b.cust} · ${specLabelText(specKey(b.model, b.grade, b.color))} · ${b.sales || ''} · ${fmtD(b.date)}`;
    return `<div class="py-2 border-t border-line">${head}
      <div class="text-xs text-muted mt-1">ใบจองในเว็บ: ${esc(a.cust)} · ${esc(a.sales || '')} · จอง ${fmtD(a.date)} <button class="underline" data-act="at-open" data-id="${esc(a.id)}">เปิด</button></div>
      ${sug.length ? `<div class="mt-1 flex flex-wrap gap-2 items-center"><span class="text-xs">ระบบเดาว่าเปลี่ยนเป็น:</span>${sug.map(b => `<button class="btn btn-ghost btn-sm" data-act="bkout-relink" data-id="${esc(u.id)}" data-i="${i}" data-key="${esc(b.key)}" title="เปลี่ยนใบจองในเว็บให้เป็นใบนี้">${esc(b.no)} · ${esc(b.cust)} · ${esc(b.color || '')}</button>`).join('')}</div>` : '<div class="text-xs text-muted mt-1">ไม่พบใบ IDS ใหม่ที่เซลล์ สาขา และรุ่นเดียวกัน</div>'}
      ${bkOutCarHint(o)}
      <div class="mt-1 flex flex-wrap gap-2 items-end">${all.length ? `<div class="field"><label class="text-xs" for="bko-${i}">หรือเลือกจับคู่เอง (ใบ IDS ที่ยังไม่มีฟอร์ม ทุกสาขา)</label><select id="bko-${i}" data-bkoutpick="${esc(u.id)}" data-i="${i}"><option value="">–</option>${all.map(b => `<option value="${esc(b.key)}" ${pick === b.key ? 'selected' : ''}>${esc(opt(b))}</option>`).join('')}</select></div>
        <button class="btn btn-dark btn-sm" data-act="bkout-relink" data-id="${esc(u.id)}" data-i="${i}" data-key="${esc(pick)}" ${pick ? '' : 'disabled'}>แก้ไขใบจองเป็นใบนี้</button>` : `<div class="text-xs text-muted w-full">ไม่มีใบ IDS ที่ยังไม่มีฟอร์มให้จับคู่ (ใบจองใน IDS ตอนนี้มีฟอร์มครบแล้ว) · ถ้าเปลี่ยนใบจอง รอให้ใบใหม่เข้า IDS ก่อน</div>`}
        <button class="btn btn-red btn-sm" data-act="bkout-cancel" data-id="${esc(u.id)}" data-i="${i}">ยกเลิกใบจอง</button>
        <button class="btn btn-ghost btn-sm" data-act="bkout-keep" data-id="${esc(u.id)}" data-i="${i}" title="ใบจองและรถยังอยู่ในเว็บ ยังไม่จับคู่กับใบ IDS ใหม่ รอกรอกฟอร์ม">ยังเก็บ · ไม่ match รอกรอกฟอร์ม</button>
        <button class="btn btn-ghost btn-sm" data-act="bkout-wait" data-id="${esc(u.id)}" data-i="${i}" title="ใบจองยังอยู่ในเว็บ ไม่ยกเลิก รอไฟล์ DL รอบหน้า">แจ้งขายแล้ว รออัปเดต DL</button></div></div>`;
}
function bkOutList(u, D) {
  const can = bkOutCanGone(u.br), F = S.bkOut && S.bkOut.id === u.id ? S.bkOut : { sel: {}, pick: {} };
  const todo = (u.out || []).filter(o => bkOutPending(o, u.br));
  const row = (o, i) => bkOutRow(u, o, i, D);
  const sel = todo.filter(o => F.sel[(u.out || []).indexOf(o)]).length;
  const bar = can && todo.length ? `<div class="p-3 rounded-lg mb-2" style="background:var(--warn-soft)">
      <div class="font-medium mb-1">ใบจองที่หายจาก IDS ${todo.length} ใบ · เลือกแล้ว ${sel}</div>
      <div class="flex flex-wrap gap-2 items-end"><button class="btn btn-ghost btn-sm" data-act="bkout-all" data-id="${esc(u.id)}" data-v="1">เลือกทั้งหมด</button><button class="btn btn-ghost btn-sm" data-act="bkout-all" data-id="${esc(u.id)}" data-v="">ไม่เลือกเลย</button>
        <div class="field"><label for="bko-note" class="text-xs">เหตุผล / หมายเหตุ</label><input id="bko-note" data-bkoutnote="${esc(u.id)}" value="${esc(F.note || '')}" placeholder="เช่น ลูกค้าไม่ซื้อแล้ว"></div>
        <button class="btn btn-red btn-sm" data-act="bkout-cancel-sel" data-id="${esc(u.id)}" ${sel && !F.busy ? '' : 'disabled'}>ยกเลิกที่เลือก (${sel})</button>
        <button class="btn btn-ghost btn-sm" data-act="bkout-wait-sel" data-id="${esc(u.id)}" ${sel && !F.busy ? '' : 'disabled'}>แจ้งขายแล้ว รออัปเดต DL (${sel})</button>
        <button class="btn btn-ghost btn-sm" data-act="bkout-other-sel" data-id="${esc(u.id)}" ${sel && !F.busy ? '' : 'disabled'}>อื่น ๆ (ใส่หมายเหตุ)</button></div>
      <p class="text-xs text-muted mt-1">ยกเลิก = ยกเลิกใบจองในเว็บทันที ปล่อยล็อก และใส่ "ยกเลิก" ในชีตคำตอบฟอร์ม · แก้ไขใบจอง = เปลี่ยนชื่อลูกค้า เลขที่ใบจอง และรุ่นตาม IDS ใบใหม่ (ทั้งเว็บและชีต) · แจ้งขายแล้ว รออัปเดต DL = ใบจองยังอยู่ ไม่ยกเลิก (IDS ตัดใบจองออกเพราะออกใบกำกับแล้ว) พอ DL รอบหน้ามีใบกำกับ ระบบขึ้นว่าส่งมอบ/ขายแล้วให้เอง</p></div>` : '';
  return `<div class="mt-2 text-sm flex flex-col">${bar}${(u.out || []).map(row).join('')}</div>`;
}
function bkOutState(id) { if (!S.bkOut || S.bkOut.id !== id) S.bkOut = { id, sel: {}, pick: {}, note: '' }; return S.bkOut; }
// the car this booking held (from the stored Booking table or the web booking) is also on another booking: then the car does not stay with this one
function bkOutVinDup(o) {
  const D = derive(), a = o && o.atId ? atById(o.atId) : null, old = D.X.bookings.find(b => String(b.no) === String(o.no));
  const vin = (old && old.vin) || (a && !a.cancelled ? atVin(a) : null); if (!vin) return null;
  const oth = D.idsB.find(b => b.vin === vin && String(b.no) !== String(o.no) && b.match !== 'cancel');
  if (oth) return { vin, with: `ใบจอง IDS ${oth.no} ${oth.cust || ''}` };
  const w = D.at.find(x => !x.cancelled && x.id !== (a && a.id) && atVin(x) === vin);
  if (w) return { vin, with: `ใบจองในเว็บของ ${w.cust}` };
  const car = D.cars.get(vin); if (car && car.bkno && String(car.bkno) !== String(o.no)) return { vin, with: `ใบจอง ${car.bkno} ${car.cust || ''}` };
  return null;
}
// keep / "sold, waiting for DL": the booking stays; a car that is on another booking too is taken off this one
async function bkOutHold(id, idxs, text) {
  const u = S.uploads.get(id); if (!u) return false;
  const dups = idxs.map(i => ({ i, o: u.out[i], d: bkOutVinDup(u.out[i]) })).filter(x => x.d);
  if (dups.length && !confirm(`VIN ซ้ำกับคันอื่น ${dups.length} ใบ:\n${dups.slice(0, 5).map(x => `${x.o.no} · ${x.d.vin} อยู่กับ ${x.d.with}`).join('\n')}\n\nถอนรถออกจากใบจองเหล่านี้ (ใบจองยังเก็บไว้) ตกลงไหม`)) return false;
  for (const x of dups) { const a = x.o.atId ? atById(x.o.atId) : null; if (a && atVin(a) === x.d.vin) { await saveFlow(a, { flow: { assign: null } }, `ถอนรถ ${x.d.vin} ออกจากใบจอง (VIN ซ้ำกับ ${x.d.with})`); await releaseFor(a, `VIN ซ้ำกับ ${x.d.with}`); } }
  const note = dups.length ? ` · ถอนรถออก ${dups.length} ใบ (VIN ซ้ำ)` : '';
  return bkOutMark(id, idxs, text + note);
}
async function bkOutMark(id, idxs, text) {
  const u = await claimFresh('uploads', id, () => true); if (!u) return false;
  const res = { text, ...actor() };
  u.out = (u.out || []).map((o, i) => idxs.includes(i) ? { ...o, res } : o);
  return write('uploads', id, u);
}
async function bkOutCancel(id, idxs) {
  const u0 = S.uploads.get(id); if (!u0 || !bkOutCanGone(u0.br)) return;
  const F = bkOutState(id), note = (F.note || '').trim() || 'ยกเลิกใน IDS';
  F.busy = true; render();
  let n = 0, sheetBad = 0; const done = [];
  try {
    for (const i of idxs) {
      const o = u0.out[i], a = o && o.atId ? atById(o.atId) : null; if (!a || a.cancelled || !bkOutPending(o)) continue;
      const r = await saveBk(a.id, 'ยกเลิกใบจอง (หายจาก IDS)', note, x => {
        x.status = 'cancelled'; x.cancelled_at = new Date().toISOString();
        x.cancel = { reason: 'ยกเลิกใน IDS', note, refund: null, ...actor() }; x.change = null;
      });
      if (!r) continue;
      await releaseFor(a, 'ใบจองยกเลิก (หายจาก IDS)');   // the sheet's ยกเลิก column is set by saveBk
      n++; done.push(i);
    }
    if (done.length) await bkOutMark(id, done, `ยกเลิกใบจองแล้ว · ${note}`);
  } finally { F.busy = false; }
  F.sel = {}; toast(`ยกเลิกแล้ว ${n} ใบ · เปิดใบจองเพื่อเลือกเรื่องเงินมัดจำ (คืน / ริบ) และทำเอกสารคืนเงิน${sheetBad ? ` · แก้ชีตไม่ได้ ${sheetBad} ใบ` : ''}`, sheetBad ? 'bad' : 'good'); render();
}
Object.assign(ACTIONS, {
  'bkout-all'(el) { const F = bkOutState(el.dataset.id), u = S.uploads.get(el.dataset.id); F.sel = {}; if (el.dataset.v && u) (u.out || []).forEach((o, i) => { if (bkOutPending(o)) F.sel[i] = true; }); render(); },
  async 'bkout-cancel'(el) { const o = (S.uploads.get(el.dataset.id) || {}).out?.[Number(el.dataset.i)]; if (!o || !confirm(`ยกเลิกใบจอง ${o.cust || ''} (${o.no}) ในเว็บทันที?`)) return; await bkOutCancel(el.dataset.id, [Number(el.dataset.i)]); },
  async 'bkout-cancel-sel'(el) { const F = bkOutState(el.dataset.id), u = S.uploads.get(el.dataset.id), idxs = Object.keys(F.sel).filter(k => F.sel[k] && u && bkOutPending(u.out[Number(k)])).map(Number); if (!idxs.length || !confirm(`ยกเลิกใบจองที่เลือก ${idxs.length} ใบในเว็บทันที?`)) return; await bkOutCancel(el.dataset.id, idxs); },
  // an IDS booking gone from the file with no web form (10/11): still booked (the file was incomplete) or gone for good
  async 'bkout-gone'(el) {
    const u = S.uploads.get(el.dataset.id), i = Number(el.dataset.i); if (!u || !bkOutCanGone(u.br) || !bkOutPending(u.out[i], u.br)) return;
    const still = el.dataset.v === 'still';
    if (await bkOutMark(el.dataset.id, [i], still ? 'ยังจองอยู่ (ไฟล์ IDS ไม่ครบ)' : 'ยกเลิก / ไม่มีใบจองนี้แล้ว')) {
      const cur = S.uploads.get(el.dataset.id); if (cur && cur.out[i] && cur.out[i].res) { cur.out[i].res.still = still; await write('uploads', el.dataset.id, cur); }
      toast(still ? 'บันทึกแล้ว: ยังจองอยู่' : 'บันทึกแล้ว: ปิดใบจองนี้'); render();
    }
  },
  async 'bkout-keep'(el) {
    const u = S.uploads.get(el.dataset.id), i = Number(el.dataset.i); if (!u || !bkOutCanGone(u.br) || !bkOutPending(u.out[i])) return;
    if (await bkOutHold(el.dataset.id, [i], 'ยังเก็บใบจองไว้ ไม่ match รอกรอกฟอร์ม (รถยังผูกอยู่)')) { toast('บันทึกแล้ว: ยังเก็บใบจองไว้ รถไม่ถูกปล่อย'); render(); }
  },
  // 18/11: a booking put on hold (รอ DL / ยังเก็บ) can come back to be matched to a new IDS booking or cancelled
  async 'bkout-undo'(el) {
    const id = el.dataset.id, i = Number(el.dataset.i), u0 = S.uploads.get(id); if (!u0 || !bkOutCanGone(u0.br) || !bkOutHeld(u0.out[i])) return;
    const u = await claimFresh('uploads', id, () => true); if (!u || !u.out[i]) return;
    const prev = u.out[i].res; const o = { ...u.out[i] }; delete o.res; o.undone = [...(o.undone || []), { text: prev && prev.text, ...actor() }]; u.out[i] = o;
    if (await write('uploads', id, u)) { toast('กลับมาเป็นรายการต้องตรวจแล้ว · เลือกจับคู่ / ยกเลิกได้'); render(); }
  },
  async 'bkout-wait'(el) {
    const u = S.uploads.get(el.dataset.id), i = Number(el.dataset.i); if (!u || !bkOutCanGone(u.br) || !bkOutPending(u.out[i])) return;
    if (await bkOutHold(el.dataset.id, [i], 'แจ้งขายแล้ว รออัปเดต DL')) { toast('บันทึกแล้ว: แจ้งขายแล้ว รออัปเดต DL (ใบจองยังอยู่)'); render(); }
  },
  async 'bkout-wait-sel'(el) {
    const F = bkOutState(el.dataset.id), u = S.uploads.get(el.dataset.id), idxs = Object.keys(F.sel).filter(k => F.sel[k] && u && bkOutPending(u.out[Number(k)])).map(Number);
    if (!idxs.length || !bkOutCanGone(u.br)) return;
    if (await bkOutHold(el.dataset.id, idxs, 'แจ้งขายแล้ว รออัปเดต DL')) { F.sel = {}; toast(`บันทึกแล้ว ${idxs.length} ใบ: แจ้งขายแล้ว รออัปเดต DL`); render(); }
  },
  async 'bkout-other-sel'(el) {
    const F = bkOutState(el.dataset.id), u = S.uploads.get(el.dataset.id), idxs = Object.keys(F.sel).filter(k => F.sel[k] && u && bkOutPending(u.out[Number(k)])).map(Number), note = (F.note || '').trim();
    if (!idxs.length) return; if (!note) { toast('ใส่หมายเหตุก่อน', 'bad'); $('#bko-note')?.focus(); return; }
    if (await bkOutMark(el.dataset.id, idxs, `อื่น ๆ: ${note}`)) { F.sel = {}; toast(`บันทึกแล้ว ${idxs.length} ใบ`); render(); }
  },
  async 'bkout-relink'(el) {
    const u = S.uploads.get(el.dataset.id), i = Number(el.dataset.i), o = u && u.out[i], key = el.dataset.key; if (!o || !key || !bkOutCanGone(u.br)) return;
    const D = derive(), a = atById(o.atId), b = D.idsOnly.find(x => x.key === key) || D.idsB.find(x => x.key === key); if (!a || !b) { toast('ไม่พบใบจองนี้แล้ว', 'bad'); return; }
    if (!confirm(`เปลี่ยนใบจองในเว็บ ${a.cust} → ${b.cust} (IDS ${b.no} ${b.model} ${b.color || ''})?`)) return;
    const res = await bkTakeIds(a, { key: b.key, name: b.cust, model: b.model, grade: b.grade, color: b.color, no: b.no }, 'แก้ไขใบจองตาม IDS ใบใหม่', true);
    if (!res) return;
    await bkOutMark(el.dataset.id, [i], `แก้ไขเป็น IDS ${b.no} · ${b.cust}`);
    toast(`แก้ไขแล้ว${res.ch.length ? ': ' + res.ch.join(' · ') : ''}${bkSheetMsg(res.st)}`, res.st === 'error' ? 'bad' : 'good'); render();
  }
});
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.dataset) return;
  if (t.dataset.bkout) { const F = bkOutState(t.dataset.bkout); F.sel[Number(t.dataset.i)] = t.checked; render(); return; }
  if (t.dataset.bkoutpick) { const F = bkOutState(t.dataset.bkoutpick); F.pick[Number(t.dataset.i)] = t.value; render(); }
});
document.addEventListener('input', ev => { const t = ev.target; if (t && t.dataset && t.dataset.bkoutnote) bkOutState(t.dataset.bkoutnote).note = t.value; });

// an IDS booking with no web form gone from the file: the branch manager or the admin of that branch answers (12/11)
function bkOutCanGone(br) { return perms().write && (canApproveBr(br) || (S.role.role === 'admin' && myBranch() === br)); }
// the booking card: its IDS booking left the IDS file and nobody has said why yet (13/11) – the answer is given on the upload, this says so
function bkOutCardBox(a, D) {
  if (!a || a.cancelled || a.match) return '';
  const ups = [...S.uploads.entries()].map(([id, u]) => u && { id, ...u }).filter(u => u && u.src === 'booking' && Array.isArray(u.out)).sort((x, y) => String(y.at || '').localeCompare(String(x.at || '')));
  for (const u of ups) {
    const o = u.out.find(x => x && x.atId === a.id); if (!o) continue;
    if (!bkOutPending(o, u.br)) return '';
    const sp = String(o.spec || '').split('|'), diff = o.spec && specKey(a.model, a.grade, a.color) !== o.spec;
    return `<section class="mb-4 p-3 rounded-lg" style="border:1.5px solid var(--warn)"><h3 class="font-head font-semibold" style="color:var(--warn)">ใบจอง IDS ที่เคยจับคู่หายจาก IDS · ต้องตรวจ</h3>
      <div class="text-sm mt-1">ใบจอง IDS <span class="code">${esc(o.no || '')}</span> (${esc(u.br)}) ไม่อยู่ในไฟล์ Booking ที่อัปโหลด ${fmtD(u.at)} · ไม่พบใน DL · ยังไม่มีใบ IDS ใหม่ที่ระบบจับให้ได้</div>
      ${diff ? `<div class="text-xs text-muted">IDS เดิมเป็น ${esc(specLabelText(o.spec))} · ฟอร์มเป็น ${esc(specLabelText(specKey(a.model, a.grade, a.color)))}</div>` : ''}
      <div class="text-xs text-muted mt-1">ตรวจใน IDS ว่า: ออกเลขใบจองใหม่ (ชื่อ / สีเปลี่ยน) → "แก้ไขใบจองเป็นใบนี้" · ลูกค้ายกเลิก → "ยกเลิกใบจอง" · ขายแล้วรอ DL → "แจ้งขายแล้ว รออัปเดต DL"</div>
      <button class="btn btn-dark btn-sm mt-2" data-act="bkout-goto" data-id="${esc(u.id)}" data-q="${esc(o.no || '')}">ไปเลือกเหตุผลที่รายการนี้</button></section>`;
  }
  return '';
}
// 19/11: lands on that booking's row (scrolled to and highlighted), not just the upload
Object.assign(ACTIONS, { 'bkout-goto'(el) { navPush(); S.modal = null; S.view = 'upload'; S.filters.uplOpen = el.dataset.id; { const u = S.uploads.get(el.dataset.id); if (S.br && u && u.br !== S.br) S.br = null; } setHash(); render(); bkOutFocus(el.dataset.q); } });
function bkOutFocus(no) {
  no = String(no || '').replace(/\D/g, ''); if (!no) return;
  let n = 0; const go = () => {
    const c = [...document.querySelectorAll('.code')].find(x => x.textContent.replace(/\D/g, '') === no), row = c && (c.closest('.py-2') || c.parentElement);
    if (!row) { if (++n < 40) setTimeout(go, 150); return; }
    row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('bko-hl'); setTimeout(() => row.classList.remove('bko-hl'), 4000);
  }; setTimeout(go, 80);
}

// the car IDS allocated to this booking, from the car history: left the stock = most likely invoiced / sold (18/11)
function bkOutCarHint(o) {
  const no = String(o.no || '').replace(/\D/g, ''); if (!no) return '';
  for (const [id, d] of S.ids) if (id.startsWith('carlog_') && d && d.cars) for (const [vin, e] of Object.entries(d.cars)) {
    if (!(e.al || []).some(x => String(x.no || '').replace(/\D/g, '') === no)) continue;
    return e.out ? `<div class="text-xs mt-1" style="color:var(--warn)">รถที่ IDS จัดให้ใบนี้ <span class="code">${esc(vin)}</span> ออกจากสต็อกแล้ว ${fmtD(e.out.d)} (${esc(e.out.why || '')}) · น่าจะขายแล้ว กด "แจ้งขายแล้ว รออัปเดต DL"</div>`
      : `<div class="text-xs mt-1 text-muted">รถที่ IDS จัดให้ใบนี้ <span class="code">${esc(vin)}</span> ยังอยู่ในสต็อก</div>`;
  }
  return '';
}
function bkOutHeld(o) { const t = (o && o.res && o.res.text) || ''; return /^แจ้งขายแล้ว รออัปเดต DL|^ยังเก็บใบจองไว้/.test(t); }
// the latest Booking upload that lost this web booking's IDS booking (18/11)
function bkOutOf(a) {
  if (!a) return null; let best = null;
  for (const [id, u0] of S.uploads) { if (!u0 || u0.src !== 'booking' || !Array.isArray(u0.out)) continue; const o = u0.out.find(x => x && x.atId === a.id); if (o && (!best || String(u0.at || '') > String(best.u.at || ''))) best = { u: { id, ...u0 }, o }; }   // the id is the map key (19/11 fix)
  return best;
}
