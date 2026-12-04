// 3/12: the branch admin's "ข้อมูลไม่ครบ" page (was CSI only): every matched car of her branch not claimed yet (or sent back) whose
// commission data is incomplete, so she can work through the cars in progress; one button per missing item opens the booking at that
// step. Items the seller must choose (sale terms / STEP) show grey "รอเซลล์". The branch CSI box sits on top (once per round).
const GAP_KEYS = [
  { k: 'pay', l: 'ชำระไม่ครบ', is: g => g === 'ลูกค้ายังชำระไม่ครบ', step: 'down' },
  { k: 'po', l: 'ใบสั่งแต่งรถ', is: g => /^ใบสั่งแต่ง|^FOC /.test(g), step: 'po' },
  { k: 'dv', l: 'บันทึกส่งมอบ', is: g => g === 'บันทึกส่งมอบ', step: 'delivered' },
  { k: 'rc', l: 'เลขใบเสร็จ', is: g => g === 'เลขใบเสร็จ', step: 'booked' },
  { k: 'reg', l: 'ผู้จ่ายค่าจดทะเบียน', is: g => g === 'ผู้จ่ายค่าจดทะเบียน', step: 'deal' },
  { k: 'sales', l: 'รอเซลล์ (เงื่อนไขการขาย)', is: g => g === 'เงื่อนไขการขาย' || g === 'ช่อง STEP', step: 'deal', seller: true }
];
const gapKeyOf = g => GAP_KEYS.find(x => x.is(g)) || null;
function gapRows(D) {
  const old = x => x.cm && x.cm.m < claimFrom();
  return D.at.filter(a => !a.cancelled && !a.demo && (S.role.role === 'admin' ? canEditBooking(a) : claimScopeOk(a)) && atVin(a))
    .map(a => ({ a, cm: claimMonthOf(a, D), c: claimOf(a), gaps: commGaps(a, D) }))
    .filter(x => (!x.c || x.c.status === 'back') && !old(x) && x.gaps.length);
}
const gapDelivered = a => !!(a.flow && a.flow.done && a.flow.done.delivered);
function gapBadge(D) { return S.role.role === 'admin' ? gapRows(D).length : 0; }
function gapBtns(x) {
  const a = x.a, seen = new Set();
  return x.gaps.map(g => {
    const k = gapKeyOf(g);
    if (!k) return `<span class="gapb a">${esc(g)}</span>`;
    if (seen.has(k.k)) return ''; seen.add(k.k);
    let txt = k.seller ? `รอเซลล์: ${g}` : k.l;
    if (k.k === 'pay') { const req = payRequired(a), left = req === null ? null : Math.max(0, req - payPaid(a)); if (left) txt += ` · ค้าง ${money(left)}`; }
    if (k.k === 'po' && /^FOC /.test(g)) txt = g;
    return `<button class="gapb ${k.seller ? 'w' : 'a'}" data-act="gap-go" data-id="${esc(a.id)}" data-step="${k.step}" title="${k.seller ? 'เซลล์ต้องเลือกเอง · กดเพื่อดูใบจอง' : 'กดเพื่อเปิดขั้นตอนนี้ของใบจอง'}">${esc(txt)}</button>`;
  }).join('');
}
function gapAdminView(D) {
  const st = claimState(D), g = S.gap = S.gap || { k: '', s: '', q: '' };
  const all = gapRows(D);
  const has = (x, k) => x.gaps.some(y => (gapKeyOf(y) || {}).k === k);
  const q = searchKey(g.q || '');
  const rows = all.filter(x => (!g.k || has(x, g.k)) && (!g.s || x.a.sales === g.s) && (!q || searchKey([x.a.cust, atVin(x.a), x.a.no, x.a.sales].join(' ')).includes(q)));
  const dvd = rows.filter(x => gapDelivered(x.a)).sort((p, r) => String(p.a.flow.deliveredDate || '').localeCompare(String(r.a.flow.deliveredDate || '')));
  const prog = rows.filter(x => !gapDelivered(x.a)).sort((p, r) => String((soldInv(p.a, D) || {}).idate || '9').localeCompare(String((soldInv(r.a, D) || {}).idate || '9')));
  const chip = (k, l, n) => `<button class="gapc ${g.k === k ? 'on' : ''} ${k === 'sales' ? 's' : ''}" data-act="gap-k" data-k="${k}">${l} <b>${n}</b></button>`;
  const chips = chip('', 'ทั้งหมด', all.length) + GAP_KEYS.map(x => { const n = all.filter(r => has(r, x.k)).length; return n ? chip(x.k, x.l, n) : ''; }).join('');
  const sellers = [...new Set(all.map(x => x.a.sales).filter(Boolean))].sort((p, r) => p.localeCompare(r, 'th'));
  const tbl = (list, dateHead, dateOf) => `<div class="tbl-wrap gap-desk"><table class="tbl text-sm" style="width:100%"><thead><tr><th class="text-left">เซลล์</th><th class="text-left">ลูกค้า</th><th class="text-left">รถ</th><th class="text-left">${dateHead}</th><th class="text-left">ที่ยังขาด (กดเพื่อใส่)</th></tr></thead><tbody>${list.map(x => `<tr>
      <td>${esc(x.a.sales || '–')}</td><td><a class="underline" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '–')}</a>${x.c && x.c.status === 'back' ? '<div class="text-xs" style="color:var(--warn)">ผจก. ส่งกลับ</div>' : ''}</td>
      <td>${esc(x.a.model || '')} ${esc(x.a.grade || '')}<div class="text-xs text-muted">${esc(atVin(x.a) || '')}</div></td><td class="nowrap">${dateOf(x) ? fmtD(dateOf(x)) : '—'}</td><td>${gapBtns(x)}</td></tr>`).join('')}</tbody></table></div>
    <div class="gap-mob">${list.map(x => `<div class="card p-3 mb-2"><div class="flex justify-between gap-2"><a class="underline font-semibold" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '–')}</a><span class="text-xs text-muted nowrap">${dateOf(x) ? `${dateHead} ${fmtD(dateOf(x))}` : ''}</span></div>
      <div class="text-xs text-muted">${esc(x.a.sales || '–')} · ${esc(x.a.model || '')} ${esc(x.a.grade || '')} · ${esc(atVin(x.a) || '')}</div><div class="mt-1">${gapBtns(x)}</div></div>`).join('')}</div>`;
  const sec = (t, n, note, body) => `<h3 class="font-semibold mt-4 mb-2">${t} (${n})${note ? ` <span class="text-xs text-muted font-normal">· ${note}</span>` : ''}</h3>${n ? body : '<p class="text-sm text-muted">ไม่มี</p>'}`;
  return `<style>.gapc{border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:5px 11px;font-size:13px}.gapc.on{background:var(--ink,#1c1c22);color:#fff;border-color:transparent}.gapc.s{color:var(--muted)}
    .gapb{display:inline-block;border-radius:7px;padding:2px 8px;margin:2px 4px 2px 0;font-size:12px;font-weight:600;border:1px solid}.gapb.a{background:var(--bad-soft,#fff1f1);color:var(--bad);border-color:currentColor}.gapb.w{background:var(--surface-2);color:var(--muted);border-color:var(--line);font-weight:400}
    .gap-hl{outline:3px solid var(--bad);outline-offset:4px;border-radius:8px}.gap-mob{display:none}@media (max-width:720px){.gap-desk{display:none}.gap-mob{display:block}}</style>
    <div class="flex flex-wrap items-center gap-3 mb-1"><h1 class="font-head text-2xl font-semibold flex-1">รถข้อมูลไม่ครบ</h1>${claimRoundSel(D, st)}</div>
    <p class="text-sm text-muted mb-3">รถที่ match แล้ว ยังไม่ได้เบิกค่าคอม · ใส่ให้ครบ เซลล์จะได้เบิกได้ · ปุ่มสีแดงเปิดขั้นตอนนั้นของใบจองทันที · สีเทา = เซลล์ต้องเลือกเอง</p>
    ${crCsiBox(D, st.round)}
    <div class="flex flex-wrap gap-2 mb-3">${chips}</div>
    <div class="flex flex-wrap gap-2 mb-2"><select class="p-2 rounded-lg border border-line" style="background:var(--surface)" data-gap="s" aria-label="เซลล์"><option value="">ทุกเซลล์</option>${sellers.map(s => `<option ${g.s === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <input class="p-2 rounded-lg border border-line" style="background:var(--surface);min-width:14rem" data-gap="q" value="${esc(g.q || '')}" placeholder="ค้นหา ลูกค้า / VIN / เลขใบจอง" autocomplete="off"></div>
    ${sec('ส่งมอบแล้ว ยังขาดข้อมูล', dvd.length, 'เซลล์เบิกค่าคอมไม่ได้จนกว่าจะครบ', tbl(dvd, 'ส่งมอบ', x => x.a.flow.deliveredDate))}
    ${sec('อยู่ระหว่างขั้นตอน', prog.length, '', tbl(prog, 'ใบกำกับ', x => (soldInv(x.a, D) || {}).idate))}`;
}
Object.assign(ACTIONS, {
  'gap-k'(el) { S.gap = S.gap || {}; S.gap.k = S.gap.k === el.dataset.k ? '' : el.dataset.k; render(); },
  'gap-go'(el) {
    const id = el.dataset.id, step = el.dataset.step;
    ACTIONS['at-open']({ dataset: { id } });
    if (step === 'po' && ACTIONS['po-open'] && perms().write) { try { ACTIONS['po-open']({ dataset: { id } }); } catch (e) { } }
    setTimeout(() => {
      const t = step === 'deal' ? document.querySelector('[data-deal-box]') : document.getElementById('fl-step-' + step);
      if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('gap-hl'); setTimeout(() => t.classList.remove('gap-hl'), 2200); }
    }, 120);
  }
});
document.addEventListener('input', ev => { const t = ev.target; if (!t || !t.dataset || t.dataset.gap !== 'q') return; S.gap = S.gap || {}; S.gap.q = t.value; clearTimeout(window.__gapT); window.__gapT = setTimeout(() => { render(); const i = document.querySelector('[data-gap="q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || t.dataset.gap !== 's') return; S.gap = S.gap || {}; S.gap.s = t.value; render(); });
