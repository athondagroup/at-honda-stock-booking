// ------------------------------------------------------------------ Choose what to take from a table (ตกลง 18/12)
// "เลือกรายการเอง": the table is compared with what the web holds, row by row, and every difference is listed in groups:
// new rows, rows with changed cells (old → new), cars that moved between branches, cars found in two branches, rows the
// table no longer has, and rows that look older than the web (already invoiced / delivered). Only the ticked ones are saved;
// the rest of the web's data stays as it is. A Google Sheet tab starts in this mode (a sheet copy can be older than the web).
// Only function declarations / ACTIONS here: the first render runs before this part of the file.
const USEL_F = {
  stock: [['bkno', 'เลขใบจอง'], ['bknote', 'ข้อความช่องใบจอง'], ['cust', 'ลูกค้า'], ['ref', 'Ref'], ['alloc', 'วันจัดสรร'], ['bkdate', 'วันใบสั่งจอง'], ['consign', 'ฝากศูนย์'], ['stockin', 'Stock In'], ['prod', 'วันผลิต'], ['model', 'รุ่น'], ['grade', 'เกรด'], ['color', 'สี'], ['mcode', 'Model code'], ['engine', 'เลขเครื่อง'], ['sold', 'แจ้งขาย']],
  booking: [['date', 'วันจอง'], ['cust', 'ลูกค้า'], ['sales', 'เซลล์'], ['ids', 'สถานะ IDS'], ['vin', 'VIN'], ['ref', 'Ref'], ['model', 'รุ่น'], ['grade', 'เกรด'], ['color', 'สี'], ['alloc', 'วันจัดสรร'], ['est', 'กำหนดรับ']],
  quota: [['m', 'เดือนส่ง'], ['week', 'สัปดาห์'], ['vin', 'VIN'], ['vnote', 'ข้อความช่อง VIN'], ['model', 'รุ่น'], ['grade', 'เกรด'], ['color', 'สี'], ['dstock', 'Dealer Stock in'], ['ndc', 'NDC Out'], ['otype', 'Order type']]
};
const USEL_G = { move: ['ย้ายสาขา', 'neutral'], dup: ['พบซ้ำ 2 สาขา', 'bad'], new: ['เข้าใหม่', 'good'], add: ['ชีตเพิ่มข้อมูลที่เว็บยังไม่มี', 'good'], chg: ['ชีตลบ/เปลี่ยนค่าที่เว็บมีแล้ว', 'neutral'], stale: ['ข้อมูลในตารางเก่ากว่าเว็บ', 'warn'], out: ['หายจากตาราง', 'warn'] };
const USEL_ORDER = ['dup', 'move', 'add', 'new', 'chg', 'stale', 'out'];
function uselOn(r) { return !!(r && ['stock', 'booking', 'quota'].includes(r.src) && r.diff && !r.error && !r.block); }
function uselMode(r) { return uselOn(r) && r.mode === 'select'; }
const uselKey = (src, x) => String(src === 'stock' ? x.vin : src === 'booking' ? x.no : x.ref);
const uselN = v => v === null || v === undefined || v === false ? '' : String(v).replace(/\s+/g, ' ').trim();
function uselParts(r) { return r.src === 'quota' ? r.months.map(m => ({ id: idsDocId('quota', r.br, m), m, rows: r.rows.filter(x => x.m === m) })) : [{ id: idsDocId(r.src, r.br), m: null, rows: r.rows }]; }
// every difference between the table and the web, worked out once per table
function uselDiff(r) {
  if (r.usel && r.usel.v === S.dataV) return r.usel;
  // 21/12: rows the web already took out (an upload after the table's date said so): the table is older for them
  const gone = new Map(); if (r.src !== 'quota') [...S.uploads.values()].filter(u => u.src === r.src && u.br === r.br && (u.at || '').slice(0, 10) > (r.asof || '')).sort((p, q) => (p.at || '').localeCompare(q.at || ''))
    .forEach(u => (u.out || []).forEach((o, oi) => { const k = String(r.src === 'stock' ? o.vin : o.no); if (k && !gone.has(k)) gone.set(k, { at: u.at, why: o.why || '', o, uid: u.id }); }));
  const unit = r.src === 'stock' ? 'คัน' : r.src === 'booking' ? 'ใบ' : 'แถว';
  const D = derive(), lockedVins = new Set(r.src === 'stock' ? D.locks.filter(l => l.vin && (l.live || l.status === 'pending')).map(l => l.vin) : []);
  const items = [], F = USEL_F[r.src], outBy = new Map(((r.diff && r.diff.out) || []).map(o => [String(r.src === 'stock' ? o.vin : o.no), o]));
  // a car of this table held by another branch in the web
  const otherStock = new Map(); if (r.src === 'stock') BRS.filter(b => b !== r.br).forEach(b => { const d = S.ids.get(idsDocId('stock', b)); unpack(d).forEach(c => c.vin && otherStock.set(c.vin, { br: b, asof: d.asof || null, c })); });
  for (const part of uselParts(r)) {
    const curDoc = S.ids.get(part.id), cur = new Map(unpack(curDoc).map(x => [uselKey(r.src, x), x])), now = new Map(uplKeepRows(r, part.rows).map(x => [uselKey(r.src, x), x]));
    for (const [k, x] of now) {
      const o = cur.get(k), oth = otherStock.get(k);
      const inv = r.src === 'stock' ? D.invByVin.get(k) : r.src === 'booking' ? D.X.inv.find(i => i.no && String(i.no) === k && !i.company) : null;
      if (!o) {
        if (inv && (inv.ddate || inv.idate)) { items.push({ k, part: part.id, g: 'stale', on: false, row: x, ...uselStaleKind(r, k, null, inv) }); continue; }
        if (oth) { const newer = !!(r.asof && (!oth.asof || r.asof >= oth.asof)); items.push({ k, part: part.id, g: 'move', on: newer, row: x, from: oth.br, why: newer ? `ในเว็บอยู่สาขา ${oth.br} (ข้อมูล ${fmtD(oth.asof)}) · ตารางนี้ใหม่กว่า` : `ตารางนี้เก่ากว่า: เว็บย้ายไปสาขา ${oth.br} แล้ว (ข้อมูล ${fmtD(oth.asof)})` }); continue; }
        const gw = gone.get(k);
        if (gw) { items.push({ k, part: part.id, g: 'stale', on: false, row: x, ...uselStaleKind(r, k, gw, inv) }); continue; }
        items.push({ k, part: part.id, g: 'new', on: !r.older, row: x, why: r.older ? `ตารางเก่ากว่าเว็บ · ตรวจก่อนว่ายังมีอยู่จริง` : '' }); continue;
      }
      if (oth) items.push({ k, part: part.id, g: 'dup', on: false, row: x, from: oth.br, why: `ในเว็บมีทั้งสาขา ${r.br} และ ${oth.br} · ติ๊ก = เก็บไว้ที่ ${r.br} และเอาออกจาก ${oth.br}` });
      const fs = F.filter(([f]) => uselN(o[f]) !== uselN(x[f]) && !(uselN(x[f]) === '' && f !== 'bkno' && f !== 'cust' && f !== 'vin' && f !== 'vnote' && f !== 'bknote')).map(([f, l]) => [l, o[f], x[f], f]);
      if (fs.length) {
        // 21/12: the sheet only fills cells the web has empty (VIN matched, booking no., a name typed in the booking cell): newer than the web, always ticked
        const addOnly = fs.every(([, a, b]) => uselN(a) === '' && uselN(b) !== '');
        const lockTag = r.src === 'stock' && uselN(x.bknote || x.bkno) && !uselN(o.bknote || o.bkno) && !lockedVins.has(k);
        items.push({ k, part: part.id, g: addOnly ? 'add' : 'chg', on: addOnly ? true : !r.older, row: x, old: o, fields: fs, lockTag });
      }
    }
    for (const [k, o] of cur) if (!now.has(k)) { const w = outBy.get(k); items.push({ k, part: part.id, g: 'out', on: false, row: o, why: r.older && !(w && !w.flag) ? `รายการใหม่หลังวันที่ของตาราง (${fmtD(r.asof)}) · ติ๊ก = เอาออกจากเว็บ` : w ? w.why : r.src === 'quota' ? 'ไม่อยู่ในตารางเดือนนี้' : 'ไม่อยู่ในตาราง', flag: !r.older && !!(w && w.flag) }); }
  }
  const prevN = r.diff ? r.diff.prevN : 0, warn = [];
  const webAsof = uselParts(r).map(p => (S.ids.get(p.id) || {}).asof).filter(Boolean).sort().pop() || null;
  const big = r.older ? `ตารางนี้เก่ากว่าเว็บ (ตาราง ณ ${fmtD(r.asof)} · เว็บมีข้อมูล ณ ${fmtD(webAsof)}) · ไม่แนะนำให้นำเข้าทั้งตาราง · ติ๊กไว้ให้เฉพาะ "ชีตเพิ่มข้อมูลที่เว็บยังไม่มี"` : '';
  if (!r.older && prevN > 5 && r.rows.length < prevN * 0.7) warn.push(`ตารางมี ${r.rows.length} แถว แต่เว็บมี ${prevN} แถว · ตรวจว่าวาง/ดึงมาครบทุกแถว (แถวแรกหรือแถวสุดท้ายอาจหาย)`);
  const lost = items.filter(x => x.g === 'out' && x.flag).length;
  if (lost) warn.push(`มี ${lost} ${unit}หายจากตารางโดยไม่รู้ว่าไปไหน · ถ้าวางจาก Excel ให้ตรวจว่าเลือกครบตั้งแต่แถวแรก`);
  const stale = items.filter(x => x.g === 'stale' || (x.g === 'move' && !x.on)).length;
  if (stale && !r.older) warn.push(`มี ${stale} รายการที่ตารางเก่ากว่าเว็บ (ส่งมอบ/ย้ายสาขาไปแล้ว) · ไม่ได้ติ๊กไว้ให้`);
  const prevOn = r.usel ? new Map(r.usel.items.map(x => [x.g + '|' + x.k, x.on])) : null;
  if (prevOn) items.forEach(x => { const p = prevOn.get(x.g + '|' + x.k); if (p !== undefined) x.on = p; });
  r.usel = { v: S.dataV, items, warn, big };
  return r.usel;
}
// 21/12: why the web already has this row out, by what the web knows now: delivered, invoiced, car allocated, cancelled,
// new booking number, moved, sold to a dealer, or still unchecked (with the upload to check it on)
const USEL_SUB = { deliv: ['ส่งมอบแล้ว', 'good'], inv: ['ออกใบกำกับแล้ว · รอส่งมอบ', 'good'], alloc: ['จัดสรรรถแล้ว', 'good'], cancel: ['ยกเลิกใบจอง', 'muted'], renum: ['เปลี่ยนเลขใบจอง', 'neutral'],
  moved: ['ย้ายสาขา', 'neutral'], dealer: ['ขาย/แลกดีลเลอร์', 'neutral'], done: ['ตรวจแล้ว', 'neutral'], open: ['ยังไม่ได้ตรวจ', 'warn'] };
