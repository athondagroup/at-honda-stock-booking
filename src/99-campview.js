
// ---------- รายงานสรุปแคมเปญ (บัญชี › รายงานสรุปแคมเปญ), 27/10
// Base = every car the WEB says was invoiced in the chosen period (no waiting for Honda's file). The Honda file (Dealer Incentive Report
// + payout files) is joined by VIN. Campaign comes from two places: the one the admin chose (sale terms) and the match from the file
// (ref/honda_pay.picks, also what "ใช้แคมเปญจากไฟล์" saves when the file is imported).
function ccRef() { return S.ref.get("honda_pay") || { v: {} }; }
function ccData(D) {
  const [from, to] = periodRange(D.today), months = periodMonths(from, to), br = rptBr(), at = rptByVin(D), picks = ccRef().picks || {};
  const fileRows = months.flatMap(m => rptRows(fmtM(m))), fileBy = new Map(fileRows.map(r => [r.vin, r]));
  const inv = new Map();
  (D.X.inv || []).forEach(i => { const d = i.idate ? String(i.idate).slice(0, 10) : ''; if (i.vin && !i.company && d && d >= from && d <= to && (!br || i.br === br)) inv.set(String(i.vin).toUpperCase(), i); });
  const list = [];
  inv.forEach((i, vin) => {
    const f = fileBy.get(vin) || null, a = at.get(vin), d = a && a.rec && a.rec.deal, pk = picks[vin], delivered = rptWebDelivered(D, vin);
    const row = f ? { ...f } : { vin, br: i.br, name: (a && a.model) || i.model || '', camp: '', opt: '', st: delivered ? 'DELIVERED' : 'ALLOCATED', date: i.idate, hasDir: false, hasPay: false, pay: 0, est: 0, acts: [], actAmt: 0, toDel: false };
    const real = d && d.at && d.campaign_id && !['pending', 'none'].includes(d.campaign_id);
    const nb = !a && f ? rptNoBkHit(f, D) : null;
    const re = !f ? ccReissue(D, vin, i, a, { cust: a ? a.cust : i.cust }) : null, reK = re && ['same', 'new', 'unk'].includes(re.kind) ? re.kind : '';
    if (!row.pay && !row.est && real) row.est = Number(d.margin_honda) || 0;
    else if (!row.pay && !row.est && nb) row.est = Number(nb.sup) || 0;   // no booking: the campaign matched to the file      // the admin's campaign: its money from the sale terms
    if (reK) { row.opt = re.opt; row.camp = re.camp; row.pay = 0; row.est = 0; row.actAmt = 0; row.acts = []; row.hasDir = !!re.opt; }   // money and option belong to the old month
    row.tot = row.pay + row.est + row.actAmt;
    const nouse = !real && d && d.at && d.campaign_id === 'none', src = real ? 'admin' : pk && pk.cid ? 'file' : nb ? 'file' : nouse ? 'nouse' : '', pend = !src && !!d && d.campaign_id === 'pending';
    const mc = rptMoneyCheck(row, a, D, false), fpend = !!(f && (!f.opt || /รอเลือก/.test(f.opt))), sp = d && d.camp_special ? (String(d.camp_letter || '').trim() ? 'letter' : 'wait') : '', mism = !!(f && f.opt && !fpend && !sp && real && campFeats(d.campaign) !== campFeats(f.opt));   // 13/12: Honda not chosen yet, or a letter case, is not a mismatch
    // the campaign that fits the option written in Honda's file (only for the admin who may apply it)
    let sug = null;
    if ((!src || mism) && a && f && f.opt && rptEditCan(a.br) && dealAdmin(a)) { const opts = campOptions(termsCtxAt(a, D)).opts.filter(y => y.ok && !['pending', 'none', 'other'].includes(y.value)); sug = rptSuggestOne(opts, f.opt, f.camp, a.model); }
    const why = src || pend ? '' : !a ? 'ไม่พบใบจองที่ผูกกับ VIN นี้' : !d ? 'ใบจองยังไม่มีเงื่อนไขการขาย' : !d.at ? 'เงื่อนไขการขายยังไม่ได้บันทึก' : 'ยังไม่ได้เลือกแคมเปญในเงื่อนไขการขาย';
    list.push({ nb: nb ? campFull(nb) : '', vin, br: i.br, row, a, inv: i, delivered, adv: !delivered, src, pend, why, sp, spLetter: sp ? String(d.camp_letter || '') : '', spWait: !!(sp && f && f.opt && !fpend && campFeats(d.campaign) !== campFeats(f.opt)), re: reK, reFrom: reK ? re.from : '', prov: !!re && re.kind === 'prov', miss: !!re && re.kind === 'miss', missWhy: re && re.kind === 'miss' ? re.why : [], nochoose: !src && !pend, mism, sug, money: mc, cust: a ? a.cust : i.cust || '' });
  });
  // in Honda's file for the period but not among the web's invoices of the period: no invoice in the web at all, or invoiced on another date
  const extra = fileRows.filter(r => !inv.has(r.vin)).map(r => { const a = at.get(r.vin), w = D.invByVin.get(r.vin), wd = w && w.idate ? String(w.idate).slice(0, 10) : '';
    return { vin: r.vin, br: r.br, row: r, a, inv: null, webInv: wd, extra: true, delivered: false, adv: false, src: '', cust: a ? a.cust : (w && w.cust) || '', money: rptMoneyCheck(r, a, D, false) }; });
  ccMoneyAll(list, D);
  return { from, to, months, fileRows, list, extra, invBy: D.invByVin, rows: list.map(x => x.row) };
}
// 29/12: Honda's money against the option the admin chose, per car. "should get" = the Honda money the admin put in the sale terms
// (margin_honda), else the campaign table's money for the chosen option. "paid" = the option baht in Honda's payout files for the
// VIN (any month). A payout file is "in" for a month when any VIN of that month is in the payout files.
const CC_MONEY = { mok: ['จ่ายแล้ว ยอดตรง', 'good'], mdiff: ['จ่ายแล้ว ยอดไม่ตรง', 'bad'], munpaid: ['ควรได้ แต่ยังไม่จ่าย', 'bad'], mwait: ['ควรได้ · รอไฟล์เงินเดือนนั้น', 'warn'],
  mextra: ['ไม่ควรได้ แต่ Honda จ่าย', 'bad'], mnone: ['ไม่มีเงินทั้งคู่ (ปกติ)', 'muted'], mnosel: ['ยังไม่เลือกแคมเปญ · เทียบไม่ได้', 'warn'] };
