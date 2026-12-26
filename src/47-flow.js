// ---------- one AT Honda booking: documents, IDS match, and the ordered delivery steps
const FIN_STATUS = ['รอยื่น', 'รอผล', 'ผ่าน', 'ไม่ผ่าน'];
const MODEL_CODES = { 'CITY': ['CT'], 'CITY e:HEV': ['CT'], 'CITY HATCHBACK': ['CH'], 'CITY HATCHBACK e:HEV': ['CH'], 'CIVIC e:HEV': ['CV'], 'HR-V e:HEV': ['HR'], 'CR-V e:HEV': ['CR'], 'ACCORD e:HEV': ['AC', 'AH'], 'e:N2': ['EN', 'E2'], 'STEP WGN e:HEV': ['SW', 'SP'], 'BR-V': ['BR'], 'AVANCIER': ['AV'] };
// the FOC list and the fee tables: the database copy when there is one, otherwise the file shipped with the site (foc.json / fees.json)
function refStatic(k) {
  const d = S.ref.get(k); if (d) return d;
  refStatic.p = refStatic.p || {}; refStatic.v = refStatic.v || {};
  if (!refStatic.p[k]) { refStatic.p[k] = 1; fetch(k + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j) { refStatic.v[k] = j; render(); } }).catch(() => {}); }
  return refStatic.v[k] || null;
}
// 16/12: an item whose FOC cost changed in the FOC list after it was put in the work order (e.g. DVP-03 3,000 → 2,900 on 15/12)
function poFocNow(x, a) {
  if (!x || x.hon || x.gift || x.svc || (x.grp && !x.gp) || !(num(x.cost) > 0) || /ไม่พ่นสี/.test(x.note || '')) return null;
  const rows = focCatalog().filter(o => focFits(o, a.model));
  // 22/12: an item typed by hand with a part number that is in the FOC list is checked against that list too
  const o = x.gp ? rows.find(o => o.name === x.grp) : x.auto ? rows.find(o => o.name === x.auto && (!x.part || !o.part || o.part === x.part)) : x.custom && x.part && /^\w{5}-\w{3}-\w{3}/.test(x.part) ? rows.find(o => o.part && o.part === x.part) : null;
  if (!o || o.cost === null || o.cost === undefined || o.cost === '') return null;
  return num(o.cost) !== num(x.cost) ? num(o.cost) : null;
}
function focCatalog() {
  const d = refStatic('foc');
  if (!d || !d.cols) return [];
  if (focCatalog.cache && focCatalog.cache.src === d) return focCatalog.cache.rows;
  const rows = d.rows.map(r => { const o = {}; d.cols.forEach((c, i) => { o[c] = r[i]; }); const m = /^ATG\s+(ATG-\S+)/.exec(o.src || ''); if (m && !o.part) o.part = m[1]; return o; });
  focCatalog.cache = { src: d, rows };
  return rows;
}
// 11/12: City / City Hatchback share one FOC code for the Turbo and the e:HEV; a row marked for one of them (note "สำหรับรุ่น TURBO" /
// "สำหรับรุ่น e: HEV", "ไม่สามารถติดตั้งกับ รุ่น Turbo", a DVP set named eHEV) is offered only for that engine
function focFits(i, model) {
  const hev = /e:hev/i.test(model || ''), t = `${i.note || ''} ${i.name || ''}`;
  // 11/12: a row for every model that some models cannot take (note "ติดตั้งไม่ได้กับรุ่น AVANCIER / e:N2 / …")
  const nx = t.match(/ติดตั้งไม่ได้กับรุ่น\s*([^·]+)/);
  if (nx && nx[1].split(/[\/,]/).map(w => w.trim().toUpperCase()).filter(Boolean).some(w => String(model || '').toUpperCase().startsWith(w))) return false;
  if (/สำหรับรุ่น\s*turbo/i.test(t) && hev) return false;
  if (/สำหรับรุ่น\s*e\s*:?\s*hev/i.test(t) && !hev) return false;
  if (/ไม่สามารถติดตั้ง[^·]*turbo/i.test(t) && !hev && /^CITY/i.test(model || '')) return false;
  // City sedan only (DVP-01 petrol / DVP-02 e:HEV); City Hatchback has one package (DVP-03) for both (12/12: it vanished for e:HEV)
  if (i.cat === 'DVP Package' && /^CITY/i.test(model || '') && !/HATC/i.test(model || '') && /ehev|e:hev/i.test(i.name || '') !== hev && /CITY/i.test(i.name || '') && !/HATC/i.test(i.name || '')) return false;
  return true;
}
// the owner sales, the branch admin, or the manager of the booking's branch (the executive: every branch)
const canEditBooking = a => isMine(a.sales) || adminOwns(a) || canApproveBr(a.br);
// a step can be done when it is the next one, or when IDS already delivered the car this month (late update) and the step is still missing:
// the sales / admin must fill the earlier steps in, nothing else blocks them
function stepOpen(a, k) { return (fixOn(a) && !a.flow.done[k] && k !== 'confirmed') || a.flow.next === k || (k === 'po' && !a.flow.done.po && !a.flow.history) || (!!a.flow.lateUpdate && !a.flow.done[k] && !a.flow.history && k !== 'delivered' && k !== 'confirmed'); }
function stepAllowed(a, k) {
  const p = perms();
  if (!p.write || a.cancelled) return false;
  if (k === 'confirmed') return canApproveBr(a.br);
  if (k === 'delivered') return adminOwns(a) || canApproveBr(a.br) || canApproveBr(a.delivBr);   // the branch admin (or a manager) records the delivery; the sales only look (ตกลง 2/11)
  if (k === 'assign') return canAllocBr(a.br) || adminOwns(a);
  return canEditBooking(a);
}
// admin and up fix the delivery steps of a booking already invoiced (DL) or delivered (10/11): the same forms as before
// delivery, missing steps can be filled and saved steps changed (old values kept); sales never; after the manager
// confirmed the commission only the branch manager / executive
const atInvoiced = a => !!(a && a.match && (a.match.recs || []).some(x => x.kind === 'dl'));
function fixOk(a) {
  if (!a || !a.flow || a.cancelled || a.demo || isSales() || !perms().write) return false;
  if (!(a.done || a.flow.history || a.flow.lateUpdate || a.flow.done.delivered || atInvoiced(a))) return false;
  if (!(adminOwns(a) || canApproveBr(a.br) || canApproveBr(a.delivBr))) return false;
  return !(a.flow.done.confirmed && !canApproveBr(a.br));
}
function fixOn(a) { return !!(a && S.modal && S.modal.fix === a.id) && fixOk(a); }
// the PO can be changed after delivery too, with the reason written down (11/11); the admin fix mode needs no reason
// 22/12: from the 2nd change (before payment) the seller still edits, but the save becomes a request (99-poreq.js)
function poRO(a) { return isSales() && !fixOn(a) && (poLocked(a) || poPaid(a)); }   // after delivery: admin and above only (11/11)
// 1/12: the seller changes the accessories / gift list once after saving it, and only before the payment is confirmed; then the admin and up
function poPaid(a) { return !!(a.flow && a.flow.done && a.flow.done.down); }
function poSalesUsed(a) { const po = a.rec.flow && a.rec.flow.po; return poPaid(a) || !!(po && po.at && num(po.sales_edits) >= 1); }
function poSalesNote(a) { const po = a.rec.flow && a.rec.flow.po; if (!isSales() || !po || !po.at || poLocked(a)) return ''; return `<div class="text-xs text-muted mt-1">${poPaid(a) ? 'ยืนยันชำระเงินแล้ว · แก้รายการของแถม (FOC) ไม่ได้แล้ว' : num(po.sales_edits) >= 1 ? 'แก้รายการของแถมไปแล้ว · แก้อีกได้ก่อนยืนยันชำระเงิน โดยส่งเป็นคำขอแก้ รอแอดมิน / ผู้จัดการอนุมัติ' : 'แก้รายการของแถมได้อีก 1 ครั้ง ก่อนยืนยันชำระเงิน'}</div>`; }
function poWhyNeed(a) { return poLocked(a) && !fixOn(a); }
// the branch manager can allocate a car at any step, without the deposit receipt or the finance approval (13/10)
function mgrAssign(a) { return !!(a && perms().write && !a.cancelled && !a.done && !a.flow.done.assign && !a.flow.history && canApproveBr(a.br)); }
// trade-in at the down payment step: has an old car or not, brand / model / year, the price taken in (13/10)
function tradeFields(pre, v, idp) {
  const t = v.trade || '';
  return `<div class="mt-2"><div class="text-sm font-medium mb-1">ลูกค้ามีรถเก่าเทิร์นไหม</div><div class="flex gap-4 text-sm">
    <label class="flex items-center gap-1"><input type="radio" name="${idp}-tr" value="no" data-modal="${pre}.trade" ${t === 'no' ? 'checked' : ''}> ไม่มีรถเก่า</label>
    <label class="flex items-center gap-1"><input type="radio" name="${idp}-tr" value="yes" data-modal="${pre}.trade" ${t === 'yes' ? 'checked' : ''}> มีรถเก่า</label></div>
    ${t === 'yes' ? `<div class="grid sm:grid-cols-4 gap-3 mt-2">
      <div class="field"><label for="${idp}-tb">ยี่ห้อ</label><input id="${idp}-tb" data-modal="${pre}.t_brand" value="${esc(v.t_brand ?? '')}" placeholder="เช่น Toyota" autocomplete="off"></div>
      <div class="field"><label for="${idp}-tm">รุ่น</label><input id="${idp}-tm" data-modal="${pre}.t_model" value="${esc(v.t_model ?? '')}" placeholder="เช่น Vios" autocomplete="off"></div>
      <div class="field"><label for="${idp}-ty">ปี</label><input id="${idp}-ty" type="number" min="1980" max="2030" inputmode="numeric" data-modal="${pre}.t_year" value="${esc(v.t_year ?? '')}"></div>
      <div class="field"><label for="${idp}-tp">ราคารับซื้อ / ตีราคา (บาท)</label><input id="${idp}-tp" type="number" min="0" step="1000" inputmode="numeric" data-modal="${pre}.t_price" value="${esc(v.t_price ?? '')}"></div></div>` : ''}</div>`;
}
// returns the trade-in record, or a message saying what is missing
function tradeOf(v, idp) {
  if (v.trade !== 'yes' && v.trade !== 'no') return { err: 'เลือกว่าลูกค้ามีรถเก่าเทิร์นหรือไม่', id: null };
  if (v.trade === 'no') return { rec: { has: false } };
  const brand = String(v.t_brand || '').trim(), model = String(v.t_model || '').trim(), year = parseInt(v.t_year, 10) || null, price = num(v.t_price);
  if (!brand) return { err: 'ใส่ยี่ห้อรถเก่า', id: idp + '-tb' };
  if (!model) return { err: 'ใส่รุ่นรถเก่า', id: idp + '-tm' };
  if (!year || year < 1980 || year > 2030) return { err: 'ใส่ปีรถเก่า', id: idp + '-ty' };
  if (!price) return { err: 'ใส่ราคารับซื้อ / ตีราคา', id: idp + '-tp' };
  return { rec: { has: true, brand, model, year, price } };
}
function tradeText(t) { return !t ? '' : t.has ? ` · รถเก่า ${esc(t.brand)} ${esc(t.model)} ${t.year} ตีราคา ${money(t.price)} บาท` : ' · ไม่มีรถเก่า'; }
function atModal(m, D) {
  const a = D.at.find(x => x.id === m.id);
  if (!a) return `<p>ไม่พบใบจอง</p><button class="btn btn-ghost" data-act="close">ปิด</button>`;
  const r = a.rec, p = perms();
  const mine = !isSales() || isMine(a.sales);
  if (m.po) return poEditor(m, a, D);
  if (m.edit) return editPanel(m, a);
  if (m.refund) return refundPanel(m, a);
  const imgs = [...(r.doc_imgs || []).map(id => ['ใบจอง', id]), ...(r.slip_imgs || []).map(id => ['สลิป', id]), ...((r.flow?.fin?.docs) || []).map(id => ['เอกสารไฟแนนซ์', id])];
  const rows = [...(a.custForm && a.custRen === 'spell' ? [['ชื่อลูกค้า', `${a.cust} (ตาม IDS) · ชื่อในฟอร์มสะกด "${a.custForm}"`]] : []), ['วันที่จอง', fmtD(a.date)], ['สาขา', `${a.br || ''} ${BR[a.br]?.name || ''}`], ['เซลล์เจ้าของ (AT)', `${a.sales || ''}${a.salesBr ? ` (สาขา ${a.salesBr})` : ''}`],
    ['สาขาที่ออกรถ', a.cross ? `${a.delivBr} · ขายข้ามสาขา: ยอดขายนับให้สาขา ${a.delivBr} ค่าคอมเป็นของ ${a.sales}` : null], ['ลงคิวใหม่เมื่อ', r.queue_date && r.queue_date !== r.booking_date ? `${fmtD(r.queue_date)} (เปลี่ยนรุ่น/สี)` : null], ['ลูกค้า', mine ? a.cust : 'ลูกค้าของเซลล์อื่น'],
    ['รุ่น', `${a.model} ${a.grade} ${a.color}${a.specFromIds ? ' (ตาม IDS)' : ''}`], ['ฟอร์ม AT ลงไว้', a.specFromIds ? `${a.atSpec.model} ${a.atSpec.grade} ${a.atSpec.color} · ระบบใช้รุ่นตาม IDS คิวเดิม` : null], ['เงื่อนไข', [r.purchase, r.finance].filter(Boolean).join(' · ')], ['ประกันภัย', r.insurance], ['ราคารถ', bookPriceLine(a, D)], ['ส่วนลด', money(r.discount)], ['FOC ที่ใช้ทั้งหมด', money(r.foc_total)],
    ['เบอร์โทรลูกค้า', r.phone || null], ['มัดจำ', r.deposit ? money(r.deposit) : (r.imported ? 'ไม่มีในฟอร์มเดิม' : '–')], ['แหล่งที่มา', r.source], ['Lead ID', r.lead_id], ['หมายเหตุ', r.note], ['ข้อความในฟอร์มเดิม', r.imported ? r.model_text : null]].filter(([, v]) => v !== null && v !== undefined && v !== '');
  const mm = a.match;
  const matchInfo = mm ? `<div class="p-3 rounded-lg text-sm" style="background:var(--surface-2)"><b>พบใน IDS</b>${mm.status === 'possible' ? ` <span style="color:var(--warn)">(ชื่อตรงแต่รุ่นใน IDS คือ ${esc(mm.idsModel)} ${esc(mm.idsGrade || '')})</span>` : ''}
      ${mm.recs.map(x => `<div>· ${{ booking: 'Booking IDS', stock: 'Stock IDS', dl: 'Invoice/DL' }[x.kind]} ${x.no ? `เลขที่ใบจอง <span class="code">${esc(x.no)}</span>` : ''} ${x.kind === 'dl' && mm.ddate ? `ส่งมอบ ${fmtD(mm.ddate)}` : ''} ${x.vin ? `<span class="code">${esc(x.vin)}</span>` : ''}</div>`).join('')}
      ${(mm.alt || []).map(x => `<div class="text-xs text-muted">${mm.moveAlt ? `ใบจอง IDS อีกสาขา (ลูกค้าย้ายสาขา · ระบบรวมให้เอง · ยกเลิกใบนี้ใน IDS) ${esc(x.br || '')}` : `เลขเดิมที่ IDS ออกใหม่แทน${mm.autoAlt ? ' (ระบบจับให้เอง)' : ''}`}: <span class="code">${esc(x.no || '')}</span> ${fmtD(x.date)}${x.row && x.row.ids ? ' · ' + esc(x.row.ids) : ''}</div>`).join('')}
      ${mm.manual ? `<div class="text-xs text-muted">จับคู่โดยคนยืนยัน · ${who(r.match_pick || {})} ${fmtDT(r.match_pick?.at)}</div>` : ''}
      ${a.specFromIds ? `<div class="text-xs text-muted">ใช้รุ่น เกรด สี ตาม IDS (ฟอร์ม AT ลงไว้ ${esc(a.atSpec.model)} ${esc(gradeShort(a.atSpec.model, a.atSpec.grade) || '')} ${esc(a.atSpec.color || '')}) คิวเดิม · ลูกค้าเปลี่ยนรุ่นให้แก้ใน IDS</div>` : ''}</div>
      ${a.specFromIds && a.active && canEditBooking(a) && perms().write ? `<div class="mt-1"><button class="btn btn-ghost btn-sm" data-act="ids-wrong" data-id="${esc(a.id)}" data-key="${esc((r.match_pick && r.match_pick.key) || '')}" data-form="1">IDS คีย์ผิด → กลับไปใช้ตามฟอร์ม (${esc(a.atSpec.model)} ${esc(gradeShort(a.atSpec.model, a.atSpec.grade) || '')} ${esc(a.atSpec.color || '')})</button></div>` : ''}
      ${a.idsWrong ? idsWrongBox(a) : ''}
      ${a.matchAsk ? matchAskBox(a) : ''}`
    : (a.cancelled || a.demo ? '' : `<div class="p-3 rounded-lg text-sm" style="background:var(--bad-soft);color:var(--bad)">ยังไม่พบใบจองนี้ใน IDS ทั้ง Booking, Stock และ DL ของทั้ง 4 สาขา${a.ageDays !== null ? ` (จองมา ${a.ageDays} วัน)` : ''} เซลล์ต้องคีย์ลง IDS และแอดมินอัปโหลดไฟล์ล่าสุด</div>
      ${a.near ? nearBox(a) : ''}`);
  const multi = a.multi || a.multiOf ? `<div class="text-xs mt-1" style="color:var(--warn)">${a.multi ? `จอง 2 คัน: ${esc(a.multi.reason)}${a.multi.note ? ` · ${esc(a.multi.note)}` : ''}` : 'ลูกค้ารายนี้ลงใบจองเพิ่มอีกใบ'}</div>` : '';
  const canChange = p.write && canEditBooking(a) && !a.cancelled && !a.done && !a.change && !m.cancel;
  return `<div class="flex items-start justify-between gap-3 mb-3"><div><h2 class="font-head text-xl font-semibold">ใบจอง AT Honda</h2><div class="mt-1 flex flex-wrap gap-2">${matchChip(a)} ${a.row && !a.cancelled ? statusChip(BOOK_STATE, a.row.state) : ''}${claimChip(a)}${a.cross ? chip(`ขายข้ามสาขา ${a.salesBr} → ${a.delivBr}`, 'neutral') : ''}${a.multi || a.multiOf ? chip('จอง 2 คัน', 'warn') : ''}${a.change ? chip(a.change.type === 'cancel' ? 'รออนุมัติยกเลิก' : 'รออนุมัติแก้ไข', 'warn') : ''}</div>${multi}</div><button class="btn btn-ghost btn-sm" data-act="close">ปิด</button></div>
  ${nextStepBox(a, D, mine)}
  ${bkLockAlert(a, D)}${bkSpecOffBox(a, D)}
  ${bkOutCardBox(a, D)}
  <div class="grid md:grid-cols-[1fr_1.25fr] gap-5">
    <div class="flex flex-col gap-3 order-2 md:order-1">
      ${r.doc_url && mine ? `<a class="btn btn-ghost" href="${esc(r.doc_url)}" target="_blank" rel="noopener">เปิดรูปใบจองใน Google Drive</a><p class="text-xs text-muted -mt-1">ใบจองจากฟอร์มเดิมเก็บใน Drive หน้านี้ดึงรูปมาแสดงตรง ๆ ไม่ได้</p>` : ''}
      ${imgs.length && mine ? imgs.map(([t, id]) => `<div><div class="text-xs text-muted mb-1">${t}</div><div class="photo-pane" style="max-height:44vh"><img src="${imgSrc(id)}" alt="${t}" loading="lazy"></div></div>`).join('')
        : (!r.doc_url ? `<div class="p-4 rounded-lg text-sm text-muted" style="background:var(--surface-2)">${mine ? 'ไม่มีรูป' : 'รูปเอกสารเห็นได้เฉพาะเซลล์เจ้าของใบจองและผู้จัดการ'}</div>` : '')}
      <table class="tbl text-sm"><tbody>${rows.map(([k, v]) => `<tr><td class="text-muted nowrap">${k}</td><td style="white-space:pre-line">${esc(v || '–')}</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="flex flex-col gap-3 order-1 md:order-2">
      ${gformBox(m, a)}
      ${a.cancelled ? cancelledBox(m, a) : trInBox(a, D)}
      ${changeBox(m, a)}
      ${tradeDelivOpen(a) && !tradeComplete(tradeCur(a.rec)) ? '' : tradeEditBox(m, a)}
      ${mergedBox(a, D)}
      ${m.cancel ? cancelPanel(m, a) : ''}
      ${typeof cxWaitBox === 'function' ? cxWaitBox(m, a) : ''}
      ${ownerBox(m, a)}
      ${bkxBox(m, a)}
      ${a.custRen === 'rename' ? `<div class="p-3 rounded-lg text-sm" style="background:var(--warn-soft)"><b>เปลี่ยนชื่อผู้จอง:</b> จาก <b>${esc(a.custForm)}</b> เป็น <b>${esc(a.cust)}</b> <span class="text-muted">(ตาม IDS)</span></div>` : ''}${matchInfo}${dupAskBox(a)}
      ${a.cancelled ? '' : flowPanel(m, a, D)}
      <div class="text-xs text-muted">บันทึก ${fmtDT(r.created_at)} โดย ${who({ by: r.created_by, role: r.created_role })}</div>
      ${bookingHistory(a)}
      <div class="flex flex-wrap gap-2 justify-end">
        ${canChange ? `<button class="btn btn-ghost" data-act="edit-open" data-id="${esc(a.id)}">${canApproveBr(a.br) ? 'แก้ไขใบจอง' : 'แก้ไข / ขอแก้ไขใบจอง'}</button><button class="btn btn-ghost" data-act="cancel-open" data-id="${esc(a.id)}">${canApproveBr(a.br) ? 'ยกเลิกใบจอง' : 'ขอยกเลิกใบจอง'}</button>` : ''}
        ${canCxWait(a) && !a.rec.cancel_wait && !(S.modal.cxw && S.modal.cxw.id === a.id) ? `<button class="btn btn-ghost" style="color:var(--bad)" data-act="cxw-open" data-id="${esc(a.id)}">รอยกเลิกใบจอง</button>` : ''}
        ${canSwap(swapCtx(D, { atId: a.id })) ? `<button class="btn btn-ghost" data-act="swap-open" data-id="${esc(a.id)}">เปลี่ยนคัน</button>` : ''}
        ${p.write && p.request && (canEditBooking(a) || p.mgr) && a.row?.state === 'waiting' ? `<button class="btn btn-red" data-act="lock-open" data-bk="${esc(a.row.key)}">ขอล็อกรถ</button>` : ''}
      </div>
    </div>
  </div>`;
}
function flowPanel(m, a, D) {
  const f = a.rec.flow || {}, r = a.rec, fl = a.flow;
  const fix = fixOn(a), fixBtn = fixOk(a) ? `<button class="btn ${fix ? 'btn-dark' : 'btn-ghost'} btn-sm" data-act="flow-fix" data-id="${esc(a.id)}">${fix ? 'ปิดโหมดแก้ไข' : 'แก้ไขขั้นตอนส่งมอบ (แอดมิน)'}</button>` : '';
  const fixNote = fix ? `<div class="p-2 px-3 rounded-lg text-sm mb-2" style="background:var(--warn-soft)"><b>โหมดแก้ไขของแอดมิน</b> · ${a.flow.done.delivered || fl.lateUpdate || fl.history ? 'ส่งมอบแล้ว' : 'ออกใบกำกับแล้ว'}: เติมขั้นที่ยังขาดได้ หรือกด "แก้ไขข้อมูลขั้นนี้" ในขั้นที่ทำแล้ว ค่าเดิมเก็บไว้ในประวัติ</div>` : '';
  if (fl.history && !fix) return `<div class="p-3 rounded-lg text-sm" style="background:var(--surface-2)">ส่งมอบแล้ว${fl.deliveredDate ? ` ${fmtD(fl.deliveredDate)}` : ''} ก่อนเริ่มใช้ระบบนี้ เก็บไว้เป็นประวัติ${fixBtn ? `<div class="mt-2">${fixBtn}</div>` : ''}</div>${dealBox(a, m, D)}${discBox(a, m, D, 'deliv')}`;
  const step = (k, body) => {
    const done = fl.done[k] || (!fix && k !== 'confirmed' && fl.lateUpdate && FLOW.indexOf(k) <= FLOW.indexOf('delivered'));
    const cur = fl.next === k;
    const skip = k === 'po' && fl.poSkip && !done;
    const icon = skip ? `<span class="w-6 h-6 rounded-full grid place-items-center text-xs font-bold" style="background:var(--warn-soft, #fde9c8);color:var(--warn)" title="ข้ามไว้ก่อน">–</span>` : done ? `<span class="w-6 h-6 rounded-full grid place-items-center text-xs font-bold" style="background:var(--good);color:#fff">✓</span>` : `<span class="w-6 h-6 rounded-full grid place-items-center text-xs font-bold" style="background:${cur ? 'var(--warn)' : 'var(--surface-2)'};color:${cur ? '#fff' : 'var(--muted)'}">${FLOW.indexOf(k) + 1}</span>`;
    return `<div class="flex gap-3" id="fl-step-${k}"><div class="pt-0.5">${icon}</div><div class="flex-1 min-w-0 pb-3 border-b border-line"><div class="font-medium ${cur ? '' : done ? '' : 'text-muted'}">${FLOW_LABEL[k]}</div>${body || ''}${stepEditUI(a, m, k)}</div></div>`;
  };
  const can = k => stepAllowed(a, k) && stepOpen(a, k);
  const bookedBody = () => {
    if (fl.done.booked) return `<div class="text-sm text-muted">${fmtD(a.date)} · ใบเสร็จมัดจำ <span class="code">${esc(r.receipt_no)}</span>${r.deposit ? ` · ${money(r.deposit)} บาท` : ''}</div>`;
    return `<div class="text-sm text-muted">${fmtD(a.date)} · ยังไม่มีเลขที่ใบเสร็จมัดจำ ต้องใส่ก่อนไปขั้นถัดไป</div>
      ${canEditBooking(a) && perms().write ? `<div class="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end mt-1"><div class="field"><label for="fl-rc">เลขที่ใบเสร็จมัดจำ</label><input id="fl-rc" data-modal="receipt_no" value="${esc(m.receipt_no ?? r.receipt_no ?? '')}" autocomplete="off"></div>
      <div class="field"><label for="fl-dp">จำนวนเงินมัดจำ (บาท)</label><input id="fl-dp" type="number" min="0" step="100" inputmode="numeric" data-modal="deposit_in" value="${esc(m.deposit_in ?? (r.deposit || ''))}" placeholder="ไปขึ้นในค่าใช้จ่ายวันรับรถ"></div>
      <button class="btn btn-dark btn-sm" data-act="flow-booked" data-id="${esc(a.id)}">บันทึก</button></div>` : ''}`;
  };
  const finBody = () => {
    const fin = f.fin || {};
    if (isCash(r)) return '<div class="text-sm text-muted">ซื้อสด ไม่ต้องผ่านไฟแนนซ์</div>' + dealBox(a, m, D);
    if (fl.done.fin) return `<div class="text-sm text-muted">${esc(fin.company || r.finance || '')}${r.dsp ? ' · DSP (Double Smile Plus)' : ''} อนุมัติ ${fmtD(fin.date)} ${fin.docs?.length ? `· แนบ ${fin.docs.length} รูป` : ''} · ${who(fin)}</div>${finDocsN(r) ? finDocsEdit(a) : finDocsLater(a)}${dealBox(a, m, D)}`;
    const status = m.fin_status ?? r.fin_status ?? 'รอผล';
    const company = m.fin_company ?? fin.company ?? r.finance ?? '';
    return `<div class="text-sm text-muted mb-2">ยื่น ${esc(r.finance || '–')} สถานะตอนนี้ <b>${esc(r.fin_status || 'รอผล')}</b> · เมื่อผ่าน ให้ยืนยันบริษัทไฟแนนซ์และแนบใบอนุมัติ</div>
      ${stepAllowed(a, 'fin') ? `<div class="grid sm:grid-cols-3 gap-3 items-end">
        <div class="field"><label for="fl-fc">บริษัทไฟแนนซ์ (ยืนยัน)</label><select id="fl-fc" data-modal="fin_company">${opt(FINANCE, company, 'เลือก')}</select></div>
        ${/HLTC/i.test(company) ? `<label class="flex items-center gap-2 text-sm self-center"><input type="checkbox" class="w-5 h-5" data-modal="fin_dsp" ${(m.fin_dsp ?? r.dsp) ? 'checked' : ''}> DSP (Double Smile Plus)</label>` : ''}
        <div class="field"><label for="fl-fs">สถานะไฟแนนซ์</label><select id="fl-fs" data-modal="fin_status">${opt(FIN_STATUS, status)}</select></div>
        <div class="flex flex-col gap-1"><label class="btn btn-ghost btn-sm relative">${S.files.fin.length ? `แนบแล้ว ${S.files.fin.length} รูป` : 'แนบใบอนุมัติ'}<input type="file" accept="image/*" multiple data-file="fin" class="absolute w-px h-px opacity-0"></label></div>
      </div>
      <div class="mt-2 flex gap-2"><button class="btn btn-dark btn-sm" data-act="flow-fin" data-id="${esc(a.id)}">บันทึก</button>
      <span class="text-xs text-muted self-center">เลือก "ผ่าน" แล้วไปขั้นถัดไปได้ · ใบอนุมัติแนบภายหลังได้ แต่ต้องแนบก่อนส่งมอบ</span></div>` : ''}${dealBox(a, m, D)}`;
  };
  // delivered already (IDS DL) and not paid in the web: admin and above record the payment late (11/11)
  const downLate = fl.done.delivered && stepAllowed(a, 'down') && (!isSales() || fix);
  const downBody = () => (fl.done.down || payItems(a).length || can('down') || downLate) ? payBody(a, m, who, perms().write && (can('down') || downLate || (payItems(a).length > 0 && stepAllowed(a, 'down') && (!fl.done.delivered || fix)))) : '';
  const assignBody = () => {
    if (fl.done.assign && !(f.assign && f.assign.vin) && !(a.match && a.match.vin) && a.logVin) return `<div class="text-sm text-muted">IDS จัดสรรรถ <span class="code" data-act="car-open" data-vin="${esc(a.logVin)}" style="cursor:pointer;text-decoration:underline dotted">${esc(a.logVin)}</span> ให้ใบจองนี้แล้ว · รถออกจากไฟล์ Stock IDS ${a.logOut && a.logOut.d ? fmtD(a.logOut.d) : ''} (น่าจะออกใบกำกับแล้ว) · รอไฟล์ DL ยืนยัน</div>${bkLocks(a, D)}${swapHist(a)}`;
    if (fl.done.assign && !(f.assign && f.assign.vin)) return `<div class="text-sm text-muted">IDS จัดสรรรถ <span class="code">${esc(a.match.vin)}</span> ให้ใบจองนี้แล้ว (จากไฟล์ IDS)</div>${bkLocks(a, D)}${swapHist(a)}`;
    if (fl.done.assign) { const ac = D.cars.get(f.assign.vin); return `<div class="text-sm text-muted">รถ <span class="code">${esc(f.assign.vin)}</span>${ac ? ` · ${esc(ac.br)} · ${prodPlain(ac)}` : ''}${f.assign.pre ? ` ${chip('ข้อมูลก่อนเข้าระบบ', 'warn')}${f.assign.pre_note ? ` <span class="text-xs">${esc(f.assign.pre_note)}</span>` : ''}` : ''} · ${who(f.assign)}</div>${swapHist(a)}`; }
    if (!can('assign') && !mgrAssign(a)) return (fl.next === 'assign' ? '<div class="text-sm text-muted">รอแอดมินหรือผู้จัดการจัดสรรรถให้</div>' : '') + bkLocks(a, D);
    const lockCar = [...D.cars.values()].find(c => c.lock && c.lock.bkref && (c.lock.bkref === a.key || c.lock.bkref === a.row?.key));
    const cands = [...D.cars.values()].filter(c => c.spec === a.spec && (carLockOpen(c) || c === lockCar)).sort((x, y) => (y === lockCar) - (x === lockCar) || (y.age ?? 0) - (x.age ?? 0));
    const matchVin = a.match && a.match.vin;
    const val = m.assign_vin ?? (lockCar ? lockCar.vin : matchVin || '');
    return `<div class="grid sm:grid-cols-[1fr_auto] gap-2 items-end mt-1">
      <div class="field"><label for="fl-vin">หมายเลขตัวถัง</label><input id="fl-vin" class="code" maxlength="17" list="fl-vins" data-modal="assign_vin" value="${esc(val)}" placeholder="เลือกหรือพิมพ์ VIN">
        <datalist id="fl-vins">${cands.map(c => `<option value="${c.vin}">${c.br} · ${prodPlain(c)} · อายุ ${c.age ?? '–'} วัน${c === lockCar ? ' · ล็อกให้ใบจองนี้' : ''}</option>`).join('')}</datalist></div>
      <button class="btn btn-dark btn-sm" data-act="flow-assign" data-id="${esc(a.id)}">จัดสรรให้ ${esc(a.sales || '')}</button></div>
      ${m.assign_pre ? `<div class="p-3 rounded-lg text-sm mt-2" style="background:var(--warn-soft)">VIN <b class="code">${esc(m.assign_pre)}</b> ไม่มีใน Stock / ใบกำกับ IDS · บันทึกเป็น <b>ข้อมูลก่อนเข้าระบบ</b> ให้ ${esc(a.cust || '')} (${esc(specLabelText(a.spec))})?
        <div class="field mt-2"><label for="fl-pre-n">หมายเหตุ</label><input id="fl-pre-n" data-modal="assign_pre_note" value="${esc(m.assign_pre_note ?? 'รถทดลองขับ (Demo) นำมาขาย')}"></div>
        <div class="flex flex-wrap gap-2 mt-2"><button class="btn btn-red btn-sm" data-act="flow-assign-pre" data-id="${esc(a.id)}">ยืนยัน บันทึกเลขตัวถังนี้</button><button class="btn btn-ghost btn-sm" data-act="flow-assign-pre-no">ยกเลิก</button></div></div>` : ''}
      ${fl.next !== 'assign' ? '<div class="text-xs mt-1" style="color:var(--warn)">ผู้จัดการจัดสรรได้เลย ไม่ต้องรอใบเสร็จมัดจำหรือใบอนุมัติไฟแนนซ์ ขั้นที่ยังขาดเซลล์ใส่ภายหลัง</div>' : ''}
      ${bkLocks(a, D)}<div class="text-xs text-muted mt-1">${lockCar ? `รถที่ล็อกไว้ให้ใบจองนี้: ${lockCar.vin} · ${prodPlain(lockCar)}` : matchVin ? `IDS จัดสรรไว้แล้ว: ${matchVin}` : `รถว่างสเปกนี้ ${cands.length} คัน`}</div>${swapHist(a)}`;
  };
  const poBody = () => {
    const locked = poRO(a);
    if (fl.done.po) return `<div class="text-sm text-muted">สั่งแต่ง ${(f.po.items || []).length} รายการ ${fmtD(f.po.date)} · ${who(f.po)}${(f.po.hist || []).length ? ` · แก้ไขแล้ว ${f.po.hist.length} ครั้ง` : ''}${f.po.req && f.po.req.at ? ` · ${chip(f.po.req.tier === 'admin' ? 'รออนุมัติแก้ FOC' : 'รอผู้จัดการอนุมัติแก้ FOC', 'warn')}` : ''}</div>
      <div class="flex flex-wrap gap-2 mt-1"><button class="btn btn-ghost btn-sm" data-act="po-open" data-id="${esc(a.id)}">${locked || !stepAllowed(a, 'po') ? 'ดูใบแต่งรถ' : 'แก้ใบแต่งรถ'}</button><button class="btn btn-ghost btn-sm" data-act="po-print" data-id="${esc(a.id)}">พิมพ์ใบแต่งรถ</button><button class="btn btn-ghost btn-sm" data-act="ins-print" data-id="${esc(a.id)}">พิมพ์ใบแจ้งประกัน</button><button class="btn btn-ghost btn-sm" data-act="reg-print" data-id="${esc(a.id)}">พิมพ์ใบแจ้งจดทะเบียน</button>${discBtn(a, 'po')}</div>${poSalesNote(a)}${poWhyNeed(a) && stepAllowed(a, 'po') ? `<div class="text-xs text-muted mt-1">${locked ? 'ส่งมอบแล้ว แอดมินขึ้นไปแก้ใบแต่งรถได้ (ต้องใส่เหตุผล)' : 'ส่งมอบแล้ว แก้ใบแต่งรถได้ ต้องใส่เหตุผล'}</div>` : ''}${discBox(a, m, D, 'po')}`;
    if (fl.poSkip) return `<div class="text-sm" style="color:var(--warn)">ข้ามใบสั่งแต่งรถ ไว้ก่อน · ${who(f.po_skip)} ${fmtDT(f.po_skip.at)} · ยังไม่ได้ทำใบสั่งแต่งรถ</div>
      ${stepAllowed(a, 'po') && !locked ? `<div class="mt-1"><button class="btn btn-dark btn-sm" data-act="po-open" data-id="${esc(a.id)}">ทำใบสั่งแต่งรถ</button></div>` : ''}`;
    // delivered already (e.g. from the IDS DL file): admin and above can still make the order or skip it (11/11)
    if (poLocked(a) && stepAllowed(a, 'po')) return locked ? '<div class="text-xs text-muted mt-1">ส่งมอบแล้ว · แอดมินขึ้นไปทำหรือข้ามใบสั่งแต่งรถได้</div>' : `<div class="flex flex-wrap gap-2 mt-1"><button class="btn btn-dark btn-sm" data-act="po-open" data-id="${esc(a.id)}">ทำใบสั่งแต่งรถ</button><button class="btn btn-ghost btn-sm" data-act="po-skip" data-id="${esc(a.id)}">ข้ามใบสั่งแต่งรถ</button></div>
      <div class="text-xs text-muted mt-1">ส่งมอบแล้ว ไม่มีรายการแต่ง กด "ข้ามใบสั่งแต่งรถ" · มีรายการแต่ง กด "ทำใบสั่งแต่งรถ" (ต้องใส่เหตุผล)</div>`;
    return can('po') ? `<div class="flex flex-wrap gap-2 mt-1"><button class="btn btn-dark btn-sm" data-act="po-open" data-id="${esc(a.id)}">ทำใบสั่งแต่งรถ</button>${poLocked(a) ? '' : `<button class="btn btn-ghost btn-sm" data-act="po-skip" data-id="${esc(a.id)}">ข้ามใบสั่งแต่งรถไปก่อน</button>`}</div>
      <div class="text-xs text-muted mt-1">ยังไม่รู้รายการแต่ง กด "ข้ามใบสั่งแต่งรถไปก่อน" แล้วทำขั้นถัดไปได้ · ทำใบสั่งแต่งรถ ภายหลังได้จนถึงก่อนส่งมอบ</div>` : '';
  };
  const delivBody = () => {
    const dv = f.delivered || {};
    if (fl.done.delivered && dv.src === 'IDS' && !dv.plate) return `<div class="text-sm">ส่งมอบแล้วตาม IDS (DL) ${fmtD(dv.date)} · บันทึกเข้าระบบแล้ว</div>${stepAllowed(a, 'delivered') ? `<details class="mt-1"><summary class="text-sm cursor-pointer" style="color:var(--warn)">เพิ่มเลขทะเบียนป้ายแดง (ไม่บังคับ)</summary>${delivForm()}</details>` : ''}${commBody()}`;
    if (fl.done.delivered) return `<div class="text-sm text-muted">ส่งมอบ ${fmtD(dv.date)} · ป้ายแดง <span class="code">${esc(dv.plate)}</span>${(dv.ins || delivIns(a)) ? ` · ประกัน ${esc([(dv.ins || delivIns(a)).by, (dv.ins || delivIns(a)).kind].filter(Boolean).join(' '))}` : ''} · ${who(dv)}${dv.no_fin_doc ? ` · <span style="color:var(--warn)">ผู้บริหารอนุโลม ไม่แนบใบอนุมัติไฟแนนซ์</span>` : ''}</div><div class="text-sm text-muted">รถเก่าเทิร์น: ${esc(tradeLine(r))}</div>${commBody()}`;
    if (fl.lateUpdate) return `<div class="text-sm">ส่งมอบแล้วตาม IDS (DL) ${fmtD(fl.deliveredDate)}</div>${stepAllowed(a, 'delivered') ? `<details class="mt-1"><summary class="text-sm cursor-pointer" style="color:var(--warn)">เพิ่มเลขทะเบียนป้ายแดง (ไม่บังคับ)</summary>${delivForm()}</details>` : ''}${commBody()}`;
    if (!can('delivered')) return fl.next === 'delivered' && !stepAllowed(a, 'delivered') ? '<div class="text-sm text-muted">รอแอดมินสาขาบันทึกการส่งมอบ</div>' : '';
    return delivForm();
  };
  function delivForm() {
    const v = m.deliv || {}, dv = f.delivered || {};
    return `      <div class="grid sm:grid-cols-3 gap-3 items-end mt-1">
      <div class="field"><label for="fl-dd" class="req">วันที่ส่งมอบรถ (ลูกค้ารับรถจริง)</label><input id="fl-dd" type="date" data-modal="deliv.date" value="${esc(v.date ?? (fl.deliveredDate || (a.rec.inv_man && a.rec.inv_man.ddate) || ''))}" max="${todayISO()}"></div>
      <div class="field"><label for="fl-pl" class="req">เลขทะเบียนป้ายแดง</label><input id="fl-pl" data-modal="deliv.plate" value="${esc(v.plate ?? dv.plate ?? '')}" placeholder="เช่น ป-1234 นครปฐม" autocomplete="off"></div>
</div>
      ${delivInsLine(a)}
      ${(m.deliv = m.deliv || tradePre(r), tradeComplete(tradeCur(r)) ? `<div class="mt-2 text-sm">รถเก่าเทิร์น: <b>${esc(tradeLine(r))}</b> <span class="text-xs text-muted">ลงไว้แล้ว ไม่ต้องลงซ้ำ · แก้ที่ "รถเก่าเทิร์น" ในใบจอง</span></div>` : tradeDelivFields('deliv', m.deliv, 'fl', tradeCur(r), true))}
      <button class="btn btn-dark btn-sm mt-2" data-act="flow-deliver" data-id="${esc(a.id)}">บันทึกส่งมอบ</button>`;
  };
  const commBody = () => commForm(a, m, D, fl.done.confirmed || !canEditBooking(a), !fl.done.confirmed);
  const confBody = () => {
    if (fl.done.confirmed) return `<div class="text-sm text-muted">ยืนยัน ${fmtDT(f.confirm.at)} · ${who(f.confirm)} พร้อมเข้าขั้นตอนจ่ายค่าคอม</div>`;
    return can('confirmed') ? `<div class="mt-1"><button class="btn btn-red btn-sm" data-act="flow-confirm" data-id="${esc(a.id)}">ยืนยันเพื่อทำค่าคอม</button></div>` : (fl.next === 'confirmed' ? '<div class="text-sm text-muted">รอผู้จัดการยืนยัน (พี่อั้มหรือนุช)</div>' : '');
  };
  const planRow = canEditBooking(a) && !fl.done.delivered && !a.done ? `<div class="grid sm:grid-cols-[1fr_auto] gap-2 items-end mb-1"><div class="field"><label for="fl-plan">วันนัดรับรถ</label><input id="fl-plan" type="date" data-modal="plan" value="${esc(m.plan ?? r.delivery_plan ?? '')}"></div>
      <button class="btn btn-ghost btn-sm" data-act="plan-save" data-id="${esc(a.id)}">บันทึกวันนัด</button></div><p class="text-xs text-muted mb-2">มีวันนัดรับรถแล้ว ล็อกรถจะถือไว้จนส่งมอบ ไม่ต้องปลดทุก 15 วัน</p>` : (r.delivery_plan ? `<p class="text-sm mb-2">วันนัดรับรถ ${fmtD(r.delivery_plan)}</p>` : '');
  return `<section data-flow-steps><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><h3 class="font-head font-semibold">ขั้นตอนส่งมอบ</h3>${fixBtn}</div>${fixNote}${planRow}${invManBox(a, D)}
    ${step('booked', bookedBody())}${step('fin', finBody())}${step('assign', assignBody())}${step('po', poBody())}${step('down', downBody())}${step('delivered', delivBody() + discBox(a, m, D, 'deliv'))}${flowCommBox(a, D)}</section>`;
}

// 30/11: step 7 (manager confirms) is gone: the manager confirms the commission once, in "อนุมัติค่าคอม" (sent by the sales).
// The booking shows where its commission claim is instead (an old step-7 confirmation stays as a note)
function flowCommBox(a, D) {
  const fl = a.flow, f = a.rec.flow || {}, c = typeof claimOf === 'function' ? claimOf(a) : null;
  if (!(fl.done.delivered || fl.lateUpdate) && !c) return '';
  const gaps = !c && typeof commGaps === 'function' ? commGaps(a, D) : [];
  const st = c ? `${claimChip(a)}${c.status === 'back' && c.back_why ? ` <span class="text-xs" style="color:var(--warn)">${esc(c.back_why)}</span>` : ''}${c.ok_at ? ` <span class="text-xs text-muted">ยืนยัน ${fmtDT(c.ok_at)}</span>` : ''}`
    : gaps.length ? `${chip('ค่าคอม: ข้อมูลยังไม่ครบ', 'warn')} <span class="text-xs text-muted">${gaps.map(esc).join(' · ')}</span>` : chip('ค่าคอม: พร้อมเบิก · เซลล์ยังไม่ส่ง', 'neutral');
  const old = f.confirm && f.confirm.at ? `<div class="text-xs text-muted mt-1">ผู้จัดการยืนยัน (ขั้นเดิม) ${fmtDT(f.confirm.at)}</div>` : '';
  return `<div class="mt-3 p-3 rounded-lg border border-line"><div class="flex flex-wrap items-center gap-2"><b class="text-sm">เบิกค่าคอม</b>${st}
    <button class="text-xs underline ml-auto" data-act="nav" data-view="comm">${isSales() ? 'ไปหน้าค่าคอม' : 'ไปหน้าอนุมัติค่าคอม'}</button></div>${old}</div>`;
}
// ---------- PO: accessories order (ใบแต่งรถ)
// the insurance / registration / discount lines come from the sale terms (and the booking), first rows of the PO
// fee tables from the sheet (ref/fees): registration by person / company, insurance premium by plan years and year
function feeGrp(a, what) {
  const m = String(a.model || '').toUpperCase(), g = String(a.grade || '').toUpperCase();
  if (m.includes('CITY HATCH')) return 'cityHb';
  if (m.startsWith('CITY')) return what === 'ins' && !m.includes('E:HEV') ? 'cityTurbo' : 'city';
  if (m.startsWith('CIVIC')) return what === 'ins' && /(^|\s)EL(\s|$)/.test(g) && !g.includes('EL+') ? 'civicEL' : m.includes('E:HEV') ? 'civic' : 'civic15';
  if (m.startsWith('ACCORD')) return m.includes('E:HEV') ? 'accord' : 'accord15';
  if (m.startsWith('CR-V')) return m.includes('E:HEV') ? 'crv' : 'crv15';
  if (m.startsWith('HR-V')) return 'hrv';
  if (m.startsWith('STEP')) return 'step';
  if (m.startsWith('AVANCIER')) return what === 'ins' ? 'avancier' : 'crv';   // 3/12 HAIB078: own premiums, registration as CR-V
  if (m.startsWith('E:N2')) return 'en2';
  if (m.startsWith('BR-V')) return 'brv';
  if (m.startsWith('WR-V')) return 'wrv';
  return '';
}
// the insurance shown at delivery comes from the sale terms (11/11); the insurance / registration lines themselves are on the PO
function delivIns(a) { const d = (a.rec && a.rec.deal) || {}, r = a.rec || {}; const by = d.ins1_by || r.insurance || '', kind = d.ins1_kind || r.insurance_kind || ''; return by || kind ? { by: by || null, kind: kind || null } : null; }
function delivInsLine(a) {
  const x = delivIns(a);
  return `<div class="mt-2 text-sm">ประกันภัยชั้น 1 + พ.ร.บ.: ${x ? `<b>${esc([x.by, x.kind].filter(Boolean).join(' · '))}</b> <span class="text-xs text-muted">ตามเงื่อนไขการขาย · ประกันภัยและค่าจดทะเบียนอยู่ในใบสั่งแต่งรถ</span>` : '<span style="color:var(--warn)">ยังไม่เลือกประกันในเงื่อนไขการขาย</span>'}</div>`;
}
function feeReg(a, type) { const f = refStatic('fees'), r = f && f.reg && f.reg[feeGrp(a, 'reg')]; return r ? r[type === 'นิติบุคคล' ? 1 : 0] : 0; }
function feeIns(a, yr, d) {
  const f = refStatic('fees'), t = f && f.ins && f.ins[feeGrp(a, 'ins')], plan = d.ins3_by ? 3 : d.ins2_by ? 2 : 1;
  const r = t && t[plan]; return r && r[yr - 1] ? Math.round(r[yr - 1]) : 0;
}
// the insurance / registration / discount lines come from the sale terms (and the booking), first rows of the PO
function poAuto(a, po) {
  const d = a.rec.deal || {}, r = a.rec, out = [];
  const by1 = d.ins1_by || (['AT แถม', 'Honda แถม', 'ลูกค้าซื้อ'].includes(r.insurance) ? r.insurance : '');
  const ins = (key, by, yr, c) => by && out.push({ key, by, name: `${by === 'ลูกค้าซื้อ' ? '' : 'ฟรี'}ประกันภัยชั้น 1 + พ.ร.บ. ปีที่ ${yr}${c ? ` (${c})` : ''}`, fee: by === 'AT แถม', def: by === 'AT แถม' ? feeIns(a, yr, { ...d, ins1_by: by1 }) : 0 });
  ins('ins1', by1, 1, d.ins1_kind || r.insurance_kind || ''); ins('ins2', d.ins2_by, 2, d.ins2_kind || ''); ins('ins3', d.ins3_by, 3, d.ins3_kind || '');
  if (d.reg_by === 'AT แถม') out.push({ key: 'reg', by: d.reg_by, name: `ฟรีค่าจดทะเบียน (${d.reg_type || 'บุคคลธรรมดา'})`, fee: true, def: feeReg(a, d.reg_type) });   // paid by the customer: not on the PO
  // the latest saved sale terms decide (11/11): the booking form's discount only when no terms are saved yet
  // finance: the booking form's discount goes to the down discount first (11/11)
  const fin = !isCash(r), disc = d.at ? num(d.disc) : fin ? 0 : num(r.discount), ddisc = d.at ? num(d.down_disc) : fin ? num(r.discount) : 0;
  if (disc > 0) out.push({ key: 'disc', by: '', name: 'ส่วนลด', amt: disc });
  if (ddisc > 0) out.push({ key: 'ddisc', by: '', name: 'ส่วนลดดาวน์', amt: ddisc });
  if (po && po.ucare) out.push({ key: 'ucare', by: 'Honda', name: UCARE });
  return out;
}
// 11/12: a fee line with no cost typed in (e.g. registration turned to AT แถม after the order was saved) takes the fee table's amount
const poAcVal = (po, x) => { const v = ((po && po.ac) || {})[x.key]; return v === undefined || v === null || v === '' ? Number(x.def) || 0 : Number(v) || 0; };
const poAutoCost = (a, po) => poAuto(a, po).reduce((n, x) => n + (x.fee ? poAcVal(po, x) : 0), 0);
const poCharge = x => x.cpay ? (x.cprice !== undefined && x.cprice !== '' ? Number(x.cprice) || 0 : (/^ATG-/.test(x.part || '') || x.custom ? 0 : Number(x.sale) || 0)) : 0;
const poFocCost = x => { if (x.hon) return 0; const c = (Number(x.cost) || 0) * (Number(x.qty) || 1); return x.cpay ? (x.cpart ? Math.max(0, c - poCharge(x)) : 0) : c; };
const poChargeNote = x => x.cpay ? (x.cpart ? 'เรียกเก็บบางส่วน ' : 'ลูกค้าชำระเพิ่ม ') + money(poCharge(x)) : '';
// the items sold most often: a chip searches the FOC list (q) or adds a typed line (cost can be filled in) (31/10)
const POFREQ = [{ l: 'ฟิล์ม XTRA-COLE Ceramic Air', q: 'xtra-cole' }, { l: 'พ่นกันสนิม 1 ครั้งก่อนส่งมอบ' }, { l: 'เคลือบสี 1 ครั้งก่อนส่งมอบ' }, { l: 'พ่นฆ่าเชื้อโรคก่อนส่งมอบ' }, { l: 'พรมปูพื้น', q: 'พรมปูพื้น' }, { l: 'ผ้ายางปูพื้น', q: 'ผ้ายาง' },
  { l: 'ถาดท้ายฮอนด้า', q: 'ถาดท้าย' }, { l: 'บัตรน้ำมัน' }, { l: 'เซ็นเซอร์ถอย',q:'สัญญาณกะระยะหลัง' }, { l: 'กล้องหน้า', q: 'กล้อง' }, { l: 'ชุดเซฟตี้', q: 'safety set' }, { l: 'ฟรีเช็กระยะค่าแรง ค่าอะไหล่ 5ปี หรือ 100,000 กม.' }, { l: 'ฟรีเช็กระยะค่าแรง ค่าอะไหล่3ปี หรือ 60,000 กม.' }];
// the frequent list: the back-office list (ref/gifts, shared with the quotation page) when it has rows, otherwise the built-in one above
function poFreq() { const r = ((S.ref.get('gifts') || {}).rows || []).filter(x => x && String(x.label || '').trim() && x.active !== false); return r.length ? r.map(x => /^fix/i.test(x.mode || '') ? { l: x.label, c: Number(x.cost) || 0 } : { l: x.label, q: String(x.q || '').trim() || x.label }) : POFREQ; }
// Ultimate Care as a line of the order: AT pays → it needs its value (ทุน); Honda gives it → tick the box instead of keying a value
const poUlt = x => !!(x && (x.ult || /ultimate\s*care/i.test(x.name || '')));
// บัตรน้ำมันที่ Honda ออก (2/12: ลูกค้า Back Order HR-V รับบัตรน้ำมัน 10,000) เซลล์พิมพ์เองแล้วติ๊ก Honda แถม → ไม่นับ FOC · บัตรน้ำมันที่ AT ซื้อแถมไม่ต้องติ๊ก (นับ FOC ตามทุน)
const poFuel = x => !!(x && /บัตร\s*(เติม)?\s*น้ำมัน/.test(x.name || ''));
// Ultimate Care price list (ref/ucare, from the sheet tab "Ultimate Care"): the active row that fits the car's family and engine
function ucRows() { const d = S.ref.get('ucare') || refStatic('ucare') || {}; return (d.rows || []).filter(r => r && r.active !== false); }
function ucFor(a) {
  if (!a) return null; const m = String(a.model || '').toUpperCase(), fam = { cityTurbo: 'city', civic15: 'civic', crv15: 'crv', accord15: 'accord', civicEL: 'civic' }, g = feeGrp(a, 'reg'), key = fam[g] || g, hev = /E:HEV|E:N2|STEP/.test(m);
  const hit = ucRows().filter(r => String(r.grp || '').split(',').map(x => x.trim()).includes(key) && (/hev|^ev/i.test(String(r.engine || '')) === hev));
  return hit[0] || null;
}
// ใต้ช่องหมายเลขอะไหล่: ระบบจับคู่ให้ (ตรวจได้) · ยังไม่มีรหัส → ปุ่มเลือกจากรายการ FOC ที่ใกล้เคียง (4/12)
function poPartHint(x, i, a, ro) {
  if (x.auto && x.part) return `<span class="text-muted" style="display:block;font-size:11px;line-height:1.3;font-family:inherit">ระบบจับคู่: ${esc(typeof x.auto === 'string' ? x.auto : x.part)}${x.ptag ? ' ' + esc(x.ptag) : ''}</span>`;
  if (x.part || x.svc || x.ult || x.hon || !x.custom || typeof focGuess !== 'function') return '';
  const g = focGuess(x, a.model, a.grade);
  if (!g || g.svc || g.part) return '';
  if (!g.cands || !g.cands.length) return '<span style="display:block;font-size:11px;line-height:1.3;color:var(--warn);font-family:inherit">ไม่มีรหัส · ไม่พบในรายการ FOC</span>';
  return `<span style="display:block;font-size:11px;line-height:1.3;color:var(--warn);font-family:inherit">ไม่มีรหัส · เลือก:</span>${g.cands.map((c, k) => ro ? '' : `<button class="btn btn-ghost btn-sm block text-left mt-0.5" style="font-family:inherit;font-size:11px;padding:2px 6px" data-act="po-part" data-i="${i}" data-part="${esc(c.part || '')}" data-name="${esc(c.name)}">${esc(c.part || c.vendor || '')} · ${esc(c.name)} · ทุน ${money(c.cost)}</button>`).join('')}`;
}
const poPart = x => [x.part || x.vendor || '', x.ptag || ''].filter(Boolean).join(' ');
const poStd = a => ['รับประกันคุณภาพรถ 3 ปี หรือ 100,000 กม.', 'บริการช่วยเหลือฉุกเฉิน 24 ชม. 3 ปี หรือ 100,000 กม.', 'ฟรีค่าแรงเช็คระยะ 10,000–20,000 กม.', ...(/e:HEV/i.test(a.model || '') ? ['รับประกันแบตเตอรี่ไฮบริด 10 ปี', 'รับประกันระบบไฮบริด 5 ปี'] : [])];
const UCARE = 'Ultimate Care รับประกันคุณภาพเพิ่ม 2 ปี หรือ 40,000 กม.';
function poDraft(a) {
  const po = (a.rec.flow && a.rec.flow.po) || {};
  const d = { items: (po.items ? (typeof focFill === 'function' ? focFill(po.items, a.model, a.grade) : po.items) : (typeof qbkPoItems === 'function' ? qbkPoItems(a) : [])).map(x => ({ ...x })), date: po.date || todayISO(), ddate: po.ddate || a.rec.delivery_plan || '', dtime: po.dtime || '', by: po.by_name || a.sales || '', note: po.note || '', ac: { ...(po.ac || {}) }, ucare: !!po.ucare };
  return poDraftFees(a, d);   // 11/12: a saved order too, for a fee line added later in the sale terms
}
function poDraftFees(a, p) { poAuto(a, p).forEach(x => { if (x.fee && x.def && (p.ac[x.key] === undefined || p.ac[x.key] === '')) p.ac[x.key] = x.def; }); return p; }
// 24/12: a package from the quotation page came without the "first line carries the set price" mark (gp): the set price was hidden
// ("รวมในชุด" on every line) and the set was missing from the sale-approval sheet. The first line of each set gets it.
function poGpFix(items) { const seen = new Set(); (items || []).forEach(x => { if (x && x.grp && !seen.has(x.grp)) { seen.add(x.grp); if (!items.some(y => y.grp === x.grp && y.gp)) x.gp = true; } }); return items; }
function poEditor(m, a, D) {
  ucRows();   // starts loading the Ultimate Care list so the button finds the price
  const po = m.po, codes = [...(MODEL_CODES[a.model] || []), 'OT', 'ALL'];
  // 24/12: mats that come with the car cost 0 in the open order too (not only once saved), so the totals are right at once
  if (po && Array.isArray(po.items) && typeof poCarGift === 'function') po.items.forEach(x => { if (!x.grp && !x.hon && poCarGift(a.model, x.name, x.vendor) && (Number(x.cost) || 0) !== 0) { x.cost = 0; x.sale = 0; x.gift = true; } });
  if (po && Array.isArray(po.items)) poGpFix(po.items);
  const cat = focCatalog();
  const q = (m.poq || '').trim().toLowerCase();
  // 24/12: spaces / hyphens / dots ignored ("xtra cole" finds "XTRA-COLE Ceramic Air"); every word of a search must be found
  const nz = t => String(t || '').toLowerCase().replace(/[\s\-_.]/g, '');
  const hits = cat.filter(x => codes.includes(x.model) && focFits(x, a.model) && (!q || q.split('|').map(w => w.trim()).filter(Boolean).some(w => { const hay = nz(`${x.name} ${x.part || ''} ${x.cat || ''}`); return x.name.toLowerCase().includes(w) || (x.part || '').toLowerCase().includes(w) || (x.cat || '').toLowerCase().includes(w) || hay.includes(nz(w)) || w.split(/\s+/).every(t => hay.includes(nz(t))); }))).sort((x, y) => (/^(DVP|แพ็คเกจ|ชุดอะไหล่)/.test(y.cat || '')) - (/^(DVP|แพ็คเกจ|ชุดอะไหล่)/.test(x.cat || ''))).slice(0, 60);
  const cost = poAutoCost(a, po) + po.items.reduce((n, x) => n + poFocCost(x), 0);
  const sale = po.items.reduce((n, x) => n + (Number(x.sale) || 0) * (Number(x.qty) || 1), 0);
  const focBudget = Number(a.rec.foc_total) || 0;
  const ro = poRO(a) || !stepAllowed(a, 'po');
  const vin = atVin(a), car = vin ? (carIdsFill(carAny(vin, D), D) || {}) : {};
  return `<div class="flex items-start justify-between gap-3 mb-3"><div><h2 class="font-head text-xl font-semibold">ใบสั่งแต่งรถ</h2><p class="text-sm text-muted">${esc(a.cust)} · ${esc(a.model)} ${esc(a.grade)} ${esc(a.color)} · รหัสรุ่นในรายการ FOC: ${codes.slice(0, -2).join(', ') || '–'}</p>
      <p class="text-sm mt-1">หมายเลขตัวถัง <span class="code">${esc(vin || 'ยังไม่จัดสรรรถ')}</span> · หมายเลขเครื่องยนต์ <span class="code">${esc(car.engine || '–')}</span></p>${poWhyNeed(a) ? (ro ? '<p class="text-xs mt-1" style="color:var(--warn)">ส่งมอบแล้ว แอดมินขึ้นไปแก้ได้ เซลล์ดูและพิมพ์ได้อย่างเดียว</p>' : '<p class="text-xs mt-1" style="color:var(--warn)">ส่งมอบแล้ว แก้ได้ ต้องใส่เหตุผลที่แก้ (เก็บในประวัติ)</p>') : ''}</div>
    <button class="btn btn-ghost btn-sm" data-act="po-back">กลับ</button></div>
  ${typeof poReqBox === 'function' ? poReqBox(a, m) : ''}
  <div class="grid md:grid-cols-[1.1fr_1fr] gap-5">
    <div class="flex flex-col gap-3">
      <div class="grid sm:grid-cols-2 gap-3">
        <div class="field"><label for="po-date">วันที่สั่งอุปกรณ์</label><input id="po-date" type="date" data-modal="po.date" value="${esc(po.date)}" ${ro ? 'disabled' : ''}></div>
        <div class="field"><label for="po-by">ผู้สั่งอุปกรณ์</label><input id="po-by" data-modal="po.by" value="${esc(po.by)}" ${ro ? 'disabled' : ''}></div>
        <div class="field"><label for="po-dd">วันที่ส่งมอบ</label><input id="po-dd" type="date" data-modal="po.ddate" value="${esc(po.ddate)}" ${ro ? 'disabled' : ''}></div>
        <div class="field"><label for="po-dt">เวลา</label><input id="po-dt" type="time" data-modal="po.dtime" value="${esc(po.dtime)}" ${ro ? 'disabled' : ''}></div>
      </div>
      <table class="tbl text-sm"><thead><tr><th>ลำดับ</th><th>ชื่ออุปกรณ์อะไหล่</th><th>หมายเลขอะไหล่ / ผู้ขาย</th><th class="text-right">จำนวน</th><th class="text-right">ทุน FOC</th><th>ลูกค้าจ่ายเพิ่ม</th><th></th></tr></thead>
        <tbody>${poAuto(a, po).map(x => `<tr style="background:var(--surface-2)"><td class="text-muted">★</td><td>${esc(x.name)}${x.amt ? ` <b class="num">${money(x.amt)}</b>` : ''}</td><td class="text-xs">${esc(x.by || 'จากเงื่อนไขการขาย')}</td><td class="text-right">1</td><td class="num text-right">${x.fee ? `<input type="number" min="0" data-modal="po.ac.${x.key}" value="${esc((po.ac || {})[x.key] ?? '')}" placeholder="ทุน FOC" class="w-24 text-right" ${ro ? 'disabled' : ''} style="background:transparent;border-bottom:1px solid var(--line)">` : `<span class="text-muted text-xs">${x.by === 'Honda แถม' ? 'Honda แถม ไม่คิด FOC' : x.by === 'ลูกค้าซื้อ' ? 'ลูกค้าชำระ ไม่คิด FOC' : '–'}</span>`}</td><td></td><td></td></tr>`).join('')}${po.items.map((x, i) => `<tr><td class="num">${i + 1}</td><td style="min-width:160px">${ro || x.grp ? esc(x.name) : `<input data-modal="po.items.${i}.name" value="${esc(x.name)}" class="w-full" style="background:transparent;border-bottom:1px solid var(--line)">`}${ro ? (x.rem ? `<div class="text-xs text-muted">หมายเหตุ: ${esc(x.rem)}</div>` : '') : `<input data-modal="po.items.${i}.rem" value="${esc(x.rem || '')}" placeholder="หมายเหตุ (ถ้ามี)" aria-label="หมายเหตุรายการ ${i + 1}" class="w-full text-xs mt-1" style="background:transparent;border-bottom:1px dashed var(--line)">`}</td>
          <td class="code text-xs">${x.custom && !ro ? `<input data-modal="po.items.${i}.part" value="${esc(x.part || '')}" placeholder="หมายเลขอะไหล่" class="w-28" style="background:transparent;border-bottom:1px solid var(--line)">` : esc(poPart(x) || '–')}${poPartHint(x, i, a, ro)}</td>
          <td class="text-right">${ro || x.grp ? esc(x.qty) : `<input type="number" min="1" data-modal="po.items.${i}.qty" value="${esc(x.qty)}" class="w-12 text-right" style="background:transparent;border-bottom:1px solid var(--line)">`}</td>
          <td class="num text-right">${(() => { const nv = ro ? null : poFocNow(x, a); return nv === null ? '' : `<div class="text-xs" style="color:var(--warn)">รายการ FOC ตอนนี้ ${money(nv)} (ในใบ ${money(x.cost)})</div><button class="btn btn-ghost btn-sm" data-act="po-foc-sync" data-i="${i}" data-v="${nv}">อัปเดตตามรายการ FOC</button>`; })()}${x.grp && !x.gp ? '<span class="text-muted text-xs">รวมในชุด</span>' : x.custom && !ro ? `${poUlt(x) || poFuel(x) ? `<label class="text-xs flex items-center gap-1 justify-end"><input type="checkbox" data-modal="po.items.${i}.hon" ${x.hon ? 'checked' : ''}> Honda แถม${poFuel(x) ? ' (Back Order)' : ''}</label>` : ''}${x.hon ? '<span class="text-muted text-xs">Honda แถม · ไม่นับ FOC</span>' : !x.grp && (x.gift || (typeof poCarGift === 'function' && poCarGift(a.model, x.name, x.vendor))) ? '<span class="num font-semibold">0</span><span class="block text-xs" style="color:var(--good)">ฟรี · แถมมากับรถ</span>' : `<input type="number" min="0" aria-label="ทุน FOC" data-modal="po.items.${i}.cost" value="${esc(x.cost || '')}" placeholder="${poUlt(x) ? 'มูลค่า (ทุน)' : 'ทุน FOC'}" class="w-24 text-right" style="background:transparent;border-bottom:1px solid var(--line)">`}` : x.hon ? '<span class="text-muted text-xs">Honda แถม</span>' : x.gift ? '0 <span class="block text-xs" style="color:var(--good)">ฟรี · แถมมากับรถ</span>' : money((Number(x.cost) || 0) * (Number(x.qty) || 1))}</td>
          <td>${x.grp && !x.gp ? '' : `<label class="text-xs flex items-center gap-1"><input type="checkbox" data-modal="po.items.${i}.cpay" ${x.cpay ? 'checked' : ''} ${ro ? 'disabled' : ''}> ชำระเพิ่ม</label>${x.cpay ? `<label class="text-xs flex items-center gap-1"><input type="checkbox" data-modal="po.items.${i}.cpart" ${x.cpart ? 'checked' : ''} ${ro ? 'disabled' : ''}> เรียกเก็บบางส่วน</label><input type="number" min="0" aria-label="ราคาที่เรียกเก็บลูกค้า" data-modal="po.items.${i}.cprice" value="${esc(x.cprice !== undefined && x.cprice !== '' ? x.cprice : (poCharge(x) || ''))}" placeholder="ราคาเรียกเก็บ" class="w-24 text-right" ${ro || !(x.cpart || /^ATG-/.test(x.part || '') || x.custom) ? 'readonly' : ''} style="background:transparent;border-bottom:1px solid var(--line)">` : ''}`}</td>
          <td>${ro ? '' : `<button class="btn btn-ghost btn-sm" data-act="po-del" data-i="${i}" aria-label="ลบรายการ ${i + 1}" ${x.grp ? 'title="ลบทั้งชุด"' : ''}>×</button>`}</td></tr>`).join('') || '<tr><td colspan="7" class="text-muted">ยังไม่มีรายการ เลือกจากรายการ FOC ทางขวา หรือเพิ่มเอง</td></tr>'}</tbody></table>
      ${(() => { // ทุนรวม = ส่วนลด + ส่วนลดดาวน์ + ทุน FOC (อุปกรณ์ ประกัน/ค่าจดที่ AT แถม) · Margin รวม = จากเงื่อนไขการขาย → เหลือ / เกิน (11/11)
        const dd = a.rec.deal || {}, disc = poAuto(a, po).reduce((n, x) => n + (num(x.amt) || 0), 0), all = cost + disc;
        // 11/12: the seller sees the commission set's margin; others the accounting's, with the commission figure when it differs
        const cm = dd.at && typeof dealCom === 'function' ? dealCom(a) : null, mg = dd.at ? (isSales() && cm ? num(cm.margin) : num(dd.margin)) : null, left = mg === null ? null : mg - all;
        return `<div class="text-sm p-3 rounded-lg" style="background:var(--surface-2)">ทุนรวม <b class="num">${money(all)}</b> บาท <span class="text-xs text-muted">(ส่วนลด ${money(disc)} + ทุน FOC ${money(cost)})</span> · Margin รวม ${mg === null ? '<span class="text-muted">ยังไม่มีเงื่อนไขการขาย</span>' : `<b class="num">${money(mg)}</b> บาท${!isSales() && cm && !cm.same ? ` <span class="text-xs" style="color:var(--warn)">(ค่าคอมเซลล์ ${money(cm.margin)})</span>` : ''}`}${left === null ? '' : ` → <b style="color:var(--${left < 0 ? 'bad' : 'good'})">${left < 0 ? 'เกิน' : 'เหลือ'} ${money(Math.abs(left))}</b> บาท`}
          <div class="text-xs text-muted mt-1">ราคาขายอุปกรณ์ ${money(sale)} บาท${focBudget ? ` · FOC ที่เซลล์ลงในใบจอง ${money(focBudget)} บาท` : ''}</div></div>`; })()}
      <div class="text-sm p-3 rounded-lg border border-line"><div class="font-medium mb-1">รายการมาตรฐานที่มากับตัวรถ</div><ul class="list-disc pl-5">${poStd(a).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        </div>
      <div class="field"><label for="po-note">หมายเหตุ</label><input id="po-note" data-modal="po.note" value="${esc(po.note)}" ${ro ? 'disabled' : ''}></div>
      ${!ro && typeof poReqMode === 'function' && poReqMode(a) ? `<div class="field"><label for="po-why" class="req">เหตุผลที่ขอแก้ (ส่งให้แอดมิน / ผู้จัดการอนุมัติ)</label><input id="po-why" data-modal="poWhy" value="${esc(m.poWhy || '')}" autocomplete="off"></div>` : ''}
      ${!ro && poWhyNeed(a) ? `<div class="field"><label for="po-why" class="req">เหตุผลที่แก้หลังส่งมอบ (บังคับ · เก็บในประวัติ)</label><input id="po-why" data-modal="poWhy" value="${esc(m.poWhy || '')}" placeholder="เช่น ลูกค้าเปลี่ยนฟิล์ม / ลงรายการตกหล่น" autocomplete="off"></div>` : ''}
      ${(() => { const h = (a.rec.flow && a.rec.flow.po && a.rec.flow.po.hist) || []; return h.length ? `<details class="text-xs"><summary class="cursor-pointer text-muted">ประวัติการแก้ใบแต่งรถ ${h.length} ครั้ง</summary><div class="mt-1 flex flex-col gap-1">${h.map((x, i) => { const nx = h[i + 1] || a.rec.flow.po; return `<div>${fmtDT(nx.at)} · ${who(nx)}${nx.why ? ` · <b>เหตุผล:</b> ${esc(nx.why)}` : ''}<div class="text-muted">ก่อนแก้: ${esc((x.items || []).join(', '))}</div></div>`; }).join('')}</div></details>` : ''; })()}
      <div class="flex flex-wrap gap-2">${ro ? '' : `<button class="btn btn-red" data-act="po-save" data-id="${esc(a.id)}">${typeof poReqMode === 'function' && poReqMode(a) ? 'ส่งขอแก้' : 'บันทึกใบสั่งแต่งรถ'}</button><button class="btn btn-ghost" data-act="po-custom">+ เพิ่มรายการเอง</button>`}<button class="btn btn-ghost" data-act="po-print" data-id="${esc(a.id)}">พิมพ์ใบแต่งรถ</button></div>
    </div>
    <div class="flex flex-col gap-2">
      <div><div class="text-xs text-muted mb-1">ใช้บ่อย</div><div class="flex flex-wrap gap-1">${poFreq().map((f, i) => `<button class="btn btn-ghost btn-sm" data-act="po-quick" data-i="${i}" ${ro ? 'disabled' : ''}>${esc(f.l)}</button>`).join('')}</div></div>
      <div class="field"><label for="po-q">ค้นหาในรายการ FOC (${cat.length ? cat.length + ' รายการ' : 'ยังไม่มีรายการ'})</label><input id="po-q" type="search" data-modal="poq" value="${esc(m.poq || '')}" placeholder="เช่น ฟิล์ม, พรม, 08P"></div>
      <div class="flex flex-col gap-1 max-h-[55vh] overflow-auto pr-1">${hits.map(x => { const pp = poPaint(x); return `<button class="pick text-left text-sm" data-act="po-add" data-name="${esc(x.name)}" ${ro ? 'disabled' : ''}>
        <span class="flex-1 min-w-0">${esc(x.name)}<span class="block text-xs text-muted">${esc(x.cat || '')} · ${esc(x.part || x.vendor || '')} · ${typeof poCarGift === 'function' && poCarGift(a.model, x.name, x.vendor) ? `<b style="color:var(--good)">ฟรี · แถมมากับรถ</b> (ราคาปกติ ${money(x.cost)})` : `ทุน ${money(x.cost)} · ขาย ${money(x.sale)}`}${x.note ? `<span class="block">${esc(x.note)}</span>` : ''}</span></span></button>${pp ? `<button class="btn btn-ghost btn-sm self-start -mt-1 mb-1" data-act="po-add" data-name="${esc(x.name)}" data-nopaint="1" ${ro ? 'disabled' : ''}>↳ แบบไม่พ่นสี · ทุน ${money(num(x.cost) - pp)} · ขาย ${money(num(x.sale) - pp)}</button>` : ''}`; }).join('') || `<p class="text-sm text-muted">${cat.length ? 'ไม่พบรายการที่ค้นหา' : 'รายการ FOC ยังไม่ได้นำเข้า'}</p>`}</div>
    </div>
  </div>`;
}
// 14/12: a part whose list price includes painting ("ค่าพ่นสี 2,640.-" in its note, before VAT): the paint with VAT, to take off for "ไม่พ่นสี"
function poPaint(x) { const m = String((x && x.note) || '').match(/ค่า(?:พ่น|ทำ)สี\s*([\d,]+(?:\.\d+)?)/); const v = m ? Number(m[1].replace(/,/g, '')) : 0; return v > 0 ? Math.round(v * 1.07) : 0; }
const poNoPaintName = n => String(n).replace(/\s*\/?\s*รวมค่า(?:พ่น|ทำ)สี(?:ที่ศูนย์)?/g, '').trim() + ' / ไม่รวมค่าพ่นสี';
// the accessories order for the parts team, saved as a PDF or a picture
function printPO(a) {
  const po = (S.modal && S.modal.po) || poDraft(a);
  const vin = atVin(a), car = vin ? (carIdsFill(carAny(vin, derive()), derive()) || {}) : {};
  const au = poAuto(a, po).map(x => [x.name + (x.amt ? ` ${money(x.amt)}` : ''), '', '1', x.by]);
  const lines = [...au, ...po.items.map(x => [x.name, poPart(x), String(x.qty), [x.note, String(x.rem || '').trim(), poChargeNote(x)].filter(Boolean).join(' · ')])];
  const rows = [...lines.map((l, i) => [String(i + 1), ...l]), ...Array.from({ length: Math.max(0, 15 - lines.length) }, (_, i) => [String(lines.length + i + 1), '', '', '', ''])];
  const spec = { title: 'ใบสั่งแต่งรถ', brTag: a.br, sub: `บริษัท เอที ฮอนด้า ออโตโมบิล จำกัด สาขา${BR[a.br]?.name || ''}`, blocks: [
    { kv: [['วันที่สั่งอุปกรณ์', fmtD(po.date), 'พนักงานขาย', a.sales || ''], ['เลขที่ใบจอง', a.no || '', 'ชื่อลูกค้า', a.cust || ''], ['รุ่นรถ', a.model || '', 'แบบรถ / สีรถ', `${a.grade || ''} / ${a.color || ''}`],
      ['วันที่ส่งมอบ', `${fmtD(po.ddate)} ${po.dtime || ''}`, 'ผู้สั่งอุปกรณ์', po.by || ''], ['หมายเลขตัวถัง', vin || '', 'หมายเลขเครื่องยนต์', car.engine || '']] },
    { h: 'รายการแต่งอุปกรณ์' },
    { items: { cols: ['ลำดับ', 'ชื่ออุปกรณ์อะไหล่', 'หมายเลขอะไหล่', 'จำนวน', 'หมายเหตุ'], widths: [0.08, 0.44, 0.24, 0.1, 0.14], rows } },
    { h: 'รายการมาตรฐานที่มากับตัวรถ' }, { note: poStd(a).map(t => '• ' + t).join('\n') },
    ...(po.note ? [{ note: `หมายเหตุ: ${po.note}` }] : []),
    { sign: ['ผู้สั่งอุปกรณ์', 'ผู้จัดการฝ่ายขาย', 'ฝ่ายอะไหล่ / ผู้ติดตั้ง'] }] };
  const back = S.modal && S.modal.kind === 'at' ? { ...S.modal } : { kind: 'at', id: a.id };
  openDoc(spec, docName('ใบสั่งแต่งรถ', a.cust, vin || ''), back);
}