function uselStaleKind(r, k, gw, inv) {
  const out = (sub, why, extra) => ({ sub, why, ...(extra || {}) }), gd = gw ? `เว็บเอาออกแล้ว ${fmtD(String(gw.at).slice(0, 10))}` : '';
  const iv = inv || (r.src === 'booking' ? derive().X.inv.find(i => i.no && String(i.no) === k && !i.company) : r.src === 'stock' ? derive().invByVin.get(k) : null);
  if (iv && iv.ddate) return out('deliv', `ส่งมอบแล้ว ${fmtD(iv.ddate)} · ใบกำกับ ${iv.inv || ''}${iv.cust ? ' · ' + iv.cust : ''}`);
  if (iv && iv.idate) return out('inv', `ออกใบกำกับแล้ว ${fmtD(iv.idate)} · ใบกำกับ ${iv.inv || ''} · รอส่งมอบ`);
  const o = gw && gw.o;
  if (r.src === 'booking' && o) {
    const d = typeof bkOutDelivered === 'function' ? bkOutDelivered(o) : null; if (d) return out('deliv', `ส่งมอบแล้ว${d.date ? ' ' + fmtD(d.date) : ''}${d.inv ? ' · ใบกำกับ ' + d.inv : ''}${d.byName ? ' (ชื่อลูกค้าเดียวกันใน DL)' : ''}`);
    const al = typeof bkOutAlloc === 'function' ? bkOutAlloc(o) : null; if (al) return out('alloc', `จัดสรรรถแล้ว · ${al.vin}${al.br ? ' (' + al.br + ')' : ''}`);
    const nn = typeof bkOutAuto === 'function' ? bkOutAuto(o) : null; if (nn) return out('renum', `IDS ออกเลขใหม่ ${nn.no || ''} ให้ลูกค้าคนเดิม · ${gd}`);
    const cx = typeof bkOutWebCx === 'function' ? bkOutWebCx(o, r.br) : null; if (cx) return out('cancel', `ใบจองในเว็บยกเลิกแล้ว · ${gd}`);
    if (o.res) return out(/ยกเลิก|ปิด/.test(o.res.text || '') ? 'cancel' : 'done', `${o.res.text}${o.res.at ? ' · ' + fmtD(String(o.res.at).slice(0, 10)) : ''} · ${gd}`);
    return out('open', `หายจาก IDS · ยังไม่ได้ตรวจว่ายกเลิกหรือเปลี่ยนใบจอง · ${gd}`, { uid: gw.uid });
  }
  if (gw) {
    const w = gw.why || '';
    if (/^ย้ายไปสาขา|^โอนให้สาขา/.test(w)) return out('moved', `${w} · ${gd}`);
    if (/ดีลเลอร์/.test(w)) return out('dealer', `${w} · ${gd}`);
    if (o && o.res) return out('done', `${o.res.text || 'ตรวจแล้ว'} · ${gd}`);
    if (/^ส่งมอบ/.test(w)) return out('deliv', `${w} · ${gd}`);
    if (/ใบกำกับ/.test(w)) return out('inv', `${w} · ${gd}`);
    return out('open', `${w || 'ไม่พบข้อมูลว่าไปไหน'} · ${gd}`, { uid: gw.uid });
  }
  return out('open', 'ตารางเก่ากว่าเว็บ');
}
function uselCount(r) { const u = uselDiff(r); return { on: u.items.filter(x => x.on).length, all: u.items.length }; }
function uselCell(r, i) {
  if (!uselOn(r)) return '';
  const sel = uselMode(r), u = sel ? uselDiff(r) : null, c = sel ? uselCount(r) : null;
  return `<div class="mt-1 p-2 rounded" style="background:var(--surface-2)">
    <label class="flex items-center gap-1"><input type="checkbox" data-act="usel-mode" data-i="${i}" ${sel ? 'checked' : ''}> <b>เลือกรายการเอง</b> <span class="text-muted">(ดูทุกจุดที่ต่างจากเว็บ แล้วติ๊กเฉพาะที่จะเอา)</span></label>
    ${sel ? `<div class="mt-1">${USEL_ORDER.map(g => { const xs = u.items.filter(x => x.g === g); return xs.length ? `<span style="margin-right:.75rem;display:inline-block">${USEL_G[g][0]} <b>${xs.filter(x => x.on).length}/${xs.length}</b></span>` : ''; }).join('') || '<span class="text-muted">ไม่มีอะไรต่างจากเว็บ</span>'}</div>
      ${u.big ? `<div class="mt-1 font-semibold" style="color:var(--bad)">${esc(u.big)}</div>` : ''}${u.warn.map(w => `<div class="mt-1" style="color:var(--warn)">${esc(w)}</div>`).join('')}
      <button class="btn btn-dark btn-sm mt-1" data-act="usel-open" data-i="${i}">ดู / เลือกรายการ (${c.on} จาก ${c.all})</button>` : ''}</div>`;
}
function uselVal(v) { const s = uselN(v); return s ? (/^\d{4}-\d{2}-\d{2}$/.test(s) ? fmtD(s) : s === 'true' ? 'ใช่' : s) : '–'; }
function uselModal(m) {
  const r = S.upl.results[m.i]; if (!r || !uselOn(r)) return '<p>ไม่พบตาราง</p>';
  const u = uselDiff(r), unit = r.src === 'stock' ? 'คัน' : r.src === 'booking' ? 'ใบ' : 'แถว', g0 = m.g || '';
  const desc = x => {
    const sp = [x.row.model, gradeShort ? gradeShort(x.row.model, x.row.grade) || x.row.grade : x.row.grade, x.row.color].filter(Boolean).join(' ');
    const who = r.src === 'stock' ? [x.row.bkno || x.row.bknote, x.row.cust].filter(Boolean).join(' · ') : r.src === 'booking' ? [x.row.cust, x.row.sales && salesName(x.row.sales)].filter(Boolean).join(' · ') : [x.row.vin || x.row.vnote, fmtM(x.row.m)].filter(Boolean).join(' · ');
    return `<b class="code">${esc(x.k)}</b> <span class="text-xs text-muted">${esc(sp)}${who ? ' · ' + esc(who) : ''}</span>`;
  };
  const groups = USEL_ORDER.filter(g => u.items.some(x => x.g === g) && (!g0 || g0 === g));
  const body = groups.map(g => { const xs = u.items.map((x, j) => ({ x, j })).filter(y => y.x.g === g), on = xs.filter(y => y.x.on).length;
    const subs = g === 'stale' ? Object.keys(USEL_SUB).map(sb => [sb, xs.filter(y => y.x.sub === sb).length]).filter(([, n]) => n) : [], sub0 = g === 'stale' ? m.sub || '' : '';
    const xs2 = sub0 ? xs.filter(y => y.x.sub === sub0) : xs;
    return `<div class="mb-3"><div class="flex flex-wrap items-center gap-2 py-1 border-b border-line">${chip(USEL_G[g][0], USEL_G[g][1])}<b>${on}/${xs.length}</b>${subs.length > 1 || sub0 ? `<span class="flex flex-wrap gap-1">${subs.map(([sb, n]) => `<button class="btn btn-sm ${sub0 === sb ? 'btn-dark' : 'btn-ghost'}" data-act="usel-sub" data-v="${sub0 === sb ? '' : sb}">${USEL_SUB[sb][0]} ${n}</button>`).join('')}</span>` : ''}<span class="flex-1"></span><button class="btn btn-ghost btn-sm" data-act="usel-all" data-g="${g}" data-v="1">ติ๊กทั้งกลุ่ม</button><button class="btn btn-ghost btn-sm" data-act="usel-all" data-g="${g}" data-v="">เอาออกทั้งกลุ่ม</button></div>
      ${xs2.map(({ x, j }) => `<label class="flex items-start gap-2 py-1.5 border-b border-line text-sm" style="${g === 'dup' ? 'background:var(--bad-soft, var(--warn-soft))' : ''}"><input type="checkbox" class="mt-1" data-act="usel-one" data-j="${j}" ${x.on ? 'checked' : ''}><span class="min-w-0">${x.sub ? chip(USEL_SUB[x.sub][0], USEL_SUB[x.sub][1]) + ' ' : ''}${desc(x)}${g === 'move' ? ` <span class="text-xs">${esc(x.from)} → ${esc(r.br)}</span>` : ''}
        ${x.lockTag ? ` ${chip('ชีตมีล็อก แต่เว็บไม่มี', 'neutral')}` : ''}${x.fields ? `<div class="text-xs mt-0.5">${x.fields.map(([l, a, b]) => `<span style="margin-right:.75rem;display:inline-block">${esc(l)}: <span class="text-muted" style="text-decoration:line-through">${esc(uselVal(a))}</span> → <b>${esc(uselVal(b))}</b></span>`).join('')}</div>` : ''}
        ${x.why ? `<div class="text-xs" style="color:var(--${x.flag || x.sub === 'open' || (g === 'move' && !x.on) ? 'warn' : 'muted'})">${esc(x.why)}${x.uid ? ` · <button class="underline" data-act="usel-goto" data-uid="${esc(x.uid)}">ไปตรวจ</button>` : ''}</div>` : ''}</span></label>`).join('')}</div>`; }).join('');
  const c = uselCount(r);
  return `<h2 class="font-head text-xl font-semibold mb-1">เลือกรายการที่จะนำเข้า</h2>
    <p class="text-sm text-muted mb-2">${SRC_LABEL[r.src]} ${esc(r.br)}${r.months.length ? ' · ' + r.months.map(fmtM).join(', ') : ''} · ${esc(r.file)} / ${esc(r.sheet)} · ข้อมูล ณ ${fmtD(r.asof)} · ติ๊กแล้ว ${c.on} จาก ${c.all} รายการ · ที่ไม่ติ๊ก เว็บใช้ข้อมูลเดิม</p>
    ${u.big ? `<div class="p-2 rounded-lg mb-2 text-sm font-semibold" style="background:var(--bad-soft, var(--warn-soft));color:var(--bad)">${esc(u.big)}</div>` : ''}${u.warn.map(w => `<div class="p-2 rounded-lg mb-2 text-sm" style="background:var(--warn-soft);color:var(--warn)">${esc(w)}</div>`).join('')}
    <div class="flex flex-wrap gap-1 mb-2"><button class="btn btn-sm ${!g0 ? 'btn-red' : 'btn-ghost'}" data-act="usel-g" data-g="">ทั้งหมด ${u.items.length}</button>${USEL_ORDER.filter(g => u.items.some(x => x.g === g)).map(g => `<button class="btn btn-sm ${g0 === g ? 'btn-red' : 'btn-ghost'}" data-act="usel-g" data-g="${g}">${USEL_G[g][0]} ${u.items.filter(x => x.g === g).length}</button>`).join('')}</div>
    <div style="max-height:60vh;overflow:auto">${body || `<p class="text-sm text-muted">ไม่มี${unit}ที่ต่างจากเว็บ</p>`}</div>
    <div class="flex flex-wrap gap-2 mt-3"><button class="btn btn-red" data-act="usel-close">ใช้ที่เลือก (${c.on} รายการ)</button><span class="text-xs text-muted self-center">ยังไม่บันทึก · กด "บันทึก" ในรายการตารางเพื่อบันทึกจริง</span></div>`;
}
// what is saved: the web's rows with the ticked changes applied; the other branch loses a car moved here
function uselRows(r, part) {
  const u = uselDiff(r), m = new Map(unpack(S.ids.get(part.id)).map(x => [uselKey(r.src, x), x]));
  u.items.filter(x => x.on && x.part === part.id).forEach(x => { if (x.g === 'out') m.delete(x.k); else if (x.g === 'chg' || x.g === 'add') { const y = { ...(m.get(x.k) || {}) }; x.fields.forEach(([, , b, f]) => { y[f] = b; }); m.set(x.k, y); } else if (x.g !== 'dup') m.set(x.k, { ...(m.get(x.k) || {}), ...x.row }); });
  return [...m.values()];
}
function uselMoves(r) { return uselDiff(r).items.filter(x => x.on && (x.g === 'move' || x.g === 'dup') && x.from).map(x => ({ vin: x.k, from: x.from })); }
function uselOuts(r) { const on = new Set(uselDiff(r).items.filter(x => x.on && x.g === 'out').map(x => x.k)); return ((r.diff && r.diff.out) || []).filter(o => on.has(String(r.src === 'stock' ? o.vin : o.no))); }
async function uselDropMoved(r, moves) {
  const by = new Map(); moves.forEach(x => { (by.get(x.from) || by.set(x.from, new Set()).get(x.from)).add(x.vin); });
  for (const [b, vins] of by) {
    const id = idsDocId('stock', b), d = S.ids.get(id); if (!d) continue;
    const rows = unpack(d).filter(c => !vins.has(c.vin));
    if (!await write('ids', id, { ...d, n: rows.length, ...pack('stock', rows), ...actor() })) return false;
    await write('uploads', newId('uploads'), { src: 'stock', br: b, m: null, asof: d.asof || null, file: r.file, sheet: r.sheet, n: rows.length, prevN: unpack(d).length,
      out: [...vins].map(v => ({ vin: v, why: `ย้ายไปสาขา ${r.br} (เลือกจากตาราง ${r.br})`, flag: false })), inN: 0, mode: 'select-move', ...actor() });
  }
  return true;
}
Object.assign(ACTIONS, {
  'usel-mode'(el) { const r = S.upl.results[Number(el.dataset.i)]; if (!r) return; r.mode = r.mode === 'select' ? 'full' : 'select'; if (r.mode === 'select' && r.older) r.on = true; render(); },
  'usel-open'(el) { S.modal = { kind: 'usel', i: Number(el.dataset.i), g: '' }; render(); },
  'usel-g'(el) { if (S.modal && S.modal.kind === 'usel') { S.modal.g = el.dataset.g || ''; render(); } },
  'usel-one'(el) { const m = S.modal, r = m && S.upl.results[m.i]; if (!r) return; const x = uselDiff(r).items[Number(el.dataset.j)]; if (x) x.on = !x.on; render(); },
  'usel-all'(el) { const m = S.modal, r = m && S.upl.results[m.i]; if (!r) return; uselDiff(r).items.filter(x => x.g === el.dataset.g).forEach(x => { x.on = !!el.dataset.v; }); render(); },
  'usel-close'() { S.modal = null; render(); },
  'usel-sub'(el) { if (S.modal && S.modal.kind === 'usel') { S.modal.sub = el.dataset.v || ''; render(); } },
  'usel-goto'(el) { S.modal = null; S.filters.uplOpen = el.dataset.uid; S.filters.uplAll = true; render(); }
});
