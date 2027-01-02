// ------------------------------------------------------------------ commission claim: sales pick cars, the manager confirms (29/11)
// Round (รอบเบิก) = the month the customer finished paying (the payment row that brings the total received up to what must be
// paid). Rounds before claimFrom() keep the old rule (invoice month / Honda report month / a month a manager set).
// A car can be sent when: frame number matched, nothing missing (commGaps, which includes "ลูกค้ายังชำระไม่ครบ") and its round
// is the round picked. Sales send the cars they pick as one set (ชุด); the manager of the branch confirms the whole set or sends
// cars back with a reason. Sent / confirmed cars are locked for sales and managers (sale terms, accessories order, payments);
// admin and executive can still fix data. After the manager confirms, sales print the cover sheet for the executive (paper).
// rec.claim = { status: sent | ok | back, round, batch, sent_at, sent_by, ok_at, ok_by, back_why, back_at, back_by, snap, hist }
// Only function declarations here: the first render runs before this part of the file.
function claimFrom() { return '2026-11'; }
function payFullDate(a) {
  const it = payItems(a); if (!it.length) return null;
  const leg = it.find(x => x.legacy); if (leg) return leg.date || null;
  const req = payRequired(a); if (req === null) return null;
  let t = 0;
  for (const x of [...it].sort((p, q) => String(p.date || '').localeCompare(String(q.date || '')))) { t += num(x.amount); if (t >= req - 0.5) return x.date || null; }
  return null;
}
// the claim month of a booking: { d, m, pay } (pay: worked out from the payments) or null
function claimMonthOf(a, D) {
  const v = atVin(a), i = v && D.invByVin.get(v), id0 = i && !i.company ? i.idate || i.ddate : null, dv = (a.flow && a.flow.deliveredDate) || (i && i.ddate) || null;
  // an advance invoice (invoiced, not handed over yet) is not a sale of the paper era: the month is the later of invoice and delivery,
  // and a car not delivered yet has no month until it is paid (1/12)
  const id = id0 && dv ? (dv > id0 ? dv : id0) : id0 && a.flow && a.flow.history ? id0 : null;   // history: delivered before the web
  const old = a.rec.comm_month || (id ? id.slice(0, 7) : null), oldD = id || dv || (old ? old + '-01' : null);
  const pf = payFullDate(a), pm = pf ? pf.slice(0, 7) : null;
  // 14/12: a car given a round (moved with "ย้ายรอบ", or sent / approved in a round) counts in that round everywhere, reports included
  const cl = a.rec.claim; if (cl && cl.round && ['draft', 'back', 'sent', 'ok'].includes(cl.status)) return { d: pf || oldD, m: cl.round, pay: true, moved: !!(pm && pm !== cl.round), pm };
  if (pm && pm >= claimFrom()) return { d: pf, m: pm, pay: true };
  // 15/12: the claim month is the month the customer paid in full, also before the claim rounds (an advance invoice handed over
  // months later counts where it was paid); a month chosen by hand still wins; no payment recorded: the invoice month as before
  if (a.rec.comm_month) return { d: oldD, m: a.rec.comm_month, pay: false };
  if (pm) return { d: pf, m: pm, pay: false };
  if (old && old < claimFrom()) return { d: oldD, m: old, pay: false };
  return null;
}
function claimOf(a) { return a.rec.claim || null; }
function claimLocked(a) { const c = claimOf(a); return !!(c && (c.status === 'sent' || c.status === 'ok')); }
function claimCanFix() { return ['admin', 'exec'].includes(S.role.role); }
const CLAIM_ST = { sent: ['รอ ผจก. ยืนยัน', 'info'], ok: ['ผจก. ยืนยันแล้ว', 'good'], back: ['ส่งกลับแก้', 'warn'] };
function claimChip(a) { const c = claimOf(a); if (!c) return ''; const [t, tone] = CLAIM_ST[c.status] || [c.status, 'muted']; return chip(`ค่าคอม: ${t}${c.round ? ' · ' + fmtM(c.round) : ''}`, tone); }
function claimSnap(a, D) {
  const s = saleSum(a, D), inv = soldInv(a, D) || {};
  return { vin: atVin(a) || null, inv: inv.inv || null, idate: inv.idate || null, ddate: s.ddate || null, margin: s.margin, disc: num(s.disc), foc: s.foc.v, bal: s.bal, req: payRequired(a), paid: payPaid(a), pf: payFullDate(a) };
}
function claimScopeOk(a) { return isSales() ? isMine(a.sales) : S.role.role === 'exec' ? true : inChargeBr(a.br); }
function claimApprover() { return !isSales() && S.role.role !== 'admin' && perms().approve; }
// ---- the page
function viewComm(D) {
  if (isSales()) return claimSalesView(D);
  if (claimApprover()) return claimMgrView(D);
  if (S.role.role === 'admin') return gapAdminView(D);
  if (S.role.role === 'admin') { const st = claimState(D); return `<div class="flex flex-wrap items-center gap-3 mb-3"><h1 class="font-head text-2xl font-semibold flex-1">CSI สาขา</h1>${claimRoundSel(D, st)}</div>${crCsiBox(D, st.round)}<p class="text-sm text-muted">กรอก CSI ของสาขาครั้งเดียวต่อรอบ · ใบสรุปค่าคอมของทุกเซลล์ในสาขาใช้ค่านี้</p>`; }
  return '<p class="text-muted">หน้านี้สำหรับเซลล์และผู้จัดการ</p>';
}
function claimState(D) { S.cl = S.cl || { round: D.today.slice(0, 7), sel: new Set(), tab: '' }; return S.cl; }
function claimRoundSel(D, st) {
  const ms = cmxMonths(D).filter(m => m >= claimFrom());
  return `<select class="p-2 rounded-lg border border-line" style="background:var(--surface);min-width:9rem" data-cl="round" aria-label="รอบเบิก">${ms.map(m => `<option value="${m}" ${m === st.round ? 'selected' : ''}>รอบ ${fmtM(m)}</option>`).join('')}</select>`;
}
function claimPayBox(a) {
  const req = payRequired(a), paid = payPaid(a), pf = payFullDate(a), left = req === null ? null : Math.max(0, req - paid);
  const c = (l, v, st) => `<div class="rounded px-2 py-1" style="background:var(--surface-2)"><div class="text-xs text-muted">${l}</div><div class="num text-sm font-semibold" ${st || ''}>${v}</div></div>`;
  return `<div class="gap-1 mt-2" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr))">${c('ต้องชำระ', req === null ? '—' : money(req))}${c('รับแล้ว', money(paid))}${c('คงเหลือ', left === null ? '—' : money(left), left ? 'style="color:var(--bad)"' : '')}${c('ครบเมื่อ', pf ? fmtD(pf) : '—')}</div>`;
}
function claimCarCard(a, D, o) {
  const gaps = o.gaps || [], s = saleSum(a, D), c = claimOf(a);
  const bal = s.needPo && s.has ? 'ต้องทำใบสั่งแต่งก่อน' : s.bal === null ? '—' : `${s.bal < 0 ? 'เกิน' : 'เหลือ'} ${money(Math.abs(s.bal))}`;
  const box = o.pick ? `<input type="checkbox" class="w-5 h-5 mt-1" data-act="cl-pick" data-id="${esc(a.id)}" ${S.cl.sel.has(a.id) ? 'checked' : ''} aria-label="เลือกคันนี้">` : '<span class="w-5"></span>';
  return `<div class="card p-3 mb-2"><div class="flex gap-3 items-start">${box}<div class="flex-1 min-w-0">
    <div class="flex items-start gap-2"><b class="flex-1 min-w-0">${esc(a.model || '')} ${esc(a.grade || '')} · ${esc(a.color || '')}</b>${gaps.length ? `<span class="text-xs font-semibold" style="color:var(--bad)">ขาด ${gaps.length}</span>` : o.pick ? '<span class="text-xs font-semibold" style="color:var(--good)">ครบ</span>' : ''}</div>
    <div class="text-xs text-muted"><a class="underline" data-act="at-open" data-id="${esc(a.id)}">${esc(a.cust || '')}</a> · ${esc(atVin(a) || 'ยังไม่ match เลขตัวถัง')}${(soldInv(a, D) || {}).idate ? ' · ใบกำกับ ' + fmtD(soldInv(a, D).idate) : ''}${a.flow && a.flow.deliveredDate ? ' · ส่งมอบ ' + fmtD(a.flow.deliveredDate) : ''}</div>
    ${claimPayBox(a)}
    ${s.has ? `<div class="text-xs mt-2 text-muted">Margin ${money(s.margin)} − ส่วนลด ${money(num(s.disc))} − FOC ${s.needPo ? '—' : money(num(s.foc.v))} = <b style="color:${s.bal !== null && s.bal < 0 ? 'var(--bad)' : 'var(--good)'}">${esc(bal)}</b> · คอม FN แบ่ง ${claimFnTxt(a)} · คอมอุปกรณ์ ${claimAccTxt(a)}</div>` : ''}
    ${dealComNote(a, D, true)}${s.com && s.com.pend ? '<div class="text-xs mt-1" style="color:var(--warn)">ยังไม่ได้เลือกแคมเปญ Honda · Honda แคมเปญในค่าคอม = 0</div>' : ''}${o.pick || (c && c.status === 'back') ? `<div class="mt-1">${dealComBtn(a)}</div>` : ''}
    ${gaps.length ? `<ul class="text-xs mt-1" style="color:var(--bad)">${gaps.map(g => `<li>• ${esc(g)}</li>`).join('')}</ul><button class="text-xs underline mt-1" data-act="at-open" data-id="${esc(a.id)}">เปิดใบจองเพื่อเติมข้อมูล</button>` : ''}
    ${c && c.status === 'back' ? `<div class="text-xs mt-1 p-2 rounded" style="background:var(--warn-soft);color:var(--warn)">ผจก. ส่งกลับ: ${esc(c.back_why || '')}${c.back_by ? ' · ' + esc(c.back_by) : ''}</div>` : ''}
    ${o.extra || ''}</div></div></div>`;
}
// 1/12: the cars a seller can claim are not tied to the round any more: every matched car never claimed (or sent back) shows,
// the complete and fully paid ones under "พร้อมเบิก", the rest under "ข้อมูลยังไม่ครบ" with what is missing; the seller picks any of
// the ready cars and sends them into the round chosen at the top. Cars of the paper era (paid / invoiced before 11/2026) stay out.
function claimPool(D, rows) {
  const old = x => x.cm && x.cm.m < claimFrom();
  const free = rows.filter(x => (!x.c || x.c.status === 'back' || x.c.status === 'draft') && !old(x));
  return { ready: free.filter(x => atVin(x.a) && !x.gaps.length), todo: free.filter(x => atVin(x.a) && x.gaps.length), noVin: free.filter(x => !atVin(x.a)) };
}
function claimSalesView(D) {
  const st = claimState(D), R = st.round, cur = D.today.slice(0, 7);
  const mine = D.at.filter(a => !a.cancelled && !a.demo && isMine(a.sales));
  const rows = mine.map(a => ({ a, cm: claimMonthOf(a, D), c: claimOf(a), gaps: commGaps(a, D) }));
  const { ready, todo, noVin } = claimPool(D, rows);
  const sent = rows.filter(x => x.c && x.c.status === 'sent'), back = rows.filter(x => x.c && x.c.status === 'back'), ok = rows.filter(x => x.c && x.c.status === 'ok' && x.c.round === R);
  st.sel = new Set([...st.sel].filter(id => ready.some(x => x.a.id === id)));
  // 12/12 (new flow): one tab does it all; the old pick / sent / back tabs are gone
  const tab = ['sheet', 'todo'].includes(st.tab) ? st.tab : 'sheet', tb = (k, t, n) => `<button class="btn btn-sm ${tab === k ? 'btn-dark' : 'btn-ghost'}" data-act="cl-tab" data-v="${k}">${t}${n ? ` <span class="badge">${n}</span>` : ''}</button>`;
  const sets = [...new Set(sent.map(x => x.c.batch))];
  let body = '';
  if (tab === 'todo') body = `<p class="text-sm text-muted mb-2">รถที่ข้อมูลยังไม่ครบหรือลูกค้ายังชำระไม่ครบ ยังไม่เข้าใบสรุปรอบ · แก้ให้ครบแล้วรถจะเข้าใบสรุปของเดือนที่ชำระครบเอง</p>${todo.map(x => claimCarCard(x.a, D, { gaps: x.gaps })).join('') || '<p class="text-sm text-muted">ไม่มี</p>'}${noVin.length ? `<details class="mt-4"><summary class="font-semibold cursor-pointer">ยังไม่ match เลขตัวถัง (${noVin.length})</summary><div class="mt-2">${noVin.map(x => `<div class="text-sm py-1 border-b border-line"><a class="underline" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '')}</a> <span class="text-xs text-muted">${esc(x.a.model || '')}</span></div>`).join('')}</div></details>` : ''}`;
  else if (tab === 'pick') {
    body = `<p class="text-sm text-muted mb-2">พร้อมเบิก ${ready.length} คัน · ข้อมูลยังไม่ครบ ${todo.length} คัน${noVin.length ? ` · ยังไม่ match เฟรม ${noVin.length} คัน` : ''} · เลือกคันที่ชำระครบแล้ว (เดือนไหนก็ได้) แล้วส่งเข้ารอบ <b>${fmtM(R)}</b> ที่เลือกด้านบน · คันที่เบิกไปแล้วเบิกซ้ำไม่ได้</p>
      <h3 class="font-semibold mt-3 mb-2">พร้อมเบิก (${ready.length})</h3>${ready.map(x => claimCarCard(x.a, D, { pick: true })).join('') || '<p class="text-sm text-muted">ยังไม่มีคันที่พร้อมเบิก</p>'}
      <h3 class="font-semibold mt-4 mb-2">ข้อมูลยังไม่ครบ (${todo.length})</h3>${todo.map(x => claimCarCard(x.a, D, { gaps: x.gaps })).join('') || '<p class="text-sm text-muted">ไม่มี</p>'}
      ${noVin.length ? `<details class="mt-4"><summary class="font-semibold cursor-pointer">ยังเบิกไม่ได้ · ยังไม่ match เลขตัวถัง (${noVin.length})</summary><div class="mt-2">${noVin.map(x => `<div class="text-sm py-1 border-b border-line"><a class="underline" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '')}</a> · ${esc(x.a.model || '')} ${esc(x.a.grade || '')} ${esc(x.a.color || '')}</div>`).join('')}</div></details>` : ''}
      ${st.sel.size ? `<div class="sticky bottom-20 mt-4 p-3 rounded-xl flex items-center gap-3" style="background:var(--ink);color:var(--surface)"><span>เลือก <b>${st.sel.size} คัน</b> เข้ารอบ ${fmtM(R)} · เหลือรวม ${money(ready.filter(x => st.sel.has(x.a.id)).reduce((t, x) => t + num(saleSum(x.a, D).bal), 0))}</span><span class="flex-1"></span><button class="btn btn-red" data-act="cl-send-open">ส่งเบิก ›</button></div>` : ''}`;
  } else if (tab === 'sent') body = sets.length ? sets.map(b => { const xs = sent.filter(x => x.c.batch === b); return `<div class="mb-4"><div class="font-semibold mb-1">ชุด ${esc(b)} · รอบ ${fmtM(xs[0].c.round)} · ส่ง ${fmtDT(xs[0].c.sent_at)} · ${xs.length} คัน</div>${xs.map(x => claimCarCard(x.a, D, {})).join('')}</div>`; }).join('') : '<p class="text-sm text-muted">ไม่มีชุดที่รอ ผจก. ยืนยัน</p>';
  else if (tab === 'back') body = back.map(x => { const ok = atVin(x.a) && payFullDate(x.a) && !x.gaps.length;
      return claimCarCard(x.a, D, { gaps: x.gaps, extra: `<div class="mt-2"><button class="btn btn-red btn-sm" data-act="cl-resend" data-id="${esc(x.a.id)}" ${ok ? '' : 'disabled'}>แก้แล้ว ส่งเบิก</button>${ok ? '' : `<span class="text-xs ml-2" style="color:var(--bad)">ยังส่งไม่ได้: ${esc(!atVin(x.a) ? 'ยังไม่ match เลขตัวถัง' : !payFullDate(x.a) ? 'ยังชำระไม่ครบ' : 'ข้อมูลยังไม่ครบ ' + x.gaps.length + ' ข้อ')}</span>`}</div>` }); }).join('') || '<p class="text-sm text-muted">ไม่มีคันที่ถูกส่งกลับ</p>';
  else body = crSheetSales(D, R);
  return `<div class="flex flex-wrap items-center gap-3 mb-3"><h1 class="font-head text-2xl font-semibold flex-1">ค่าคอมของฉัน</h1>${claimRoundSel(D, st)}</div>
    <div class="flex flex-wrap gap-2 mb-3">${tb('sheet', 'ใบสรุปรอบ', crState(D, R, crMySeller(D) || '') === 'back' ? '!' : 0)}${tb('todo', 'ข้อมูลยังไม่ครบ', todo.length + noVin.length)}</div>${body}`;
}
function claimMgrView(D) {
  const st = claimState(D), tab = ['sheet', 'exec', 'ready', 'sum'].includes(st.tab) ? st.tab : 'sheet';   // 12/12: the per-car tabs are gone
  const rows = D.at.filter(a => !a.cancelled && claimOf(a) && claimScopeOk(a)).map(a => ({ a, c: claimOf(a) }));
  const wait = rows.filter(x => x.c.status === 'sent'), ok = rows.filter(x => x.c.status === 'ok' && x.c.round === st.round), back = rows.filter(x => x.c.status === 'back');
  const tb = (k, t, n) => `<button class="btn btn-sm ${tab === k ? 'btn-dark' : 'btn-ghost'}" data-act="cl-tab" data-v="${k}">${t}${n ? ` <span class="badge">${n}</span>` : ''}</button>`;
  const sets = [...new Set(wait.map(x => x.c.batch))];
  const th = '<tr><th>รถ</th><th>ลูกค้า</th><th>ใบกำกับ</th><th>ส่งมอบ</th><th class="text-right">ต้องชำระ</th><th class="text-right">รับแล้ว</th><th>ชำระครบ</th><th class="text-right">Margin</th><th class="text-right">ส่วนลด</th><th class="text-right">FOC</th><th class="text-right">เหลือ/เกิน</th><th class="text-right">คอม FN แบ่ง</th><th class="text-right">คอมอุปกรณ์</th><th></th></tr>';
  const tr = (x, act) => { const s = saleSum(x.a, D), inv = soldInv(x.a, D) || {}, pf = payFullDate(x.a), M = v => v === null || v === undefined ? '—' : money(v);
    return `<tr class="cursor-pointer" data-act="at-open" data-id="${esc(x.a.id)}"><td>${esc(x.a.model || '')} ${esc(x.a.grade || '')} ${esc(x.a.color || '')}<div class="text-xs text-muted code">${esc(atVin(x.a) || '')}</div></td><td>${esc(x.a.cust || '')}</td><td class="nowrap">${inv.idate ? fmtD(inv.idate) : '—'}</td><td class="nowrap">${x.a.flow && x.a.flow.deliveredDate ? fmtD(x.a.flow.deliveredDate) : '—'}</td>
      <td class="num text-right">${M(payRequired(x.a))}</td><td class="num text-right">${money(payPaid(x.a))}</td><td class="nowrap">${pf ? fmtD(pf) : '<span style="color:var(--bad)">ยังไม่ครบ</span>'} · ${payItems(x.a).length} ใบ</td>
      <td class="num text-right">${M(s.margin)}${s.com && !s.com.same ? `<div class="text-xs nowrap" style="color:var(--warn)">≠ บัญชี ${money(s.marginAcct)}</div>` : ''}</td><td class="num text-right">${money(num(s.disc))}</td><td class="num text-right">${s.needPo ? '—' : money(num(s.foc.v))}</td><td class="num text-right font-semibold">${s.needPo ? 'ต้องทำใบสั่งแต่งก่อน' : M(s.bal)}</td><td class="num text-right">${claimFnTxt(x.a)}</td><td class="num text-right">${claimAccTxt(x.a)}</td>
      <td data-act="nop">${act ? `<div class="flex gap-1 nowrap"><button class="btn btn-dark btn-sm" data-act="cl-ok-one" data-id="${esc(x.a.id)}">ยืนยันคันนี้</button>${s.com && !s.com.same ? `<button class="btn btn-ghost btn-sm" data-act="cl-com-acct" data-id="${esc(x.a.id)}">แก้ให้ตรงกับบัญชี</button>` : ''}<button class="btn btn-ghost btn-sm" data-act="dcom-open" data-mgr="1" data-id="${esc(x.a.id)}">แก้คันนี้เอง</button><button class="btn btn-ghost btn-sm" data-act="cl-back-open" data-id="${esc(x.a.id)}">ส่งกลับคันนี้…</button></div>` : ''}</td></tr>`; };
  let body = '';
  if (tab === 'wait') body = sets.length ? sets.map(b => { const xs = wait.filter(x => x.c.batch === b), c0 = xs[0].c;
      return `<div class="card p-3 mb-3"><div class="flex flex-wrap items-center gap-2 mb-2"><b class="text-base">${salesName(xs[0].a.sales)}</b><span class="text-xs text-muted">ชุด ${esc(b)} · รอบ ${fmtM(c0.round)} · ส่ง ${fmtDT(c0.sent_at)} · ${xs.length} คัน${c0.resend ? ' · ส่งใหม่' : ''}</span><span class="flex-1"></span>
        <button class="btn btn-red btn-sm" data-act="cl-ok" data-b="${esc(b)}">ยืนยันทั้งชุด (${xs.length} คัน)</button></div>
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead>${th}</thead><tbody>${xs.map(x => tr(x, true)).join('')}</tbody></table></div>
        <p class="text-xs text-muted mt-2">กดแถวเพื่อเปิดใบจอง · ผจก. แก้ได้เฉพาะแคมเปญที่ใช้คิดค่าคอม (แก้ให้ตรงกับบัญชี / แก้คันนี้เอง) · ส่งกลับต้องใส่เหตุผล</p></div>`; }).join('') : '<p class="text-sm text-muted">ไม่มีชุดที่รอยืนยัน</p>';
  else if (tab === 'ready') body = claimReadyMgr(D, st, th, tr);
  else if (tab === 'sheet') body = crSheetMgr(D, st, 'sent');
  else if (tab === 'exec') body = crSheetMgr(D, st, 'mgr_ok');
  else if (tab === 'sum') body = crSheetMgr(D, st, '');
  else body = back.length ? `<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th>เซลล์</th><th>ลูกค้า</th><th>เหตุผล</th><th>ส่งกลับเมื่อ</th></tr></thead><tbody>${back.map(x => `<tr class="cursor-pointer" data-act="at-open" data-id="${esc(x.a.id)}"><td>${salesName(x.a.sales)}</td><td>${esc(x.a.cust || '')}</td><td>${esc(x.c.back_why || '')}</td><td>${fmtDT(x.c.back_at)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-sm text-muted">ไม่มี</p>';
  return `<div class="flex flex-wrap items-center gap-3 mb-3"><h1 class="font-head text-2xl font-semibold flex-1">อนุมัติค่าคอม</h1>${claimRoundSel(D, st)}</div>
    <div class="flex flex-wrap gap-2 mb-3">${tb('sheet', 'รอตรวจ', crSheetCount(D, st.round, 'sent'))}${tb('exec', 'รอผู้บริหาร', crSheetCount(D, st.round, 'mgr_ok') + (S.role.role === 'exec' ? crSheetCount(D, st.round, 'sent') : 0))}${tb('ready', 'เซลล์ยังไม่ส่ง', claimMgrRows(D, st.round).ready.length)}${tb('sum', 'ภาพรวม', 0)}</div>${body}`;
}
function crSheetCount(D, R, want) { return crSellers(D, R).filter(x => (x.ok || x.empty) && crState(D, R, x.s) === want).length;
}
// 30/11: managers and the executive see every car of their branches whose data is complete (and the ones still missing data),
// not only what the sales sent; they can confirm a seller's complete cars at once (a claim made by the manager)
function claimMgrRows(D, R) {
  const rows = D.at.filter(a => !a.cancelled && !a.demo && claimScopeOk(a) && (!claimOf(a) || ['back', 'draft'].includes(claimOf(a).status)) && atVin(a))
    .map(a => ({ a, cm: claimMonthOf(a, D), gaps: commGaps(a, D) }));
  const p = claimPool(D, rows.map(x => ({ ...x, c: claimOf(x.a) })));
  return { ready: p.ready, todo: p.todo };
}
// 11/12: the seller's finance-commission share of a car (max 5 years, without VAT; 20% when AT Step ช่อง 1) as on the round sheet
function claimFn(a) {
  const d = (a.rec && a.rec.deal) || {}; if (!d.at || isCash(a.rec)) return null;
  const r = Number(d.rate), t = parseInt(d.term, 10), p = d.fn_pct === undefined || d.fn_pct === null || d.fn_pct === '' ? 8 : Number(d.fn_pct);
  const fa = fnSalesBase(d); if (!(fa > 0 && r > 0 && t > 0 && p > 0)) return 0;
  const cs = csFor(a), sh = cs && cs.stock ? num(cs.fs) / 100 : d.at_step === '1' ? 0.2 : 0;
  return Math.round(fa * r / 100 * Math.min(t / 12, 5) * p / 100 * 100 / 107 * sh * 100) / 100;
}
const claimFnTxt = a => { const v = claimFn(a); return v === null ? '<span class="text-muted">ซื้อสด</span>' : v > 0 || (a.rec.deal || {}).at_step === '1' ? money2(v) : '<span class="text-muted" title="ไม่ใช่ Step ช่อง 1">0</span>'; };
// 12/12: the seller's accessory commission of a car as on the round sheet (Honda genuine paid in full 5%, others 20% of what is left, Ultimate Care 10%)
function claimAcc(a) { return typeof crAcc === 'function' ? crAcc(a).reduce((n, it) => n + CommCalc.accCom(it).com, 0) : 0; }
const claimAccTxt = a => { const its = typeof crAcc === 'function' ? crAcc(a) : []; return its.length ? `<span title="${esc(its.map(it => CommCalc.accCom(it).note).join(' · '))}">${money2(Math.round(claimAcc(a) * 100) / 100)}</span>` : '0'; };
const money2 = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
function claimReadyMgr(D, st, th, tr) {
  const { ready, todo } = claimMgrRows(D, st.round), by = {}; ready.forEach(x => (by[x.a.sales || ''] ||= []).push(x));
  const grp = Object.entries(by).sort((p, q) => q[1].length - p[1].length).map(([s, xs]) => `<div class="card p-3 mb-3"><div class="flex flex-wrap items-center gap-2 mb-2"><b class="text-base">${salesName(s)}</b><span class="text-xs text-muted">${xs.length} คัน · เซลล์ยังไม่ได้ส่งเบิก</span><span class="flex-1"></span>
</div>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead>${th}</thead><tbody>${xs.map(x => tr(x, false)).join('')}</tbody></table></div></div>`).join('');
  const td = todo.length ? `<details class="mt-4"><summary class="font-semibold cursor-pointer">ข้อมูลยังไม่ครบ (${todo.length})</summary><div class="overflow-x-auto mt-2"><table class="w-full text-sm"><thead><tr><th>เซลล์</th><th>ลูกค้า</th><th>รถ</th><th>ที่ยังขาด</th></tr></thead><tbody>${todo.map(x => `<tr class="cursor-pointer" data-act="at-open" data-id="${esc(x.a.id)}"><td>${salesName(x.a.sales)}</td><td>${esc(x.a.cust || '')}</td><td>${esc(x.a.model || '')} ${esc(x.a.grade || '')}<div class="text-xs text-muted code">${esc(atVin(x.a) || '')}</div></td><td class="text-xs" style="color:var(--bad)">${x.gaps.map(esc).join(' · ')}</td></tr>`).join('')}</tbody></table></div></details>` : '';
  return `<p class="text-sm text-muted mb-2">รถที่ข้อมูลครบและลูกค้าชำระครบแล้ว (ทุกเดือน) ที่เซลล์ยังไม่ได้กดส่ง · ตามเซลล์ให้กดส่งเบิก (ผจก. ยืนยันแทนไม่ได้)</p>${grp || '<p class="text-sm text-muted">ไม่มีคันที่ข้อมูลครบในรอบนี้</p>'}${td}`;
}
function claimBadge(D) {
  if (isSales()) return D.at.filter(a => isMine(a.sales) && claimOf(a) && claimOf(a).status === 'back').length;
  if (S.role.role === 'admin' && typeof gapBadge === 'function') return gapBadge(D);
  if (!claimApprover()) return 0;
  const R = claimState(D).round;
  return new Set(D.at.filter(a => claimOf(a) && claimOf(a).status === 'sent' && claimScopeOk(a)).map(a => claimOf(a).batch)).size + crSheetCount(D, R, S.role.role === 'exec' ? 'mgr_ok' : 'sent');
}
// ---- modals
function claimSendModal(m, D) {
  const st = claimState(D), xs = [...st.sel].map(id => D.at.find(a => a.id === id)).filter(Boolean);
  const tot = xs.reduce((t, a) => t + num(saleSum(a, D).bal), 0);
  return `<h2 class="font-head text-xl font-semibold mb-1">ส่งเบิกค่าคอม · รอบ ${fmtM(st.round)}</h2><p class="text-sm text-muted mb-3">ส่งถึงผู้จัดการสาขา · ${xs.length} คัน</p>
    <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th>รถ / ลูกค้า</th><th>ชำระครบ</th><th class="text-right">เหลือ/เกิน</th></tr></thead><tbody>
    ${xs.map(a => `<tr><td>${esc(a.model || '')} ${esc(a.grade || '')} · ${esc(a.cust || '')}</td><td>${fmtD(payFullDate(a))}</td><td class="num text-right">${money(saleSum(a, D).bal)}</td></tr>`).join('')}
    <tr><td colspan="2"><b>รวม ${xs.length} คัน</b></td><td class="num text-right"><b>${money(tot)}</b></td></tr></tbody></table></div>
    <p class="text-xs mt-3 p-2 rounded" style="background:var(--warn-soft);color:var(--warn)">ส่งแล้วแก้เงื่อนไขการขาย ใบสั่งแต่ง และการชำระของคันเหล่านี้ไม่ได้ จนกว่า ผจก. จะยืนยันหรือส่งกลับ · คันอื่นของรอบนี้ส่งเพิ่มเป็นชุดใหม่ได้</p>
    <div class="mt-4 flex gap-2 justify-end"><button class="btn btn-ghost" data-act="close">กลับไปเลือก</button><button class="btn btn-red" data-act="cl-send" ${m.busy ? 'disabled' : ''}>${m.busy ? '<span class="spin"></span> กำลังส่ง…' : 'ส่งให้ ผจก. ยืนยัน'}</button></div>`;
}
function claimBackModal(m, D) {
  const a = D.at.find(x => x.id === m.id); if (!a) return '<p>ไม่พบใบจอง</p>';
  const why = ['เงื่อนไขการขายไม่ตรง', 'FOC ไม่ตรงใบสั่งแต่ง', 'การชำระ / ใบเสร็จไม่ตรง', 'เดือนเบิกไม่ถูก', 'อื่น ๆ'];
  return `<h2 class="font-head text-xl font-semibold mb-1">ส่งกลับให้เซลล์แก้</h2><p class="text-sm text-muted mb-3">${esc(a.cust || '')} · ${esc(a.model || '')} ${esc(a.grade || '')} · ${salesName(a.sales)}</p>
    <div class="flex flex-wrap gap-2 mb-2">${why.map(w => `<button class="btn btn-sm ${m.pick === w ? 'btn-dark' : 'btn-ghost'}" data-act="cl-back-pick" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>
    <textarea id="cl-why" class="w-full p-2 rounded border border-line" rows="3" placeholder="รายละเอียด (เช่น FOC ใบสั่งแต่ง 16,600 แต่ในเงื่อนไขลง 10,000)" style="background:var(--surface)">${esc(m.note || '')}</textarea>
    <div class="mt-4 flex gap-2 justify-end"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="cl-back">ส่งกลับ</button></div>`;
}
async function claimSet(id, fn, ok, act, note) {
  const r = await claimFresh('bookings', id, ok); if (!r) return false;
  const c = fn({ ...(r.claim || {}) }); if (!c) return false;
  c.hist = [...((r.claim && r.claim.hist) || []), { act, at: new Date().toISOString(), by: S.me.name || '', role: actor().role || '', note: note || '' }].slice(-30);
  r.claim = c; r.log = [...(r.log || []), { ...actor(), act, note: note || '' }].slice(-40);
  return write('bookings', id, r);
}
function claimBatchId(D, br) { const t = new Date(), p = n => String(n).padStart(2, '0'); return `CR-${br || 'AT'}-${String(t.getFullYear()).slice(2)}${p(t.getMonth() + 1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`; }
function claimPrint(b, D) {
  const xs = D.at.filter(a => claimOf(a) && claimOf(a).batch === b && claimOf(a).status === 'ok'); if (!xs.length) return;
  const c0 = claimOf(xs[0]), M = v => v === null || v === undefined || v === '' ? '–' : money(v);
  const rows = xs.map((a, i) => { const s = c0 && claimOf(a).snap || claimSnap(a, D); return [String(i + 1), `${a.model || ''} ${a.grade || ''} ${a.color || ''}\n${s.vin || ''}`, a.cust || '', s.inv ? `${s.inv} · ${fmtD(s.idate)}` : '–', s.ddate ? fmtD(s.ddate) : '–', s.pf ? fmtD(s.pf) : '–', M(s.margin), M(s.disc), M(s.foc), M(s.bal)]; });
  const sum = k => xs.reduce((t, a) => t + num((claimOf(a).snap || {})[k]), 0);
  rows.push(['', `รวม ${xs.length} คัน`, '', '', '', '', money(sum('margin')), money(sum('disc')), money(sum('foc')), money(sum('bal'))]);
  const spec = { title: 'อนุมัติเบิกค่าคอม', sub: 'ผู้จัดการยืนยันแล้ว · รอผู้บริหารอนุมัติ', font: '"Sarabun"', fs: 13, letter: { lines: brLetter(xs[0].br), logo: hondaLogo(), logoH: 26 },
    meta: [`ชุด ${b}`, `รอบ ${fmtM(c0.round)}`, `พิมพ์ ${fmtD(todayISO())}`, 'เอกสารภายใน'],
    blocks: [{ kv: [['ที่ปรึกษาการขาย', String(salesName(xs[0].sales)).replace(/<[^>]*>/g, ''), 'ผจก. ยืนยันในระบบ', `${c0.ok_by || ''} ${fmtDT(c0.ok_at)}`]] },
      { items: { cols: ['#', 'รถ / VIN', 'ลูกค้า', 'ใบกำกับ', 'ส่งมอบ', 'ชำระครบ', 'Margin', 'ส่วนลด', 'FOC', 'เหลือ/เกิน'], widths: [0.04, 0.2, 0.16, 0.12, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08], rows } },
      { note: 'แนบ: ใบอนุมัติการขายรายคัน · สลิป/ใบเสร็จรับเงิน · ใบสั่งแต่ง · ผู้บริหารตรวจและเซ็นบนกระดาษ' },
      { sign: ['ที่ปรึกษาการขาย', 'ผู้จัดการฝ่ายขาย', 'ผู้บริหาร'] }] };
  openDoc(spec, docName('อนุมัติเบิกค่าคอม', b, todayISO()));
}
Object.assign(ACTIONS, {
  'cl-tab'(el) { claimState(derive()).tab = el.dataset.v; render(); },
  'cl-pick'(el) { const st = claimState(derive()); st.sel.has(el.dataset.id) ? st.sel.delete(el.dataset.id) : st.sel.add(el.dataset.id); render(); },
  'cl-send-open'() { S.modal = { kind: 'clsend' }; render(); },
  async 'cl-send'() {
    const D = derive(), st = claimState(D), m = S.modal; if (!m || m.busy || !isSales()) return;
    const xs = [...st.sel].map(id => D.at.find(a => a.id === id)).filter(a => a && isMine(a.sales)); if (!xs.length) return;
    m.busy = true; render();
    const batch = claimBatchId(D, xs[0].br); let n = 0;
    for (const a of xs) {
      const c0 = claimOf(a); if (!atVin(a) || !payFullDate(a) || commGaps(a, D).length || (c0 && c0.status !== 'back')) continue;   // fully paid, complete, never claimed
      const snap = claimSnap(a, D), prev = claimOf(a);
      if (await claimSet(a.id, c => ({ ...c, status: 'sent', round: st.round, batch, sent_at: new Date().toISOString(), sent_by: S.me.name || a.sales, resend: !!(prev && prev.status === 'back'), snap, back_why: null }),
        r => !r.claim || r.claim.status === 'back', 'ส่งเบิกค่าคอม', `รอบ ${fmtM(st.round)} · ชุด ${batch}`)) n++;
    }
    st.sel = new Set(); S.modal = null; st.tab = 'sent'; toast(n ? `ส่งเบิกแล้ว ${n} คัน รอ ผจก. ยืนยัน` : 'ส่งไม่สำเร็จ', n ? 'good' : 'bad'); render();
  },
  async 'cl-ok'(el) {
    if (!claimApprover()) return;
    const D = derive(), b = el.dataset.b, xs = D.at.filter(a => claimOf(a) && claimOf(a).batch === b && claimOf(a).status === 'sent' && claimScopeOk(a));
    let n = 0;
    for (const a of xs) if (await claimSet(a.id, c => ({ ...c, status: 'ok', snap: claimSnap(a, D), ok_at: new Date().toISOString(), ok_by: S.me.name || '', ok_role: actor().role || '' }), r => r.claim && r.claim.status === 'sent' && r.claim.batch === b, 'ผจก. ยืนยันเบิกค่าคอม', `ชุด ${b}`)) n++;
    toast(n ? `ยืนยันแล้ว ${n} คัน · เข้าใบสรุปรอบของเซลล์แล้ว` : 'ยืนยันไม่สำเร็จ', n ? 'good' : 'bad'); render();
  },
  // 11/12: confirm one car of a set (the rest of the set waits)
  async 'cl-ok-one'(el) {
    if (!claimApprover()) return;
    const D = derive(), a = D.at.find(x => x.id === el.dataset.id), c = a && claimOf(a); if (!a || !c || c.status !== 'sent' || !claimScopeOk(a)) return;
    el.disabled = true;
    const ok = await claimSet(a.id, x => ({ ...x, status: 'ok', snap: claimSnap(a, D), ok_at: new Date().toISOString(), ok_by: S.me.name || '', ok_role: actor().role || '' }), r => r.claim && r.claim.status === 'sent' && r.claim.batch === c.batch, 'ผจก. ยืนยันเบิกค่าคอม (รายคัน)', `ชุด ${c.batch}`);
    toast(ok ? `ยืนยันแล้ว · ${a.cust || ''} เข้าใบสรุปรอบของเซลล์แล้ว` : 'ยืนยันไม่สำเร็จ', ok ? 'good' : 'bad'); render();
  },
  // 11/12: a seller re-sends one car from the "sent back" tab (new set, marked ส่งใหม่)
  async 'cl-resend'(el) {
    if (!isSales()) return; const D = derive(), st = claimState(D), a = D.at.find(x => x.id === el.dataset.id), c0 = a && claimOf(a);
    if (!a || !isMine(a.sales) || !c0 || c0.status !== 'back') return;
    if (!atVin(a) || !payFullDate(a) || commGaps(a, D).length) { toast('ข้อมูลยังไม่ครบ ส่งเบิกไม่ได้', 'bad'); return; }
    el.disabled = true; const batch = claimBatchId(D, a.br), round = c0.round || st.round;
    const ok = await claimSet(a.id, c => ({ ...c, status: 'sent', round, batch, sent_at: new Date().toISOString(), sent_by: S.me.name || a.sales, resend: true, snap: claimSnap(a, D), back_why: null }),
      r => r.claim && r.claim.status === 'back', 'ส่งเบิกค่าคอม (แก้แล้วส่งใหม่)', `รอบ ${fmtM(round)} · ชุด ${batch}`);
    toast(ok ? 'ส่งเบิกแล้ว รอ ผจก. ยืนยัน' : 'ส่งไม่สำเร็จ', ok ? 'good' : 'bad'); render();
  },
  // 11/12: the manager sets the commission set to the accounting set (the sale terms' campaign and privileges)
  async 'cl-com-acct'(el) {
    const a = atById(el.dataset.id), c = a && claimOf(a); if (!a || !c || !dealComMgr(a)) return;   // the manager on a sent car, or the executive fixing an approved sheet
    const d = a.rec.deal || {}; el.disabled = true;
    const com = { campaign_id: d.campaign_id || 'pending', ...Object.fromEntries(COM_PRIV.map(k => [k, d[k] ?? null])), priv_custom: comTypedPriv(termsCtxAt(a, derive()), d), ...actor(), src: S.role.role === 'exec' ? 'ผู้บริหารแก้ให้ตรงกับบัญชี' : 'ผจก. แก้ให้ตรงกับบัญชี' };
    if (await saveFlow(a, { deal: { ...d, com, com_hist: [...(d.com_hist || []), d.com || { ...dealComPick(d, a), at: null }].slice(-20) } }, 'ผจก. แก้แคมเปญค่าคอมให้ตรงกับบัญชี')) toast('แก้ให้ตรงกับบัญชีแล้ว · กดยืนยันคันนี้ต่อได้', 'good');
    render();
  },
  'cl-back-open'(el) { if (!claimApprover()) return; S.modal = { kind: 'clback', id: el.dataset.id, pick: '', note: '' }; render(); },
  'cl-back-pick'(el) { const m = S.modal; const t = document.getElementById('cl-why'); if (t) m.note = t.value; m.pick = el.dataset.v; render(); },
  async 'cl-back'() {
    const m = S.modal, t = document.getElementById('cl-why'), note = (t && t.value || '').trim(), why = [m.pick, note].filter(Boolean).join(' · ');
    if (!why) { toast('ใส่เหตุผลที่ส่งกลับ', 'bad'); return; }
    const ok = await claimSet(m.id, c => ({ ...c, status: 'back', back_why: why, back_at: new Date().toISOString(), back_by: S.me.name || '' }), r => r.claim && r.claim.status === 'sent', 'ผจก. ส่งกลับเบิกค่าคอม', why);
    if (ok) { S.modal = null; toast('ส่งกลับให้เซลล์แก้แล้ว'); } render();
  }
});
document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || t.dataset.cl !== 'round') return; const st = claimState(derive()); st.round = t.value; st.sel = new Set(); render(); });