// a check on its own (a car can also be in a group above): the sale terms' Honda money differs from the campaign table
function ccMoneyAll(list, D) {
  const pays = rptPayAll(), payMonths = new Set(Object.values(pays).map(p => p && p.per ? fmtM(p.per) : '').filter(Boolean));
  for (const x of list) {
    if (x.re) { x.mk = ''; continue; }   // money belongs to an older month's file
    const a = x.a, d = a && a.rec && a.rec.deal, p = pays[x.vin], paid = p ? Number(p.amt) || 0 : 0, payPer = p && p.per ? fmtM(p.per) : '';
    const real = !!(d && d.at && d.campaign_id && !['pending', 'none'].includes(d.campaign_id)), nouse = !!(d && d.at && d.campaign_id === 'none');
    // 29/12 (ผู้บริหาร): "ควรได้" has two figures, both kept for accounting's check: the campaign table's money for the chosen option
    // (what Honda pays by) and the Honda money in the sale terms; paid is compared with the table (the terms when the table has none)
    let tab = null, term = null;
    if (real) {
      try { const co = campOptions(termsCtxAt(a, D)).opts.find(y => y.value === d.campaign_id); tab = co ? Number(co.sup) || 0 : null; } catch (e) { /* no table */ }
      const mh = d.margin_honda; if (mh !== undefined && mh !== null && mh !== '') term = Number(mh) || 0;
    } else if (nouse) { tab = 0; term = 0; }
    const exp = tab ?? term, expFrom = tab !== null ? 'ตามตาราง' : term !== null ? 'ตามเงื่อนไขขาย' : '';
    x.mTab = tab; x.mTerm = term; x.mTermDiff = tab !== null && term !== null && Math.abs(tab - term) >= 1;
    const month = (x.row && x.row.rep) || fmtM(String((x.inv && x.inv.idate) || '').slice(0, 7)), fileIn = payMonths.has(month);
    const k = exp === null ? 'mnosel' : paid ? (exp > 0 ? (Math.abs(paid - exp) < 1 ? 'mok' : 'mdiff') : 'mextra') : exp > 0 ? (fileIn ? 'munpaid' : 'mwait') : 'mnone';
    x.mk = k; x.mExp = exp; x.mPaid = paid; x.mFrom = expFrom; x.mMonth = month; x.mPayPer = payPer; x.mFileIn = fileIn;
    x.mNote = `ทางเลือก: ${(d && d.campaign) || (nouse ? 'ไม่ใช้แคมเปญ' : '–')} · ควรได้ตามตาราง ${tab === null ? '–' : money(tab)} · ตามเงื่อนไขขาย ${term === null ? '–' : money(term)}${x.mTermDiff ? ' (ไม่ตรงตาราง)' : ''} · Honda จ่าย ${paid ? money(paid) + (payPer ? ` (ไฟล์เงิน ${payPer})` : '') : '–'}`
      + (k === 'mdiff' ? ` · ต่าง ${paid - exp > 0 ? '+' : ''}${money(paid - exp)}` : k === 'munpaid' ? ` · ไฟล์เงิน ${month} ไม่มีคันนี้` : k === 'mwait' ? ` · ยังไม่ได้นำเข้าไฟล์เงิน ${month}` : '');
  }
}
function ccMoneyBox(C) {
  const L = C.list.filter(x => x.mk), n = k => L.filter(x => x.mk === k).length, sum = (f, ks) => L.filter(x => !ks || ks.includes(x.mk)).reduce((t, x) => t + (f(x) || 0), 0);
  const tabS = sum(x => x.mTab), termS = sum(x => x.mTerm), nTerm = L.filter(x => x.mTermDiff).length, exp = sum(x => x.mExp), paid = sum(x => x.mPaid), unpaid = sum(x => x.mExp, ['munpaid']), wait = sum(x => x.mExp, ['mwait']), diff = sum(x => x.mPaid - x.mExp, ['mdiff']), extra = sum(x => x.mPaid, ['mextra']);
  const row = k => `<tr><td>${chip(CC_MONEY[k][0], CC_MONEY[k][1])}</td><td class="text-right">${ccNum(n(k), k)}</td></tr>`;
  return `<div class="grid sm:grid-cols-2 gap-4"><table class="tbl text-sm"><tbody>${Object.keys(CC_MONEY).map(row).join('')}
      <tr class="rpt-sub"><td>${chip('เงื่อนไขขาย ≠ ตารางแคมเปญ', 'warn')} <span class="text-xs text-muted">(ตรวจแยก)</span></td><td class="text-right">${ccNum(nTerm, 'mterm')}</td></tr></tbody></table>
    <table class="tbl text-sm"><tbody><tr><td>ควรได้ ตามตารางแคมเปญ</td><td class="text-right num">${money(tabS)}</td></tr><tr><td>ควรได้ ตามเงื่อนไขขาย (เงิน Honda ที่แอดมินใส่)</td><td class="text-right num" ${Math.abs(tabS - termS) >= 1 ? 'style="color:var(--warn)"' : ''}>${money(termS)}</td></tr><tr><td>Honda จ่ายแล้ว (ทางเลือก)</td><td class="text-right num">${money(paid)}</td></tr>
      <tr><td>ยังไม่จ่าย (ไฟล์เงินมาแล้ว)</td><td class="text-right num" ${unpaid ? 'style="color:var(--bad)"' : ''}>${money(unpaid)}</td></tr><tr><td>รอไฟล์เงิน</td><td class="text-right num">${money(wait)}</td></tr>
      <tr><td>จ่ายต่างจากที่ควรได้ (+ เกิน / − ขาด)</td><td class="text-right num" ${diff ? 'style="color:var(--bad)"' : ''}>${diff > 0 ? '+' : ''}${money(diff)}</td></tr><tr><td>จ่ายมาแต่ไม่ควรได้</td><td class="text-right num" ${extra ? 'style="color:var(--bad)"' : ''}>${money(extra)}</td></tr></tbody></table></div>
    <p class="text-xs text-muted mt-2">จัดกลุ่มโดยเทียบยอดจ่ายกับ "ตามตาราง" (ไม่มีในตาราง ใช้ตามเงื่อนไขขาย) · จ่ายแล้ว = เงินทางเลือกในไฟล์เงิน Honda (ไม่รวมแคมเปญพิเศษ) · กดตัวเลขเพื่อดูเลขตัวถัง</p>`;
}
// a web invoice that Honda's file of its own month does not have (27/10 rules):
//  - older month has the VIN (report history) -> re-issued invoice: same customer = Advance with customer waiting for delivery; new customer = was an Advance with no customer, now sold
//  - no history and the month's file is not imported yet -> temporary count, waits for the file
//  - no history and the month's file is imported -> Honda left it out of the report: alert with the causes we can check
function ccReissue(D, vin, i, a, x) {
  const ym = String(i.idate).slice(0, 7), sv = rptAll()[vin], pay = rptPayAll()[vin];
  const hist = sv ? [sv, ...(sv.prev || [])].filter(h => h && h.rep && rptMonth(h.rep) && rptMonth(h.rep) < ym).sort((p, q) => rptMonth(q.rep).localeCompare(rptMonth(p.rep))) : [];
  const old = hist[0] || (pay && pay.per && fmtM(pay.per) !== fmtM(ym) && String(pay.per).slice(0, 7) < ym ? { rep: fmtM(String(pay.per).slice(0, 7)), opt: pay.opt, camp: pay.camp } : null);
  const out = { kind: '', from: '', opt: '', camp: '', why: [] };
  if (old) {
    const oldC = [...(D.X.inv || []).filter(j => j.vin === vin && j !== i && !j.company).map(j => j.cust), ...D.at.filter(b => b.cancelled && atVin(b) && String(atVin(b)).toUpperCase() === vin).map(b => b.cust)].filter(Boolean).map(normName).filter(Boolean);
    const nc = normName(x.cust || (a && a.cust) || i.cust || '');
    out.kind = !oldC.length || !nc ? 'unk' : oldC.includes(nc) ? 'same' : 'new'; out.from = old.rep; out.opt = old.opt || ''; out.camp = old.camp || '';
    return out;
  }
  const fileOk = rptRows(fmtM(ym)).length > 0;
  if (!fileOk) { out.kind = 'prov'; return out; }
  out.kind = 'miss';
  const rows = rptRows(fmtM(ym)), maxD = rows.map(r => rptIso(r.date)).filter(Boolean).sort().pop(), id = String(i.idate).slice(0, 10), day = +id.slice(8), last = new Date(+id.slice(0, 4), +id.slice(5, 7), 0).getDate();
  if (maxD && maxD < id) out.why.push(`ไฟล์เดือนนี้มีข้อมูลถึง ${fmtD(maxD)} ก่อนวันที่ออกใบกำกับ → รอไฟล์ใหม่`);
  const all = rptAll(), near = Object.keys(all).find(v => v !== vin && v.length === vin.length && (() => { let n = 0; for (let k = 0; k < v.length && n < 3; k++) if (v[k] !== vin[k]) n++; return n <= 2; })());
  if (near) out.why.push(`VIN ใกล้เคียงในไฟล์ ${near} (อาจพิมพ์ผิด)`);
  if (day <= 1 || day >= last) out.why.push('ออกใบกำกับวันขอบเดือน อาจถูกนับคนละเดือน');
  const sv2 = all[vin]; if (sv2 && rptBr() && sv2.br && sv2.br !== rptBr()) out.why.push(`VIN อยู่ในไฟล์สาขา ${sv2.br}`);
  if (!out.why.length) out.why.push('ตรวจแล้วไม่พบสาเหตุ → สอบถาม Honda');
  return out;
}
function ccNum(n, k, extra) { return n ? `<button type="button" class="num underline decoration-dotted" data-act="cc-drill" data-k="${k}" title="กดดูเลขตัวถัง">${n}</button>` : `<span class="num">${n}</span>`; }
function ccCountTable(C) {
  const fd = C.fileRows.filter(r => rptKinds(r) === 'del').length, fa = C.fileRows.filter(r => rptKinds(r) === 'adv').length, wd = C.list.filter(x => x.delivered && !x.re).length, wa = C.list.filter(x => x.adv && !x.re).length, nre = C.list.filter(x => x.re).length;
  const df = (a, b, k) => a === b ? '0' : `<button type="button" class="num underline decoration-dotted text-bad" data-act="cc-drill" data-k="${k}" title="กดดูว่าคันไหนต่าง">${b - a > 0 ? '+' : ''}${b - a}</button>`;
  return `<table class="tbl text-sm"><thead><tr><th></th><th class="text-right">ไฟล์ Honda</th><th class="text-right">เว็บ</th><th class="text-right">ต่าง</th></tr></thead><tbody>
    <tr><td>ส่งมอบ</td><td class="text-right">${ccNum(fd, 'fd')}</td><td class="text-right">${ccNum(wd, 'wd')}</td><td class="text-right">${df(fd, wd, 'dd')}</td></tr>
    <tr><td>Advance</td><td class="text-right">${ccNum(fa, 'fa')}</td><td class="text-right">${ccNum(wa, 'wa')}</td><td class="text-right">${df(fa, wa, 'da')}</td></tr>
    <tr class="rpt-tot"><td><b>รวมใบกำกับ</b></td><td class="text-right"><b>${ccNum(fd + fa, 'ft')}</b></td><td class="text-right"><b>${ccNum(wd + wa, 'wt')}</b></td><td class="text-right">${df(fd + fa, wd + wa, 'dt')}</td></tr>${nre ? `<tr><td class="text-xs">ออกใบกำกับใหม่ · ไฟล์อยู่เดือนเก่า (ไม่นับข้างบน)</td><td></td><td class="text-right">${ccNum(nre, 're')}</td><td></td></tr>` : ''}</tbody></table>`;
}
// the cars behind a number (frame numbers, open one for its details)
const ccReNote = x => (x.re === 'same' ? 'Advance มีลูกค้า รอส่งมอบ (ลูกค้าคนเดิม)' : x.re === 'new' ? 'เคยเป็น Advance ไม่มีลูกค้า → ลูกค้าคนใหม่' : 'ออกใหม่ · เทียบลูกค้าไม่ได้ ตรวจเอง') + ` · ไฟล์เดือน ${x.reFrom}` + (x.row && x.row.opt ? ' · ทางเลือกเดือนเก่า: ' + String(x.row.opt).slice(0, 40) : '');
// 13/12: what accounting needs for a letter case: the campaign really chosen and the campaign letter's number
function ccSpNote(x) { return `เลือกจริง: ${(x.a && x.a.rec.deal && x.a.rec.deal.campaign) || '–'} · จดหมายแคมเปญเลขที่ ${x.spLetter || 'ยังไม่ใส่'}${x.spWait ? ' · รอ Honda ปรับตามจดหมาย' : ''}`; }
function ccDrillItems(C, k) {
  const fk = r => rptKinds(r), inFile = new Set(C.fileRows.map(r => r.vin)), inWeb = new Set(C.list.map(x => x.vin));
  const L = C.list, lm = new Map(L.map(x => [x.vin, x])), d10 = v => v ? String(v).slice(0, 10) : '';
  const wi = vin => { const x = lm.get(vin), e = C.extra.find(y => y.vin === vin), w = C.invBy && C.invBy.get(vin), iv = (x && x.inv) || w || null;
    return { cust: (x && x.cust) || (e && e.cust) || (iv && iv.cust) || '', date: d10(iv && iv.idate), ddate: iv && !iv.company ? d10(iv.ddate) : '' }; };
  const mk = (vin, br, name, note) => { const w = wi(vin); return { vin, br, who: `${w.cust ? w.cust + ' · ' : ''}${name || ''}`, date: w.date, ddate: w.ddate, note }; };
  const fromRow = (r, note) => mk(r.vin, r.br, r.name, note);
  const fromX = (x, note) => mk(x.vin, x.br, x.row && x.row.name, note);
  const otherRep = vin => { const r = (typeof rptAll === 'function' ? rptAll() : {})[vin], p = (typeof rptPayAll === 'function' ? rptPayAll() : {})[vin], m = (r && r.rep) || (p && p.per ? fmtM(p.per) : ''); return m ? ` · พบในไฟล์เดือน ${m} (นอกช่วงที่เลือก)` : ''; };
  const fileBy = new Map(C.fileRows.map(r => [r.vin, r])), kn = r => fk(r) === 'adv' ? 'Advance' : 'ส่งมอบ';
  const wdel = vin => { const x = lm.get(vin); return !!(x && x.delivered); }, wadv = vin => { const x = lm.get(vin); return !!(x && x.adv); };
  const webNote = vin => { const x = lm.get(vin); return x ? (x.delivered ? 'เว็บ: ส่งมอบแล้ว' : 'เว็บ: Advance') : (() => { const e = C.extra.find(y => y.vin === vin); return e && e.webInv ? 'เว็บลงใบกำกับ ' + fmtD(e.webInv) + ' (นอกช่วง)' : 'เว็บไม่มีใบกำกับ'; })(); };
  // cars the file counts under kind k0 ('del' / 'adv' / '' = any) that the web does not count the same way, and the web's cars the file counts differently
  const fileDiff = (k0, okWeb) => C.fileRows.filter(r => (!k0 || fk(r) === k0) && !okWeb(r.vin)).map(r => fromRow(r, `ไฟล์: ${kn(r)} · ${webNote(r.vin)}`));
  const webDiff = (k0, pred) => L.filter(x => !x.re && pred(x) && (!k0 || !fileBy.has(x.vin) || fk(fileBy.get(x.vin)) !== k0)).map(x => { const f = fileBy.get(x.vin); return fromX(x, f ? `เว็บ: ${x.delivered ? 'ส่งมอบแล้ว' : 'Advance'} · ไฟล์เป็น ${kn(f)}` : 'ใบกำกับในเว็บ ไม่อยู่ในไฟล์' + otherRep(x.vin)); });
  const T = {
    fd: ['ส่งมอบ ตามไฟล์ Honda', C.fileRows.filter(r => fk(r) === 'del').map(r => fromRow(r, r.st || ''))],
    fa: ['Advance ตามไฟล์ Honda', C.fileRows.filter(r => fk(r) === 'adv').map(r => fromRow(r, r.st || ''))],
    ft: ['ใบกำกับทั้งหมด ตามไฟล์ Honda', C.fileRows.map(r => fromRow(r, r.st || ''))],
    wd: ['ส่งมอบ ตามเว็บ', L.filter(x => x.delivered).map(x => fromX(x, ''))],
    wa: ['Advance ตามเว็บ (ยังไม่ส่งมอบ)', L.filter(x => x.adv).map(x => fromX(x, ''))],
    wt: ['ใบกำกับทั้งหมด ตามเว็บ', L.map(x => fromX(x, ''))],
    dd: ['ส่งมอบ: คันที่ไฟล์กับเว็บไม่ตรงกัน', [...fileDiff('del', wdel), ...webDiff('del', x => x.delivered)]],
    da: ['Advance: คันที่ไฟล์กับเว็บไม่ตรงกัน', [...fileDiff('adv', wadv), ...webDiff('adv', x => x.adv)]],
    dt: ['ใบกำกับ: คันที่ไฟล์กับเว็บไม่ตรงกัน', [...fileDiff('', v => lm.has(v)), ...webDiff('', () => true).filter(r => !fileBy.has(r.vin))]],
    re: ['ออกใบกำกับใหม่ · ไฟล์ Honda อยู่เดือนเก่า', L.filter(x => x.re).map(x => fromX(x, ccReNote(x)))],
    miss: ['ออกใบกำกับแล้ว แต่ไม่มีในรายงาน Honda', L.filter(x => x.miss).map(x => fromX(x, 'สาเหตุที่ตรวจ: ' + x.missWhy.join(' / ')))],
    prov: ['ยอดใบกำกับชั่วคราว (รอนำเข้าไฟล์รายงาน)', L.filter(x => x.prov).map(x => fromX(x, 'ยังไม่ได้นำเข้าไฟล์รายงานของเดือนนี้'))],
    admin: ['แอดมินเลือกแคมเปญแล้ว', L.filter(x => x.src === 'admin').map(x => fromX(x, ''))],
    file: ['จับคู่แคมเปญจากไฟล์แล้ว', L.filter(x => x.src === 'file').map(x => fromX(x, ''))],
    pend: ['รอเลือกแคมเปญ', L.filter(x => x.pend).map(x => fromX(x, ''))],
    sp: ['เคสพิเศษ · ทำจดหมาย', L.filter(x => x.sp).map(x => fromX(x, ccSpNote(x)))],
    spnone: ['เคสพิเศษ · ยังไม่ใส่เลขจดหมาย', L.filter(x => x.sp === 'wait').map(x => fromX(x, ccSpNote(x)))],
    none: ['ยังไม่เลือกแคมเปญ', L.filter(x => x.nochoose).map(x => fromX(x, ''))],
    advdone: ['Advance ที่ส่งมอบแล้ว', L.filter(x => x.delivered && x.row.hasDir && (rptKinds(x.row) === 'adv' || x.row.toDel)).map(x => fromX(x, 'ไฟล์เคยเป็น Allocated'))],
    advnot: ['Advance ที่ยังไม่ส่งมอบ', L.filter(x => x.adv).map(x => fromX(x, ''))],
    mterm: ['เงินในเงื่อนไขขาย ไม่ตรงตารางแคมเปญ', L.filter(x => x.mTermDiff).map(x => fromX(x, x.mNote))],
    ...Object.fromEntries(Object.keys(CC_MONEY).map(m => [m, ['เงิน Honda: ' + CC_MONEY[m][0], L.filter(x => x.mk === m).map(x => fromX(x, x.mNote))]]))
  };
  return T[k] || null;
}
function ccDrillPanel(C) {
  const k = S.filters.ccDrill, t = k && ccDrillItems(C, k); if (!t) return '';
  return `<section class="bg-surface border border-line rounded-lg p-4 mb-4" id="rpt-drill" style="scroll-margin-top:72px"><div class="flex items-center gap-2 mb-2"><h3 class="font-head font-semibold">${esc(t[0])} · ${t[1].length} คัน</h3><button type="button" class="btn btn-ghost btn-sm ml-auto" data-act="cc-drill" data-k="">ปิด</button></div>
    <div class="overflow-x-auto max-h-[50vh] overflow-y-auto"><table class="tbl text-sm"><thead><tr><th>เลขตัวถัง</th><th>สาขา</th><th>ลูกค้า / รุ่น</th><th>วันที่ออกใบกำกับ</th><th>วันที่ส่งมอบ</th><th>หมายเหตุ</th></tr></thead><tbody>${t[1].map(r => `<tr><td>${vinLink({ vin: r.vin })}</td><td>${esc(r.br || '')}</td><td class="text-xs">${esc(r.who)}</td><td class="text-xs nowrap">${r.date ? esc(fmtD(r.date)) : '–'}</td><td class="text-xs nowrap">${r.ddate ? esc(fmtD(r.ddate)) : '–'}</td><td class="text-xs">${esc(r.note)}</td></tr>`).join('') || '<tr><td colspan="6" class="text-muted">ไม่มีรายการ</td></tr>'}</tbody></table></div></section>`;
}
function ccCarsTable(C, D) {
  const F = S.filters.ccF || '', L = C.list, n = f => L.filter(f).length, sel = S.filters.ccSel || {};
  const chips = [['', 'ทั้งหมด', L.length], ['chosen', 'เลือกแคมเปญแล้ว', n(x => !!x.src)], ['pend', 'รอเลือกแคมเปญ', n(x => x.pend)], ['nochoose', 'ยังไม่เลือกแคมเปญ', n(x => x.nochoose)], ['adv', 'Advanced', n(x => x.adv)], ['mism', 'เว็บไม่ตรงไฟล์', n(x => x.mism)], ['sp', 'เคสพิเศษ', n(x => !!x.sp)], ['re', 'ออกใหม่ ไฟล์เดือนเก่า', n(x => !!x.re)], ['miss', 'ไม่มีในรายงาน Honda', n(x => x.miss)], ['prov', 'ชั่วคราว รอไฟล์', n(x => x.prov)], ['extra', 'มีในไฟล์ ยังไม่ออกใบกำกับ', C.extra.length]];
  const base = F === 'extra' ? C.extra : F === '' ? [...L, ...C.extra] : L.filter(x => F === 'chosen' ? !!x.src : F === 'pend' ? x.pend : F === 'nochoose' ? x.nochoose : F === 'adv' ? x.adv : F === 're' ? !!x.re : F === 'miss' ? x.miss : F === 'prov' ? x.prov : F === 'sp' ? !!x.sp : x.mism);
  const show = base, canSug = show.filter(x => x.sug), nSel = Object.keys(sel).filter(v => sel[v] && L.some(x => x.vin === v && x.sug)).length;
  const srcChip0 = x => x.extra ? chip('มีในไฟล์ ไม่มีใบกำกับในช่วงนี้', 'warn') : x.mism ? chip('เว็บไม่ตรงไฟล์', 'bad') : x.sp ? chip('เคสพิเศษ · ทำจดหมาย', 'warn') : x.src === 'admin' ? chip('แอดมินเลือก', 'neutral') : x.re ? chip('ออกใหม่ · ไฟล์เดือน ' + x.reFrom, x.re === 'new' ? 'neutral' : 'good') : x.miss ? chip('ไม่มีในรายงาน Honda', 'bad') : x.prov ? chip('ชั่วคราว รอไฟล์', 'warn') : x.src === 'nouse' ? chip('ไม่ใช้แคมเปญ', 'neutral') : x.src === 'file' ? chip('จับคู่จากไฟล์', 'good') : x.pend ? chip('รอเลือกแคมเปญ', 'warn') : chip('ยังไม่เลือก', 'muted') + (x.why ? `<div class="text-xs text-muted">${esc(x.why)}</div>` : '');
  const srcChip = x => srcChip0(x) + (x.sp ? `<div class="text-xs" style="color:var(--warn)">${esc(ccSpNote(x))}</div>` : '') + (x.nb ? `<div class="text-xs text-muted">ไม่มีใบจอง · ${esc(x.nb)}</div>` : '') + (x.re ? `<div class="text-xs text-muted">${esc(ccReNote(x))}</div>` : x.miss ? `<div class="text-xs" style="color:var(--bad)">${esc(x.missWhy.join(' / '))}</div>` : '');
  const SUG = /<button[^>]*data-act="(?:rpt-pick-use|rpt-confirm)"[^>]*>[^<]*<\/button>/;
  const body = show.map(x => { const r = x.row;
    // the "use the suggested" button goes on the same line as แก้ไข / เงิน Honda
    const mm = String(x.money.html).match(SUG), sugBtn = mm ? mm[0].replace('<button ', '<button style="padding:1px 8px;min-height:0;font-size:12px;line-height:1.6" ') : '', mhtml = String(x.money.html).replace(SUG, '');
    return `<tr${x.extra ? ' style="background:var(--surface-2)"' : x.mism ? ' style="box-shadow:inset 4px 0 0 var(--bad)"' : ''}><td class="w-8">${x.sug ? `<input type="checkbox" data-cc-sel="${esc(x.vin)}" ${sel[x.vin] ? 'checked' : ''} aria-label="เลือก ${esc(x.vin)} ใช้ตามที่แนะนำ" title="ติ๊กเพื่อใช้ตามที่แนะนำ">` : ''}</td>
      <td>${vinLink({ vin: x.vin })}<div class="text-xs text-muted">${esc(x.br || '')} ${esc(x.cust)}${r && r.name ? ' · ' + esc(r.name) : ''}</div></td>
      <td class="text-xs nowrap">${x.inv && x.inv.idate ? esc(fmtD(String(x.inv.idate).slice(0, 10))) : '–'}</td>
      <td class="nowrap">${x.extra ? chip('อยู่ในไฟล์เท่านั้น', 'muted') : x.adv ? chip('Advanced', 'warn') : chip('ส่งมอบ', 'good')}${r && r.toDel ? ' ' + chip('ปรับจาก Allocated', 'good') : ''}${x.extra ? `<div class="text-xs text-muted">${x.webInv ? 'เว็บลงใบกำกับ ' + esc(fmtD(x.webInv)) + ' (นอกช่วง)' : 'เว็บไม่มีใบกำกับ'}</div>` : ''}</td>
      <td>${r && r.opt ? optTip(r.opt, false) : '<span class="text-muted">–</span>'}</td>
      <td class="text-xs">${x.mism ? `<div class="px-2 py-1 mb-1 rounded text-xs font-semibold" style="background:var(--bad);color:#fff">แคมเปญที่แอดมินเลือกไม่ตรงกับไฟล์</div>` : ''}${mhtml}${r ? rptEditBtn(r, x.a, sugBtn) : ''}</td><td class="nowrap">${srcChip(x)}</td>
      <td class="text-right num">${r ? (r.pay ? money(r.pay) : r.est ? money(r.est) + '<div class="text-xs text-muted">ตามแคมเปญ</div>' : '–') : '–'}</td>
      <td class="text-xs">${r && r.acts.length ? r.acts.map(y => esc(String(y.name).replace(/^SP\d+\/\d+ ?: ?/, '').slice(0, 40)) + ' ' + money(y.amt)).join('<br>') : '–'}</td>
      <td class="text-right num"><b>${r && r.tot ? money(r.tot) : '–'}</b></td></tr>`; }).join('');
  const sh = show.filter(x => !x.extra);
  const bulk = canSug.length ? `<div class="flex flex-wrap items-center gap-2 mb-2 text-sm"><span class="text-muted">มีคำแนะนำ ${canSug.length} คัน</span><button type="button" class="btn btn-ghost btn-sm" data-act="cc-selall">ติ๊กทั้งหมดที่มีคำแนะนำ</button><button type="button" class="btn btn-ghost btn-sm" data-act="cc-selnone">ไม่เลือก</button><button type="button" class="btn btn-red btn-sm" data-act="cc-apply" ${nSel ? '' : 'disabled'}>ใช้ตามที่แนะนำ (${nSel} คัน)</button></div>` : '';
  return `<div class="flex flex-wrap gap-1 mb-2" role="group" aria-label="กรอง">${chips.map(([v, t, c]) => `<button type="button" class="btn btn-sm ${F === v ? 'btn-dark' : 'btn-ghost'}" data-act="cc-f" data-f="${v}">${esc(t)} ${c}</button>`).join('')}</div>${bulk}
  <div class="bg-surface border border-line rounded-lg overflow-x-auto"><table class="tbl"><thead><tr><th></th><th>VIN / ลูกค้า</th><th>ใบกำกับ (เว็บ)</th><th>สถานะ</th><th>ทางเลือกตามไฟล์</th><th>แคมเปญ / เทียบเว็บ</th><th>ที่มา</th><th class="text-right">เงินทางเลือก</th><th>แคมเปญพิเศษ</th><th class="text-right">รวมเงิน</th></tr></thead><tbody>${body || '<tr><td colspan="10" class="text-muted text-sm">ไม่มีรายการ</td></tr>'}
  ${F === 'extra' ? '' : `<tr class="rpt-tot"><td></td><td colspan="6"><b>รวม ${sh.length} คัน</b></td><td class="text-right num"><b>${money(sumBy(sh, x => x.row.pay + x.row.est))}</b></td><td></td><td class="text-right num"><b>${money(sumBy(sh, x => x.row.tot))}</b></td></tr>`}</tbody></table></div>`;
}
function viewCampSum(D) {
  if (!campUpCan()) return `${pageHead('รายงานสรุปแคมเปญ', '')}<p class="text-sm text-muted">เฉพาะแอดมินขึ้นไป</p>`;
  const C = ccData(D), rows = C.rows, nAdv = C.list.filter(x => x.adv).length, nSrc = s => C.list.filter(x => x.src === s).length, nNone = C.list.filter(x => x.nochoose).length, nPend = C.list.filter(x => x.pend).length;
  // once per period / branch / file content: match the file to the campaigns by itself (never inside the draw)
  const ak = [C.from, C.to, rptBr(), C.fileRows.length, Object.keys(rptAll()).length].join('|');
  if (S.rptAutoKey !== ak) { S.rptAutoKey = ak; setTimeout(async () => { for (const m of C.months.filter(m => C.fileRows.some(r => rptMonth(r.rep) === m))) { try { await rptAutoRun(fmtM(m)); } catch (e) { /* the chooser stays */ } } }, 0); }
  S.filters.rptRep = C.months.length === 1 ? fmtM(C.months[0]) : '';
  const ctl = `<style>.rpt-grp td{background:var(--surface-2);}.rpt-sub td{font-weight:600;border-top:1px solid var(--line);}.rpt-tot td{background:var(--surface-2);border-top:2px solid var(--line);}</style>
  <div class="flex flex-wrap items-end gap-3 mb-4 p-3 rounded-lg border border-line bg-surface">${periodPicker()}
    ${myBranch() ? `<span class="text-sm">สาขา ${esc(myBranch())}</span>` : `<div class="flex flex-wrap gap-1" role="group" aria-label="สาขา">${[['', 'ทุกสาขา'], ...BRS.map(b => [b, b])].map(([b, t]) => `<button type="button" class="btn btn-sm ${rptBr() === b ? 'btn-dark' : 'btn-ghost'}" data-act="rpt-br" data-br="${b}">${t}</button>`).join('')}</div>`}
    <span class="ml-auto flex gap-2"><button class="btn btn-ghost btn-sm" data-act="rpt-export">ส่งออก Excel</button><button class="btn btn-red btn-sm" data-act="rpt-print">พิมพ์รายงาน</button></span></div>`;
  const box = (t, body, id) => `<section class="bg-surface border border-line rounded-lg p-4 min-w-0" ${id ? `id="${id}" style="scroll-margin-top:72px"` : ''}><h3 class="font-head font-semibold mb-2">${t}</h3>${body}</section>`;
  const advDone = C.list.filter(x => x.delivered && x.row.hasDir && (rptKinds(x.row) === 'adv' || x.row.toDel)).length;
  const exMoney = sumBy(C.extra, x => x.row.tot);
  return `${pageHead('รายงานสรุปแคมเปญ', `ใบกำกับภาษีที่เว็บลงไว้ ${fmtD(C.from)} – ${fmtD(C.to)} เทียบไฟล์ Honda · เงินรางวัลจ่ายตามเดือนที่ออกใบกำกับ`, '<button class="btn btn-ghost" data-act="go" data-view="campup">อัปเดตรายงานแคมเปญ</button>')}${ctl}
  <div class="grid lg:grid-cols-3 gap-4 mb-4">
    ${box('1. ใบกำกับภาษี: ไฟล์ Honda vs เว็บ', ccCountTable(C))}
    ${box('2. เงินรางวัลรวม', `<div class="num text-3xl font-semibold">${money(sumBy(rows, r => r.tot))} <span class="text-sm font-normal text-muted">บาท</span></div><div class="text-xs text-muted mt-1">ทางเลือก ${money(sumBy(rows, r => r.pay + r.est))} · พิเศษ ${money(sumBy(rows, r => r.actAmt))}</div><div class="text-xs mt-2">แอดมินเลือก ${ccNum(nSrc('admin'), 'admin')} · จับคู่จากไฟล์ ${ccNum(nSrc('file'), 'file')}${nPend ? ` · รอเลือก ${ccNum(nPend, 'pend')}` : ''} · <span style="color:var(--bad)">ยังไม่เลือก ${ccNum(nNone, 'none')}</span></div>${C.extra.length ? `<div class="text-xs text-muted mt-1">ไม่รวมคันที่อยู่ในไฟล์แต่ยังไม่ออกใบกำกับ ${C.extra.length} คัน (${money(exMoney)})</div>` : ''}`)}
    ${C.list.some(x => x.sp) ? box('เคสพิเศษ · ทำจดหมาย', `<div class="flex gap-3"><div><div class="text-xs text-muted">ทั้งหมด</div><div class="num text-3xl font-semibold">${ccNum(C.list.filter(x => x.sp).length, 'sp')}</div></div><div><div class="text-xs text-muted">ยังไม่ใส่เลขจดหมาย</div><div class="num text-3xl font-semibold">${ccNum(C.list.filter(x => x.sp === 'wait').length, 'spnone')}</div></div></div><div class="text-xs text-muted mt-1">ไฟล์ Honda อาจยังเป็นรอเลือกแคมเปญ · ดูแคมเปญที่เลือกจริงและเลขจดหมายรายคัน</div>`) : ''}
    ${box('3. Advance', `<div class="flex gap-3"><div><div class="text-xs text-muted">ส่งมอบแล้ว</div><div class="num text-3xl font-semibold">${ccNum(advDone, 'advdone')}</div></div><div><div class="text-xs text-muted">ยังไม่ส่งมอบ</div><div class="num text-3xl font-semibold">${ccNum(nAdv, 'advnot')}</div></div></div><div class="text-xs text-muted mt-1">Advance = ออกใบกำกับแล้วแต่ยังไม่ส่งมอบ (ไฟล์ Honda เรียก ALLOCATED)</div>`)}
  </div>
  ${box('เงิน Honda เทียบกับทางเลือกที่แอดมินเลือก', ccMoneyBox(C), 'rpt-money')}<div class="mb-4"></div>
  ${ccDrillPanel(C)}
  <section class="mb-6">${rptCharts(rows, D)}${rptStatusNote(rows, D)}</section>
  <section class="mb-6" id="rpt-model" style="scroll-margin-top:72px"><h3 class="font-head font-semibold">5. เงินรางวัลแยกรุ่น</h3><p class="text-xs text-muted mb-2">กดที่รุ่นเพื่อดูแต่ละคัน · กราฟด้านบน (4) แยกสาขา</p>${rptModelTable(rows, D, false)}</section>
  <section class="mb-6" id="rpt-cars" style="scroll-margin-top:72px"><h3 class="font-head font-semibold">รายคัน — ออกใบกำกับ ${esc(fmtD(C.from))} – ${esc(fmtD(C.to))}</h3><p class="text-xs text-muted mb-2">ยังไม่ได้เลือกแคมเปญเลือกได้ในแถวเลย · "ส่งออก Excel" / "พิมพ์รายงาน" ส่งบัญชีได้</p>${ccCarsTable(C, D)}${C.months.length === 1 ? `<div class="mt-3">${rptLetterBox(C.fileRows, fmtM(C.months[0]))}</div>` : ''}</section>`;
}
function ccSheet(D, C) {
  const k = [['ใบกำกับ (เว็บ)', C.list.length], ['เงินรางวัลรวม', money(sumBy(C.rows, r => r.tot))], ['Advance (ยังไม่ส่งมอบ)', C.list.filter(x => x.adv).length], ['ยังไม่เลือกแคมเปญ', C.list.filter(x => x.nochoose).length]];
  return `<div class="sheet"><h1>รายงานสรุปแคมเปญ Honda ${esc(fmtD(C.from))} – ${esc(fmtD(C.to))}</h1><p class="sub">AT Honda ${rptBr() ? esc(BR[rptBr()].name) : 'ทุกสาขา'} · พิมพ์ ${esc(fmtD(todayISO()))}</p>
  <table><tbody><tr>${k.map(([t, n]) => `<th>${esc(t)}</th><td>${n}</td>`).join('')}</tr></tbody></table>
  <h2>1. ใบกำกับ ไฟล์ Honda vs เว็บ</h2>${ccCountTable(C)}
  <h2>2. สรุปรายรุ่น</h2>${rptModelTable(C.rows, D, false).replace(/<tr class="cursor-pointer"[^>]*>/g, '<tr>').replace(/[▸▾] /g, '')}
  <h2>3. รายคัน</h2>${rptCarTable(C.rows, true, D, rptByVin(D))}<h2>4. คำอธิบายทางเลือก</h2>${optLegend(C.rows)}</div>`;
}
Object.assign(ACTIONS, {
  'cc-drill'(el) { S.filters.ccDrill = el.dataset.k && S.filters.ccDrill !== el.dataset.k ? el.dataset.k : ''; render(); if (S.filters.ccDrill) setTimeout(() => { const e = document.getElementById('rpt-drill'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60); },
  'cc-selall'() { const C = ccData(derive()), o = {}; C.list.forEach(x => { if (x.sug) o[x.vin] = true; }); S.filters.ccSel = o; render(); },
  'cc-selnone'() { S.filters.ccSel = {}; render(); },
  // use the suggested campaign for the ticked cars: no sale terms yet -> kept in the report (like picking), terms with no/other campaign -> applied to the sale terms
  async 'cc-apply'() {
    const D = derive(), C = ccData(D), sel = S.filters.ccSel || {}, todo = C.list.filter(x => sel[x.vin] && x.sug);
    if (!todo.length) return;
    const cur = S.ref.get('honda_pay') || { v: {} }, picks = { ...(cur.picks || {}) }; let nPick = 0, nApply = 0, nSkip = 0;
    for (const x of todo) {
      const a = x.a, d = a.rec && a.rec.deal;
      if (!d || !d.at) { picks[x.vin] = { cid: x.sug.value, name: campFull(x.sug), sup: Number(x.sug.sup) || 0, ...actor() }; nPick++; }
      else if (poLocked(a)) nSkip++;
      else if (await rptApplyCamp(a, x.sug.value, 'ใช้ตามที่แนะนำ (รายงานสรุปแคมเปญ)', null, null, 'ไฟล์ Honda')) nApply++; else nSkip++;
    }
    if (nPick) await write('ref', 'honda_pay', { ...(S.ref.get('honda_pay') || cur), picks });
    S.filters.ccSel = {};
    toast(`ใช้ตามที่แนะนำแล้ว ${nPick + nApply} คัน${nSkip ? ` · ข้าม ${nSkip} คัน (ส่งมอบแล้วแก้เงื่อนไขไม่ได้ หรือใช้ไม่ได้)` : ''}`, nSkip ? 'warn' : undefined); render();
  },
  'cc-f'(el) { S.filters.ccF = el.dataset.f || ''; render(); if (el.dataset.t) setTimeout(() => { const e = document.getElementById(el.dataset.t); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); },
  'rpt-print'() {
    const D = derive(), C = ccData(D); if (!C.list.length) return;
    let root = document.getElementById('print-root'); if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
    root.innerHTML = ccSheet(D, C);
    try { window.print(); } catch (e) { toast('เปิดหน้าพิมพ์ไม่ได้ ใช้ "บันทึกเป็น PDF" แทน', 'bad'); }
  },
  async 'rpt-export'() {
    const D = derive(), C = ccData(D); if (!C.list.length) return;
    const aoa = [['สาขา', 'รุ่น', 'เลขตัวถัง', 'ลูกค้า', 'วันที่ใบกำกับ (เว็บ)', 'สถานะ', 'แคมเปญ (ไฟล์)', 'ทางเลือก (ไฟล์)', 'ที่มาของแคมเปญ', 'เงินตามทางเลือก', 'แคมเปญพิเศษ', 'เงินแคมเปญพิเศษ', 'รวมเงิน', 'ควรได้ ตามตาราง', 'ควรได้ ตามเงื่อนไขขาย', 'Honda จ่าย (ทางเลือก)', 'ไฟล์เงินเดือน', 'ส่วนต่าง (จ่าย − ตาราง)', 'ผลเทียบเงิน']];
    C.list.forEach(x => { const r = x.row; aoa.push([x.br || '', r.name, x.vin, x.cust, x.inv ? String(x.inv.idate).slice(0, 10) : '', x.adv ? 'Advance' : 'ส่งมอบ', r.camp, fixTh(r.opt), x.src === 'admin' ? 'แอดมินเลือก' : x.src === 'file' ? 'จับคู่จากไฟล์' : x.pend ? 'รอเลือกแคมเปญ' : 'ยังไม่เลือก', r.pay + r.est, r.acts.map(y => y.name).join(' / '), r.actAmt, r.tot, x.mTab ?? '', x.mTerm ?? '', x.mPaid || 0, x.mPayPer || '', x.mExp === null || x.mExp === undefined ? '' : (x.mPaid || 0) - x.mExp, x.mk ? CC_MONEY[x.mk][0] : '']); });
    aoa.push(['รวม', '', '', '', '', '', '', '', '', sumBy(C.rows, r => r.pay + r.est), '', sumBy(C.rows, r => r.actAmt), sumBy(C.rows, r => r.tot)]);
    try {
      const X = await loadXLSX(), wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(aoa), 'สรุปแคมเปญ');
      const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
      await docSave(`สรุปแคมเปญ_${rptBr() || 'ทุกสาขา'}_${C.from}_${C.to}.xlsx`, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    } catch (e) { toast('ส่งออกไม่ได้ ใช้ "พิมพ์รายงาน" แทน', 'bad'); }
  }
});
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.dataset || t.dataset.ccSel === undefined) return;
  S.filters.ccSel = { ...(S.filters.ccSel || {}), [String(t.dataset.ccSel).toUpperCase()]: t.checked }; render();
});

// red bar: the campaign in Honda's file is not the one the admin chose
function ccRedBar(web, file) { return `<div class="px-3 py-1.5 rounded text-sm font-semibold" style="background:var(--bad);color:#fff">แคมเปญในไฟล์ไม่ตรงกับที่แอดมินเลือก<div class="text-xs font-normal">แอดมินเลือก: ${esc(web || '–')} · ไฟล์ Honda: ${esc(file || '–')}</div></div>`; }
