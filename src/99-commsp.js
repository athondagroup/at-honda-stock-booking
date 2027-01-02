// ---------- เงื่อนไขค่าคอมพิเศษรายคัน (2/1/2570): the executive sets them on the car (vehicles/<vin>.comm_sp); the sale terms and the
// commission round sheet of the booking that gets this car follow them by themselves, the round sheet can still be typed over.
//   { stock: true = STEP STOCK (MG 50% max 3,000, Fn fs%), false = the normal Step ช่อง 1 / ช่อง 2,
//     mg_fin / mg_cash: fixed margin in baht (null = the month's Margin table), fs: Fn % when stock,
//     ot_s1 (ช่อง 1, or STOCK on finance) / ot_s2 / ot_cash: Ontop, no_camp: Honda campaigns and privileges not allowed, hist[] }
// A fixed margin already holds everything from AT, so no Step money is added to it.
// Only function declarations at the top level: the first render runs before this file.
function csGet(vin) { const o = vin ? S.vehicles.get(vin) : null, p = o && o.comm_sp; return p && p.on ? p : null; }
function csFor(a) { return a ? csGet(atVin(a)) : null; }
function csMargin(p, cash) { const v = p && (cash ? p.mg_cash : p.mg_fin); return v === null || v === undefined || v === '' ? null : num(v); }
// what the round sheet starts from; a value typed in the sheet wins (an emptied Ontop / Fn % goes back to the car's)
function csSet(a, set, cash, step) {
  const p = csFor(a); if (!p) return set;
  const r = { ...set }, no = k => r[k] === undefined || r[k] === null || r[k] === '';
  if (!('ch' in set) && p.stock) r.ch = 'ST';
  if (cash && p.stock) r.ch = 'ST';
  if (r.ch === 'ST' && !cash && no('fs') && num(p.fs)) r.fs = num(p.fs);
  if (!r.mg && no('ontop')) { const v = cash ? p.ot_cash : r.ch === 'ST' ? p.ot_s1 : step === '2' ? p.ot_s2 : step === '1' ? p.ot_s1 : null; if (num(v)) r.ontop = num(v); }
  return r;
}
// the margin keyed before this car was given to the booking is still the table's (or the other payment type's): the terms have to be opened and saved once
function csGap(a) {
  const p = csFor(a), d = (a.rec && a.rec.deal) || {};
  return !!(p && d.at && csMargin(p, isCash(a.rec)) !== null && num(d.margin_sp) !== csMargin(p, isCash(a.rec)));
}
function csText(p) {
  const t = [], m = (v, l) => csMargin({ mg_fin: v }, false) !== null ? `Margin ${l} ${money(v)}` : '';
  t.push(p.stock ? `STEP STOCK${num(p.fs) ? ` · Fn ${num(p.fs)}% (ไฟแนนซ์)` : ''}` : 'Step ปกติ (ช่อง 1 / ช่อง 2)');
  t.push([m(p.mg_fin, 'ไฟแนนซ์'), m(p.mg_cash, 'ซื้อสด')].filter(Boolean).join(' · ') || 'Margin ตามตารางปกติ');
  const o = [num(p.ot_s1) ? `${p.stock ? 'ไฟแนนซ์' : 'ช่อง 1'} ${money(p.ot_s1)}` : '', !p.stock && num(p.ot_s2) ? `ช่อง 2 ${money(p.ot_s2)}` : '', num(p.ot_cash) ? `ซื้อสด ${money(p.ot_cash)}` : ''].filter(Boolean);
  if (o.length) t.push('Ontop ' + o.join(' · '));
  if (p.no_camp) t.push('ใช้ดอกเบี้ยนอกตารางเท่านั้น ห้ามใช้แคมเปญ Honda');
  return t;
}
// in the sale terms: everyone on the booking sees what applies
function csTermsNote(x) {
  if (!x.csp) return '';
  return `<div class="mb-3 p-3 rounded-lg text-sm" style="background:var(--warn-soft)"><b>รถคันนี้มีเงื่อนไขค่าคอมพิเศษ</b><br>${csText(x.csp).map(esc).join('<br>')}</div>`;
}
// the box in the car window: the executive edits, managers and admins see it
function csBox(c) {
  if (isSales()) return '';
  const o = S.vehicles.get(c.vin), p = csGet(c.vin), ed = S.role.role === 'exec' && perms().write, vin = esc(c.vin);
  if (!p) return ed ? `<div class="mb-3"><button class="btn btn-ghost btn-sm" data-act="cs-open" data-vin="${vin}">ตั้งเงื่อนไขค่าคอมพิเศษ</button></div>` : '';
  return `<section class="mb-3 border rounded-lg p-3 text-sm" style="border-color:var(--warn)"><div class="flex flex-wrap items-center gap-2 mb-1"><b>เงื่อนไขค่าคอมพิเศษ</b>${ed ? `<button class="btn btn-ghost btn-sm ml-auto" data-act="cs-open" data-vin="${vin}">แก้</button>` : ''}</div>
    ${csText(p).map(esc).join('<br>')}<div class="text-xs text-muted mt-1">ตั้งโดย ${esc(p.role || '')} · ${fmtDT(p.at)}</div></section>`;
}
function csModal(m, D) {
  const c = carAny(m.vin, D) || {}, d = m.d, st = !!d.stock;
  const N = (k, label, ph = '') => `<div class="field min-w-0"><label for="cs-${k}">${label}</label><input id="cs-${k}" type="number" min="0" inputmode="numeric" data-modal="d.${k}" value="${esc(d[k] ?? '')}" placeholder="${ph}"></div>`;
  const B = (v, t) => `<button type="button" class="btn btn-sm ${st === v ? 'btn-dark' : 'btn-ghost'}" data-act="cs-step" data-v="${v}">${t}</button>`;
  return `<div class="flex items-start justify-between gap-3 mb-1"><h2 class="font-head text-xl font-semibold">เงื่อนไขค่าคอมพิเศษ</h2><button class="btn btn-ghost btn-sm" data-act="cs-back">ปิด</button></div>
  <p class="text-sm mb-4"><span class="code font-medium">${esc(m.vin)}</span> ${c.spec ? specLabel(c.spec) : ''}</p>
  <div class="flex flex-col gap-4">
    <div class="field"><label>คิดค่าคอมแบบ</label><div class="flex flex-wrap gap-2">${B(false, 'Step ปกติ (ช่อง 1 / ช่อง 2)')}${B(true, 'STEP STOCK')}</div>
      <p class="text-xs text-muted mt-1">${st ? 'STOCK: นับ STEP / Bonus ตามปกติ · ได้ 50% ของคงเหลือ สูงสุด 3,000 · Fn ตาม % ที่ใส่ (ไฟแนนซ์)' : 'คอม Margin ตามเงื่อนไข Step · ช่อง 1: 20 / 25 / 30% ของคงเหลือรวมช่อง 1 (1–3 / 4–8 / 9 คันขึ้นไป) + Fn 20% · ช่อง 2: 20% ของคงเหลือ สูงสุด 2,000 · ซื้อสดคิดเป็นช่อง 1 (ไม่มี Fn)'}</p></div>
    <div><b class="text-sm">Margin ของรถ (บาท)</b><div class="grid sm:grid-cols-2 gap-3 mt-1">${N('mg_fin', 'ไฟแนนซ์', 'เว้นว่าง = ตามตาราง')}${N('mg_cash', 'ซื้อสด', 'เว้นว่าง = ตามตาราง')}</div>
      <p class="text-xs text-muted mt-1">ใส่ตัวเลข = ใช้ยอดนี้แทน 3% และไม่บวกเงิน Step เพิ่ม</p></div>
    <div><b class="text-sm">Ontop (บาท)</b><div class="grid sm:grid-cols-3 gap-3 mt-1">${st ? N('ot_s1', 'ไฟแนนซ์') : N('ot_s1', 'ไฟแนนซ์ ช่อง 1') + N('ot_s2', 'ไฟแนนซ์ ช่อง 2')}${N('ot_cash', 'ซื้อสด')}${st ? N('fs', 'Fn % (ไฟแนนซ์)') : ''}</div></div>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="w-5 h-5" data-modal="d.no_camp" ${d.no_camp ? 'checked' : ''}> ห้ามใช้แคมเปญ / สิทธิพิเศษ Honda (ใช้ดอกเบี้ยนอกตารางเท่านั้น)</label>
    <p class="text-xs text-muted">เงื่อนไขการขายและใบสรุปค่าคอมของใบจองที่ได้รถคันนี้จะใส่ค่าให้เอง แก้ในใบสรุปค่าคอมได้เหมือนเดิม</p>
    <div class="flex flex-wrap justify-between gap-2"><div>${m.edit ? '<button class="btn btn-ghost" data-act="cs-save" data-off="1">ยกเลิกเงื่อนไขพิเศษ</button>' : ''}</div><button class="btn btn-red" data-act="cs-save">บันทึก</button></div>
  </div>`;
}
Object.assign(ACTIONS, {
  'cs-open'(el) { if (S.role.role !== 'exec') return; const vin = el.dataset.vin, p = csGet(vin); S.modal = { kind: 'commsp', vin, edit: !!p, d: p ? { ...p } : { stock: false, mg_fin: '', mg_cash: '', ot_s1: '', ot_s2: '', ot_cash: '', fs: 20, no_camp: false } }; render(); },
  'cs-step'(el) { S.modal.d.stock = el.dataset.v === 'true'; render(); },
  'cs-back'() { S.modal = { kind: 'car', vin: S.modal.vin }; render(); },
  async 'cs-save'(el) {
    const m = S.modal, d = m.d, off = !!el.dataset.off; if (S.role.role !== 'exec') return;
    const n = k => d[k] === '' || d[k] === null || d[k] === undefined ? null : Number(d[k]);
    if (!off && ['mg_fin', 'mg_cash', 'ot_s1', 'ot_s2', 'ot_cash', 'fs'].some(k => n(k) !== null && !(n(k) >= 0))) { toast('ตัวเลขต้องไม่ติดลบ', 'bad'); return; }
    if (!off && d.stock && !(n('fs') > 0 && n('fs') <= 100)) { toast('ใส่ Fn % (1–100)', 'bad'); return; }
    const cur = S.vehicles.get(m.vin) || { added: null, removed: null, branch: null }, prev = cur.comm_sp || null;
    const v = { on: !off, stock: !!d.stock, mg_fin: n('mg_fin'), mg_cash: n('mg_cash'), ot_s1: n('ot_s1'), ot_s2: d.stock ? null : n('ot_s2'), ot_cash: n('ot_cash'), fs: d.stock ? n('fs') : null, no_camp: !!d.no_camp };
    const act = off ? 'ยกเลิกเงื่อนไขค่าคอมพิเศษ' : prev && prev.on ? 'แก้เงื่อนไขค่าคอมพิเศษ' : 'ตั้งเงื่อนไขค่าคอมพิเศษ';
    const cs = { ...v, ...actor(), hist: [...((prev && prev.hist) || []), { act, note: off ? '' : csText(v).join(' | '), ...actor() }] };
    if (await write('vehicles', m.vin, { ...cur, comm_sp: cs })) { S.modal = { kind: 'car', vin: m.vin }; toast(act + 'แล้ว'); render(); }
  }
});
