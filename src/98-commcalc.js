// ------------------------------------------------------------------ commission per round (1/12): the calculator commCalc v2569-11.3
// (artifact "ค่าคอมเซลล์ · ตามข้อมูลเว็บ AT stock") run on the cars the manager confirmed for the round. The engine below is the
// artifact's own code, unchanged in its sums; the web feeds it from the booking (sale terms, ใบสั่งแต่งรถ, insurance) and from what
// the manager types for the seller and round (salary, CSI, absence, support, adjustments), kept in ref doc crun:<round>:<seller>.
(function (root) {
  var VERSION = 'v2569-11.3';
  var CH = { S1: 'STEP ช่อง 1', S2: 'STEP ช่อง 2', ST: 'STEP STOCK', MG: 'เหมา' };
  var VAT = 1.07;
  var num = function (v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  var has = function (v) { return v !== '' && v != null && isFinite(Number(String(v).replace(/,/g, ''))); };
  var fmt = function (n) { return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  function accCom(it) {
    var pre = num(it.price) / VAT;
    if (it.kind === 'genuine') return { com: pre * 0.05, note: 'อุปกรณ์แท้ ' + fmt(pre) + ' (ก่อน VAT) × 5%' };
    if (it.kind === 'alt') {
      var left = pre - num(it.foc);
      return { com: left > 0 ? left * 0.2 : 0, note: 'ของเทียบ (' + fmt(pre) + ' − FOC ' + fmt(num(it.foc)) + ') × 20%' + (left > 0 ? '' : ' → ไม่เหลือ 0') };
    }
    if (it.kind === 'ult') return it.discounted ? { com: 200, note: 'Ultimate Care มีส่วนลด → เหมา 200' } : { com: pre * 0.10, note: 'Ultimate Care ' + fmt(pre) + ' (ก่อน VAT) × 10%' };
    return { com: 0, note: 'ไม่รู้จักประเภทอุปกรณ์' };
  }
  var INS = {
    y2_super: ['Super Pack ขายปีที่ 2', 200], gift_super: ['Super Pack AT แถมปีที่ 2', 100],
    triple_buy2: ['Triple Pack ขายปีที่ 2', 200], triple_gift3: ['Triple Pack AT แถมปีที่ 3', 100],
    b2s3_triple: ['Triple Pack แถม 2 ขาย 3', 300], y23_triple: ['Triple Pack ขายปีที่ 2+3', 500],
    gift_triple: ['Triple Pack AT แถมปีที่ 2 (หรือ 2+3)', 300],
    honda_y1: ['Honda แถม ปีที่ 1 (ไม่มีค่าคอม)', 0], at_y1: ['AT แถม ปีที่ 1 (ไม่มีค่าคอม)', 0]
  };
  function csiAmount(p) { if (p < 95) return -1000; if (p < 96) return -500; if (p <= 98) return 0; if (p <= 99) return 500; return 1000; }
  function insCom(it) { var t = INS[it.type]; return t ? { com: t[1], note: t[0] + ' ' + fmt(t[1]) } : { com: 0, note: 'ไม่รู้จักประเภทประกัน' }; }
  function commCalc(rows, monthly) {
    monthly = monthly || {};
    var lines = [], cars = [];
    rows.forEach(function (r, i) {
      var ch = r.channel, hasName = !!(r.name && String(r.name).trim());
      var o = (has(r.margin) && has(r.foc)) ? num(r.margin) - num(r.foc) : 0;
      var p = 0, pNote = '';
      if (ch === CH.S2 || ch === CH.ST) {
        if (o > 0) {
          if (ch === CH.S2) { p = Math.min(o * 0.2, 2000); pNote = 'min(' + fmt(o) + ' × 20%, 2,000)'; }
          else { p = Math.min(o * 0.5, 3000); pNote = 'min(' + fmt(o) + ' × 50%, 3,000)'; }
        } else { pNote = 'คงเหลือ ≤ 0 ไม่เข้าเงื่อนไข'; p = 'ไม่เข้าเงื่อนไข'; }
      } else if (ch === CH.S1) pNote = 'ช่อง 1 ไม่มีส่วนพิเศษ';
      else if (ch === CH.MG) pNote = 'เหมา ไม่นำมารวม Margin';
      var fnAt = 0, fnSrc = '';
      var share = ch === CH.S1 ? 0.2 : (ch === CH.ST ? num(r.fnShare) : 0);
      var pct = has(r.fnPct) ? num(r.fnPct) : 8;
      if (has(r.fnAt) && ch === CH.S1) { fnAt = num(r.fnAt); fnSrc = 'FN พิมพ์ในชีต ' + fmt(fnAt); }
      else if (has(r.fnAmount) && has(r.fnRate) && share > 0) {
        // 11/12 (user): the seller's FN counts at most 5 years and without VAT (× 100/107); the accounting figure (6 years) is not the seller's
        var yrs = Math.min(num(r.fnYears), 5), com = num(r.fnAmount) * num(r.fnRate) / 100 * yrs * pct / 100 * 100 / 107;
        fnAt = com * share;
        fnSrc = fmt(num(r.fnAmount)) + ' × ' + num(r.fnRate) + '% × ' + fmt(yrs) + ' ปี × ' + pct + '% × 100/107 = ' + fmt(com) + ' → AT ' + (share * 100) + '% = ' + fmt(fnAt);
      } else if (ch === CH.ST && !(share > 0)) fnSrc = 'STOCK: ยังไม่ได้กรอก Fn % ของคันนี้ → 0';
      var accList = (r.acc || []).map(accCom), insList = (r.ins || []).map(insCom);
      var accSum = accList.reduce(function (s, x) { return s + x.com; }, 0), insSum = insList.reduce(function (s, x) { return s + x.com; }, 0);
      cars.push({ idx: i + 1, name: r.name || '', channel: ch || '', o: o, p: p, pNote: pNote, ontop: num(r.ontop), fnAt: fnAt, fnSrc: fnSrc,
        accSum: accSum, accNote: accList.map(function (x) { return x.note; }), insSum: insSum, insNote: insList.map(function (x) { return x.note; }),
        hasName: hasName, isStep: (ch === CH.S1 || ch === CH.S2 || ch === CH.ST), isMG: ch === CH.MG });
    });
    var pick = function (f) { return cars.filter(f); };
    var c1 = pick(function (c) { return c.channel === CH.S1; }), c2 = pick(function (c) { return c.channel === CH.S2; }), cS = pick(function (c) { return c.channel === CH.ST; }), cM = pick(function (c) { return c.isMG; });
    var n1 = c1.length, n2 = c2.length, nS = cS.length, nM = cM.length, L25 = n1 + n2 + nS;
    var m1 = rows.filter(function (r) { return r.channel === CH.S1; });
    var K26v = m1.reduce(function (s, r) { return s + num(r.margin); }, 0), L26v = m1.reduce(function (s, r) { return s + num(r.foc); }, 0);
    var K27 = K26v - L26v, K28 = c2.reduce(function (s, c) { return s + c.o; }, 0), K29 = cS.reduce(function (s, c) { return s + c.o; }, 0);
    lines.push({ key: 'K25', label: 'จำนวนคัน (มีชื่อ)', value: cars.filter(function (c) { return c.hasName; }).length, src: 'นับแถวที่มีชื่อ' });
    lines.push({ key: 'L25', label: 'คันที่นับ STEP/Bonus (ช่อง1+ช่อง2+STOCK, ไม่รวมเหมา)', value: L25, src: n1 + ' + ' + n2 + ' + ' + nS + ' = ' + L25 });
    lines.push({ key: 'K26', label: 'Margin รวม ช่อง 1', value: K26v, src: 'ΣMargin แถวช่อง 1' });
    lines.push({ key: 'L26', label: 'FOC รวม ช่อง 1', value: L26v, src: 'ΣFOC แถวช่อง 1' });
    lines.push({ key: 'K27', label: 'คงเหลือ ช่อง 1', value: K27, src: fmt(K26v) + ' − ' + fmt(L26v) });
    lines.push({ key: 'K28', label: 'คงเหลือ ช่อง 2', value: K28, src: 'Σ(Margin − FOC) ช่อง 2' + (c2.length ? ' = ' + c2.map(function (c) { return fmt(c.o); }).join(' + ') : '') });
    lines.push({ key: 'K29', label: 'คงเหลือ รถ STOCK', value: K29, src: 'Σ(Margin − FOC) STOCK' });
    var rate30 = n1 >= 9 ? 0.30 : n1 >= 4 ? 0.25 : n1 >= 1 ? 0.20 : 0;
    var K30 = K27 > 0 ? K27 * rate30 : 0;
    lines.push({ key: 'K30', label: 'คอม MG ช่อง 1', value: K30, src: K27 > 0 ? (fmt(K27) + ' × ' + (rate30 * 100) + '% (ช่อง 1 = ' + n1 + ' คัน)') : 'คงเหลือช่อง 1 ≤ 0 → 0' });
    var sumP2 = c2.reduce(function (s, c) { return s + (typeof c.p === 'number' ? c.p : 0); }, 0);
    var K31 = K28 < 0 ? 0 : Math.min(sumP2, K28 * 0.2);
    lines.push({ key: 'K31', label: 'คอม MG ช่อง 2', value: K31, src: K28 < 0 ? 'คงเหลือช่อง 2 ติดลบ → 0' : 'min(ΣP ช่อง 2 = ' + fmt(sumP2) + ', ' + fmt(K28) + ' × 20% = ' + fmt(K28 * 0.2) + ')' });
    var K32 = cS.reduce(function (s, c) { return s + (typeof c.p === 'number' ? c.p : 0); }, 0);
    lines.push({ key: 'K32', label: 'คอม MG STOCK', value: K32, src: 'ΣP ของ STOCK (ต่อคันสูงสุด 3,000)' });
    var negs = [], nNeg = 0, Sm = 0;
    if (K27 < 0) { negs.push('ช่อง1 ' + fmt(K27)); Sm += K27; nNeg += n1; }
    if (K28 < 0) { negs.push('ช่อง2 ' + fmt(K28)); Sm += K28; nNeg += n2; }
    if (K29 < 0) { negs.push('STOCK ' + fmt(K29)); Sm += K29; nNeg += nS; }
    var excess = Sm + 5000 * nNeg, K33 = 0, src33;
    if (nNeg === 0) src33 = 'ไม่มีช่องติดลบ → 0';
    else if (Sm >= -20000) src33 = 'ยอดติดลบรวม ' + fmt(Sm) + ' ไม่ถึง −20,000 → ไม่หัก';
    else if (excess >= 0) src33 = 'เฉลี่ยต่อคันไม่เกิน −5,000 (ยอด ' + fmt(Sm) + ' ÷ ' + nNeg + ' คัน) → ไม่หัก';
    else { K33 = 0.1 * excess; src33 = 'ส่วนที่เกิน ' + fmt(Sm) + ' + 5,000×' + nNeg + ' = ' + fmt(excess) + ' × 10% = ' + fmt(K33); }
    lines.push({ key: 'K33', label: 'หักส่วนเกิน', value: K33, src: src33 });
    var K34 = L25 >= 8 ? L25 * 1000 : L25 === 7 ? 5500 : L25 === 6 ? 3000 : L25 === 5 ? 1000 : 0;
    lines.push({ key: 'K34', label: 'Bonus', value: K34, src: 'จำนวน STEP ' + L25 + ' คัน → ' + (L25 >= 8 ? L25 + ' × 1,000' : fmt(K34)) });
    var t1 = Math.min(L25, 3) * 1000, t2 = Math.min(Math.max(L25 - 3, 0), 5) * 2000, t3 = Math.max(L25 - 8, 0) * 3000, K35 = t1 + t2 + t3;
    lines.push({ key: 'K35', label: 'STEP (ขั้นส่วนเพิ่ม)', value: K35, src: 'คัน 1–3 ×1,000 = ' + fmt(t1) + ' + คัน 4–8 ×2,000 = ' + fmt(t2) + ' + คัน 9+ ×3,000 = ' + fmt(t3) });
    var K36 = cars.reduce(function (s, c) { return s + c.ontop; }, 0);
    lines.push({ key: 'K36', label: 'คอม Ontop', value: K36, src: 'ΣOntop ทุกคัน' });
    var fnSum = cars.reduce(function (s, c) { return s + c.fnAt; }, 0), accTotal = cars.reduce(function (s, c) { return s + c.accSum; }, 0), insTotal = cars.reduce(function (s, c) { return s + c.insSum; }, 0);
    var K37 = fnSum + accTotal + insTotal;
    lines.push({ key: 'K37', label: 'คอม FN + อุปกรณ์ + ประกัน', value: K37, src: 'FN (ช่อง 1 20% + STOCK ตามรายคัน) ' + fmt(fnSum) + ' + อุปกรณ์ ' + fmt(accTotal) + ' + ประกัน ' + fmt(insTotal) });
    var K38 = num(monthly.salary);
    lines.push({ key: 'K38', label: 'เงินเดือน', value: K38, src: 'กรอกเอง' });
    var K39 = num(monthly.support);
    lines.push({ key: 'K39', label: 'Sales support (จากอันดับไตรมาส)', value: K39, src: monthly.supportSrc || 'กรอกเอง' });
    var K40 = K30 + K31 + K32 + K33 + K34 + K35 + K36 + K37 + K38 + K39;
    lines.push({ key: 'K40', label: 'รวมค่าคอม', value: K40, src: 'รวมรายการด้านบน' });
    var csiPct = monthly.csiPct, K42 = has(csiPct) ? csiAmount(num(csiPct)) : num(monthly.csi);
    lines.push({ key: 'K42', label: 'หัก/เพิ่ม CSI', value: K42, src: has(csiPct) ? 'CSI ' + num(csiPct) + '% → ' + fmt(K42) : 'ยังไม่กรอก CSI' });
    var K43 = -(num(monthly.absentDays) * 500 + num(monthly.lateMinutes) * 5);
    lines.push({ key: 'K43', label: 'ขาดงาน และ สาย', value: K43, src: '−(' + num(monthly.absentDays) + ' วัน × 500 + ' + num(monthly.lateMinutes) + ' นาที × 5)' });
    var K44 = nM * 1000;
    lines.push({ key: 'K44', label: 'เหมา', value: K44, src: nM + ' คันเหมา × 1,000' });
    var adjList = (monthly.adjustments || []).filter(function (a) { return has(a.amount); }), ADJ = adjList.reduce(function (s, a) { return s + num(a.amount); }, 0);
    lines.push({ key: 'ADJ', label: 'รายการปรับแก้ (+/−)', value: ADJ, src: adjList.length ? adjList.map(function (a) { return (a.label || 'ไม่ระบุ') + ' ' + (num(a.amount) >= 0 ? '+' : '') + fmt(num(a.amount)); }).join(' · ') : 'ไม่มี' });
    var K45 = K40 + K42 + K43 + K44 + ADJ;
    lines.push({ key: 'K45', label: 'ยอดสุดท้าย (ก่อนหัก ภงด./ปกส.)', value: K45, src: 'รวมค่าคอม + เหมา + CSI + ขาด/สาย + ปรับแก้' });
    var oldCom = num(monthly.oldCarCom);
    lines.push({ key: 'OLD', label: 'ค่าคอมรถเก่า (แยกนอกยอดสุทธิ)', value: oldCom, flag: 'แบ่งให้เซลล์ยังไม่ยืนยัน', src: 'กรอกเอง (1–2 คัน 7,000 / 3 คันขึ้นไป 8,000 ต่อคัน)' });
    return { version: VERSION, lines: lines, cars: cars, K: { K40: K40, K45: K45 } };
  }
  function salesSupport(months) {
    months = months || [];
    var total = months.reduce(function (s, m) { return s + num(m.newCars); }, 0), old = months.reduce(function (s, m) { return s + num(m.oldCars); }, 0), avg = total / 3;
    var newRank = avg >= 6 ? 'A' : avg >= 5 ? 'B' : avg >= 4 ? 'C' : avg >= 3 ? 'D' : 'E';
    var oldRank = old >= 3 ? 'A' : old === 2 ? 'B' : old === 1 ? 'C' : 'E';
    var ord = { A: 1, B: 2, C: 3, D: 4, E: 5 }, rank = ord[newRank] >= ord[oldRank] ? newRank : oldRank;
    var per = { A: 9000, B: 6000, C: 4000, D: 3000, E: 0 }[rank];
    return { total: total, avg: avg, old: old, newRank: newRank, oldRank: oldRank, rank: rank, perMonth: per,
      src: 'รถใหม่ ' + total + ' คัน (เฉลี่ย ' + fmt(avg) + '/เดือน) → ' + newRank + ' · รถเก่า ' + old + ' คัน → ' + oldRank + ' · ใช้อันดับต่ำกว่า ' + rank + ' = ' + fmt(per) + ' บาท/เดือน' };
  }
  root.CommCalc = { commCalc: commCalc, VERSION: VERSION, CH: CH, salesSupport: salesSupport, accCom: accCom, insCom: insCom, csiAmount: csiAmount };
})(typeof globalThis !== 'undefined' ? globalThis : this);

// ---------- web → engine
const CR_CH = { '1': 'S1', '2': 'S2', stock: 'ST', mg: 'MG' };
function crunId(R, seller) { return `crun:${R}:${seller || ''}`; }
function crunDoc(R, seller) { return S.ref.get(crunId(R, seller)) || {}; }
// insurance years 2–3 → the commission table (Super = 2-year pack, Triple = 3-year); AT/Honda year 1 earn nothing
function crIns(d) {
  const y2 = d.ins2_by || '', y3 = d.ins3_by || '', B = 'ลูกค้าซื้อ', A = 'AT แถม';
  if (!y2 && !y3) return [];
  if (!y3) return y2 === B ? ['y2_super'] : y2 === A ? ['gift_super'] : [];
  if (y2 === A && y3 === B) return ['b2s3_triple'];
  if (y2 === B && y3 === B) return ['y23_triple'];
  if (y2 === A && y3 === A) return ['gift_triple'];
  if (y2 === B && y3 === A) return ['triple_buy2', 'triple_gift3'];
  return [];
}
// accessories the customer paid for (ใบสั่งแต่งรถ): Honda genuine 5% · Ultimate Care 10% (200 if discounted) · other brands 20% of what is left over FOC
function crAcc(a) {
  const po = (a.rec.flow && a.rec.flow.po) || {};
  // 12/12: what the customer pays for the item: the typed price, else its sale price (a price saved as null counted 0 before)
  const chg = x => x.cprice !== undefined && x.cprice !== null && x.cprice !== '' ? num(x.cprice) : (/^ATG-/.test(x.part || '') || x.custom ? 0 : num(x.sale));
  return (po.items || []).filter(x => x.cpay && chg(x) > 0).map(x => {
    const price = chg(x);
    if (/ultimate/i.test(x.cat || '') || x.ucare) return { kind: 'ult', price, discounted: num(x.sale) > 0 && price < num(x.sale) };
    // 12/12 (user): Honda genuine parts the customer pays IN FULL: 5% of the price before VAT (a part-paid one earns nothing)
    if (/honda แท้/i.test(x.vendor || '')) return num(x.sale) > 0 && price < num(x.sale) ? null : { kind: 'genuine', price };
    return { kind: 'alt', price, foc: num(x.cost) * (num(x.qty) || 1) };
  }).filter(Boolean);
}
function crRow(a, D, run) {
  const d = a.rec.deal || {}, s = saleSum(a, D), cash = isCash(a.rec), raw = (run.cars || {})[a.id] || {};
  // 2/1/70: ค่าคอมพิเศษรายคัน fills the channel / Fn % / Ontop the seller has not typed (typed values win)
  const cs = typeof commSp === 'function' ? commSp(atVin(a)) : null, blank = v => v === undefined || v === null || v === '', auto = {};
  const set = { ...raw };
  if (cs && cs.ch === 'stock' && raw.ch === undefined) { set.ch = 'ST'; auto.ch = true; }
  if (cs && blank(raw.fs) && cs.fs != null) { set.fs = cs.fs; auto.fs = true; }
  const chK = set.mg ? 'MG' : cash ? (cs && cs.ch === 'stock' && set.ch === 'ST' ? 'ST' : 'S1') : set.ch === 'ST' ? 'ST' : CR_CH[d.at_step] || '', ch = chK ? CommCalc.CH[chK] : '';
  if (cs && blank(raw.ontop)) { const o = commSpOntop(cs, chK, cash); if (o != null) { set.ontop = o; auto.ontop = true; } }
  set.auto = auto; set.sp = cs;
  const r = { name: a.cust || '', channel: ch, margin: s.margin === null ? '' : s.margin, foc: num(s.disc) + num(s.foc.v), acc: crAcc(a), ins: crIns(d).map(t => ({ type: t })), ontop: num(set.ontop), fnShare: chK === 'ST' ? num(set.fs) / 100 : 0 };
  if (!cash && d.fin_amount && d.rate !== null && d.term) { r.fnAmount = fnSalesBase(d);   // 12/12: without the credit-protection insurance taken out of the down payment
 r.fnRate = d.rate; r.fnYears = num(d.term) / 12; r.fnPct = d.fn_pct ?? 8; }
  const warn = [];
  if (!chK) warn.push('ยังไม่ระบุช่อง STEP');
  if (chK === 'ST' && !cash && !num(set.fs)) warn.push('STOCK: ยังไม่ใส่ Fn %');
  return { a, r, chK, set, warn, cash };
}
// 12/12 (new flow, user): no per-car "send" any more. A car joins the round sheet by itself once its customer paid in full that month and
// its data is complete (unclaimed, sent back or moved = draft); when that month's sheet was already sent it joins the current round.
// Cars sent with the sheet ('sent') or approved ('ok') stay in their round. key seller|round → cars
var CR_POOL;   // var + lazy: the first render can run before this file's lines
const crShut = (s, R) => ['sent', 'mgr_ok', 'exec_ok', 'exec_edit'].includes(crunDoc(R, s).state);
function crPool(D) {
  if (!CR_POOL) CR_POOL = { v: -1, D: null, m: null };
  if (CR_POOL.v === S.dataV && CR_POOL.D === D && CR_POOL.m) return CR_POOL.m;
  const m = new Map(), cur = D.today.slice(0, 7);
  for (const a of D.at) {
    if (a.cancelled || a.demo) continue; const c = claimOf(a), s = a.sales || ''; let R = null;
    if (c && (c.status === 'ok' || c.status === 'sent')) R = c.round;
    else {
      if (!atVin(a) || commGaps(a, D).length) continue;
      if (c && (c.status === 'draft' || c.status === 'back') && c.round) R = c.round;
      else { const cm = claimMonthOf(a, D); if (!cm || cm.m < claimFrom()) continue; R = cm.m; }
      if (crShut(s, R)) { if (cur > R && !crShut(s, cur)) R = cur; else continue; }
    }
    if (!R) continue; const k = s + '|' + R; if (!m.has(k)) m.set(k, []); m.get(k).push(a);
  }
  CR_POOL.v = S.dataV; CR_POOL.D = D; CR_POOL.m = m; return m;
}
// 18/12: months before the claim rounds (no real sheet): the cars by the month the commission falls in, for the overview only
var CR_POOL_OLD = {};
function crPoolOld(D) {
  if (CR_POOL_OLD.v === S.dataV && CR_POOL_OLD.D === D && CR_POOL_OLD.m) return CR_POOL_OLD.m;
  const m = new Map(), from = claimFrom();
  for (const a of D.at) {
    if (a.cancelled || a.demo || !atVin(a)) continue; const cm = claimMonthOf(a, D); if (!cm || cm.m >= from) continue;
    const k = (a.sales || '') + '|' + cm.m; if (!m.has(k)) m.set(k, []); m.get(k).push(a);
  }
  CR_POOL_OLD.v = S.dataV; CR_POOL_OLD.D = D; CR_POOL_OLD.m = m; return m;
}
function crPoolFor(D, R) { return R < claimFrom() ? crPoolOld(D) : crPool(D); }
function crCars(D, R, seller) { return (crPoolFor(D, R).get((seller || '') + '|' + R) || []).slice().sort((p, q) => String(payFullDate(p) || '').localeCompare(String(payFullDate(q) || ''))); }
// ---- the round sheet (ใบสรุปรอบ, 1/12, the hybrid flow): cars are still sent and confirmed one by one during the month; the cars the
// manager confirmed fill the seller's round sheet by themselves. The seller fills the sheet (STEP channel, เหมา, Ontop, absent / late,
// old cars, adjustments) and sends it once; the manager approves it (or sends it back), the seller prints the cover for the executive,
// the executive approves it in the web and the sheet locks. A car confirmed after the sheet was sent / approved reopens the sheet.
// ref crun:<R>:<seller> = { state: draft|sent|mgr_ok|exec_ok|back, car_ids, k45, sent_*, mgr_*, exec_*, back_*, cars, absent, late,
// old, old_n, adj, support_mgr, hist }. Salary is fixed at 6,000; Sales support comes from the previous quarter (the manager may
// change it); CSI is entered once per branch (ref csi:<R> = { PSC: 97.2, ... }) by the branch admin and up.
const CR_SAL = 6000;
const CR_ST = { exec_edit: ['ผู้บริหารกำลังแก้ (หลังอนุมัติ)', 'warn'], draft: ['ยังไม่ส่งใบสรุป', 'muted'], sent: ['รอ ผจก. ตรวจ', 'neutral'], mgr_ok: ['ผจก. อนุมัติ · รอผู้บริหาร', 'neutral'], exec_ok: ['ผู้บริหารอนุมัติแล้ว', 'good'], back: ['ส่งกลับแก้', 'warn'], reopen: ['มีคันเพิ่ม · ต้องส่งใหม่', 'warn'] };
const crChip = st => chip(...(CR_ST[st] || [st, 'muted']));
// 20/12 (user): CSI is kept by the month of the score; round N uses the CSI of month N-1 (round 11 ← CSI of October)
function crCsiMonth(R) { const [y, m] = String(R).split('-').map(Number); return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7); }
function crCsiDoc(R) { return S.ref.get('csi:' + crCsiMonth(R)) || {}; }
function crCsiCan(br) { const r = S.role.role; return r === 'exec' || (r === 'admin' ? S.role.branch === br : mgrBranches().includes(br)); }
function crSellerBr(D, R, seller) {   // the seller's branch (sales list), else the branch most of the round's cars came from
  const sb = salesBranch(seller); if (sb) return sb;
  const n = {}; crCars(D, R, seller).forEach(a => { n[a.br] = (n[a.br] || 0) + 1; });
  return Object.keys(n).sort((p, q) => n[q] - n[p])[0] || (D.at.find(x => (x.sales || '') === seller) || {}).br || '';
}
function crPend(D, R, seller) { return D.at.filter(a => !a.cancelled && (a.sales || '') === seller && claimOf(a) && claimOf(a).status === 'sent' && claimOf(a).round === R).length; }
function crMySeller(D) { const a = D.at.find(x => isMine(x.sales)); return a ? a.sales : (S.role.sales || null); }
function crWho(D) { return isSales() ? crMySeller(D) : claimState(D).crS; }
function crState(D, R, seller, run) {
  run = run || crunDoc(R, seller);
  const st = run.state || (run.checked ? 'mgr_ok' : 'draft');
  if (['sent', 'mgr_ok', 'exec_ok'].includes(st) && Array.isArray(run.car_ids) && crCars(D, R, seller).map(a => a.id).sort().join(',') !== [...run.car_ids].sort().join(',')) return 'reopen';
  return st;
}
const crEditable = st => ['draft', 'back', 'reopen'].includes(st);
// 12/12: the executive may reopen an approved sheet, fix it, and approve it again (cancel restores the sheet and the cars' terms)
function crXEd(st) { return st === 'exec_edit' && S.role.role === 'exec'; }
// one line on a sheet the executive changed after approving: why, old → new total
function crXNote(rn, cur) {
  const x = rn.xedit, last = (rn.exec_edits || []).slice(-1)[0];
  if (x) return `<b>ผู้บริหารกำลังแก้ไขหลังอนุมัติ</b> · ${esc(x.why || '')} · ยอดเดิม ${crM(x.net0)}${cur != null ? ` → ตอนนี้ ${crM(cur)}` : ''}`;
  return last ? `<b>ผู้บริหารแก้ไขหลังอนุมัติ</b> ${fmtDT(last.at)}${last.by ? ' · ' + esc(last.by) : ''} · ${esc(last.why || '')} · ยอดเดิม ${crM(last.from)} → ยอดใหม่ ${crM(last.to)}${(rn.exec_edits || []).length > 1 ? ` (แก้ ${rn.exec_edits.length} ครั้ง)` : ''}` : '';
}
const crHas = v => v !== undefined && v !== null && v !== '';
function crCalc(D, R, seller) {
  const run = crunDoc(R, seller), xs = crCars(D, R, seller).map(a => crRow(a, D, run)), br = crSellerBr(D, R, seller), csi = crCsiDoc(R)[br];   // CSI is the branch's: one value for every sheet of the branch, approved or not (user 12/12)
  const sup = crSupport(D, R, seller, !crEditable(crState(D, R, seller, run))), supMgr = crHas(run.support_mgr), supV = supMgr ? num(run.support_mgr) : sup.perMonth;
  const res = CommCalc.commCalc(xs.map(x => x.r), { salary: CR_SAL, support: supV, supportSrc: supMgr ? `ผจก. แก้ (อัตโนมัติ ${crM(sup.perMonth)})` : sup.src, csiPct: crHas(csi) ? num(csi) : undefined, absentDays: run.absent, lateMinutes: run.late, adjustments: run.adj || [], oldCarCom: run.old });
  const old = res.lines.find(l => l.key === 'OLD'); if (old) { old.label = 'รถเก่า'; old.flag = ''; old.src = 'กรอกเอง (1–2 คัน 7,000 / 3 คันขึ้นไป 8,000 ต่อคัน)'; }
  res.lines.push({ key: 'NET', label: 'สรุปรวมค่าคอม', value: num(res.K.K45) + num(old && old.value), src: 'รวมคอม + รถเก่า + CSI + ขาด/สาย + เหมา + ปรับแก้' });
  const L = k => res.lines.find(l => l.key === k) || { value: 0 };
  return { run, xs, res, L, br, csi, csiM: crCsiMonth(R), sup, supV, supMgr, state: crState(D, R, seller, run), warn: xs.some(x => x.warn.length), csiOk: crHas(csi) };
}
// the sellers of the round (cars confirmed or waiting in the user's branches)
function crSellers(D, R) {
  const m = new Map();
  for (const [key, xs] of crPoolFor(D, R)) { const i = key.lastIndexOf('|'); if (key.slice(i + 1) !== R || !xs.length || !claimScopeOk(xs[0])) continue; const k = key.slice(0, i); m.set(k, { s: k, br: xs[0].br, ok: xs.length, wait: 0 }); }
  // 12/12: a seller with no car this month still has a sheet (salary, support, CSI…) once it was started
  for (const [id, r] of S.ref) { if (!String(id).startsWith(`crun:${R}:`) || !r || !r.no_cars) continue; const k = String(id).slice(`crun:${R}:`.length);
    if (m.has(k)) continue; const br = salesBranch(k) || r.br || ''; if (!(isSales() ? isMine(k) : S.role.role === 'exec' || inChargeBr(br))) continue; m.set(k, { s: k, br, ok: 0, wait: 0, empty: true }); }
  return [...m.values()].sort((p, q) => q.ok - p.ok || String(p.s).localeCompare(String(q.s), 'th'));
}
const crM = v => ((Math.round(num(v) * 100) / 100) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
function crLinesTable(c, keys) {
  return `<table class="w-full text-sm">${keys.map(k => { const l = c.L(k); return `<tr class="border-t border-line"><td class="py-1 pr-2">${esc(l.label || '')}${l.flag ? ` <span class="chip" style="background:var(--warn-soft);color:var(--warn)">${esc(l.flag)}</span>` : ''}<div class="text-xs text-muted">${esc(l.src || '')}</div></td><td class="py-1 text-right num nowrap ${k === 'NET' ? 'font-semibold' : ''}" style="${num(l.value) < 0 ? 'color:var(--bad)' : ''}${k === 'NET' ? ';font-size:1.25rem;color:var(--red)' : ''}">${crM(l.value)}</td></tr>`; }).join('')}</table>`;
}
// 11/12 (user): a guide for the old-car commission from the round's cars whose booking has a trade-in (round = month paid in full):
// 1–2 cars 7,000 each, 3 or more 8,000 each; the seller may still type another figure (an old car without a new-car sale)
function crOldGuide(c) {
  const xs = c.xs.filter(x => x.a.rec && x.a.rec.trade && x.a.rec.trade.has), n = xs.length, rate = n >= 3 ? 8000 : 7000;
  return { n, amt: n * rate, note: n ? `แนะนำจากใบจองที่มีรถเก่า: ${n} คัน × ${crM(rate)} = ${crM(n * rate)} (${xs.map(x => esc(x.a.cust || '')).join(', ')}) · แก้ได้ถ้ามีรถเก่าที่ลูกค้าไม่ได้ซื้อรถใหม่` : 'ใบจองในรอบนี้ยังไม่มีคันที่ระบุรถเก่า · กรอกเองได้' };
}
const CR_KEYS = ['K27', 'K28', 'K29', 'K30', 'K31', 'K32', 'K33', 'K34', 'K35', 'K36', 'K37', 'K38', 'K39', 'K40', 'OLD', 'K42', 'K43', 'K44', 'ADJ', 'NET'];
var crInpS = 'class="p-1 rounded border border-line text-right"';
// the cars of the sheet; edit = the seller may change channel / เหมา / Fn % / Ontop
function crCarTable(c, D, edit, mgr) {   // mgr: the manager / executive checking a sent set may fix its commission campaigns
  const dis = edit ? '' : 'disabled';
  const rows = c.xs.map((x, i) => { const rc = c.res.cars[i], s = saleSum(x.a, D), cl = claimOf(x.a) || {};
    const cur = x.set.mg ? (x.cash ? 'S1' : x.set.ch === 'ST' ? 'ST' : CR_CH[(x.a.rec.deal || {}).at_step] || '') : x.chK;
    const chSel = !edit ? `<span class="text-sm nowrap">${x.set.mg ? 'เหมา' : esc(({ S1: 'ช่อง 1', S2: 'ช่อง 2', ST: 'STOCK' })[x.chK] || '—')}${x.cash ? ' <span class="text-xs text-muted">(ซื้อสด)</span>' : ''}${x.chK === 'ST' && !x.cash ? ` · Fn ${esc(x.set.fs ?? '—')}%` : ''}</span>`
      : x.cash ? `<span class="text-sm" style="${x.set.auto && x.set.auto.ch ? 'background:var(--warn-soft)' : ''}">${x.chK === 'ST' ? 'STOCK' : 'ช่อง 1'} <span class="text-xs text-muted">(ซื้อสด)</span></span>`
      : `<select data-crc="ch" data-id="${esc(x.a.id)}" ${dis || (x.set.mg ? 'disabled' : '')} class="p-1 rounded border border-line" style="background:${x.set.auto && x.set.auto.ch ? 'var(--warn-soft)' : 'var(--surface)'}"><option value="">—</option>${[['S1', 'ช่อง 1'], ['S2', 'ช่อง 2'], ['ST', 'STOCK']].map(([k, t]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const mgBox = !edit ? '' : `<label class="text-xs flex items-center gap-1 mt-1"><input type="checkbox" data-crc="mg" data-id="${esc(x.a.id)}" ${x.set.mg ? 'checked' : ''} ${dis}> เหมา</label>`;
    return `<tr class="border-t border-line align-top"><td class="py-2 pr-2">${i + 1}</td><td class="pr-2" style="min-width:11rem"><a class="underline" data-act="at-open" data-id="${esc(x.a.id)}">${esc(x.a.cust || '')}</a><div class="text-xs text-muted">${esc(crCarShort(x.a))}${x.set.sp ? ' ' + chip('คอมพิเศษ', 'warn') : ''}</div>${cl.status === 'ok' ? `<div class="text-xs" style="color:var(--good)">✓ อนุมัติ ${cl.ok_at ? fmtD(cl.ok_at) : ''}</div>` : `<div class="text-xs text-muted">ชำระครบ ${payFullDate(x.a) ? fmtD(payFullDate(x.a)) : '—'}</div>`}${cl.back_flag ? `<div class="text-xs" style="color:var(--bad)">มีปัญหา: ${esc(cl.back_why || '')}</div>` : ''}
      <div class="flex flex-wrap gap-1 mt-1">${edit && !mgr ? `<button class="btn btn-ghost btn-sm" data-act="dcom-open" data-id="${esc(x.a.id)}">แคมเปญ</button>` : ''}${mgr ? `<button class="btn btn-ghost btn-sm" data-act="dcom-open" data-mgr="1" data-id="${esc(x.a.id)}" title="แคมเปญ / สิทธิพิเศษที่ใช้คิดค่าคอมเซลล์ · ไม่กระทบบัญชี">แก้เงื่อนไขเซลล์</button><button class="btn btn-ghost btn-sm" data-act="rpt-terms" data-id="${esc(x.a.id)}" title="เงื่อนไขขายที่ส่งบัญชี · ไม่กระทบค่าคอมเซลล์">แก้เงื่อนไขส่งบัญชี</button>${s.com && !s.com.same ? `<button class="btn btn-ghost btn-sm" data-act="cl-com-acct" data-id="${esc(x.a.id)}">แก้ให้ตรงกับบัญชี</button>` : ''}` : ''}<button class="btn btn-ghost btn-sm" data-act="sale-app" data-id="${esc(x.a.id)}">ใบอนุมัติขาย</button></div>${x.warn.length ? `<div class="text-xs" style="color:var(--warn)">${x.warn.map(esc).join(' · ')}</div>` : ''}</td>
      <td class="pr-2">${chSel}${mgBox}${x.chK === 'ST' && edit && !x.cash ? `<div class="mt-1"><input type="number" step="0.01" data-crc="fs" data-id="${esc(x.a.id)}" value="${esc(x.set.fs ?? '')}" ${dis} placeholder="Fn %" ${crInpS} style="background:${x.set.auto && x.set.auto.fs ? 'var(--warn-soft)' : 'var(--surface)'};width:5rem"></div>` : ''}</td>
      <td class="text-right num">${crM(s.margin)}</td><td class="text-right num">${crM(num(s.disc) + num(s.foc.v))}</td><td class="text-right num" style="${rc.o < 0 ? 'color:var(--bad)' : ''}">${crM(rc.o)}</td><td class="text-right num">${typeof rc.p === 'number' ? crM(rc.p) : esc(rc.p)}</td>
      <td class="text-right num">${crM(rc.fnAt)}</td><td class="text-right num">${crM(rc.accSum)}</td><td class="text-right num">${crM(rc.insSum)}</td>
      <td class="text-right">${edit ? `<input type="number" data-crc="ontop" data-id="${esc(x.a.id)}" value="${esc(x.set.ontop ?? '')}" placeholder="0" ${crInpS} style="background:${x.set.auto && x.set.auto.ontop ? 'var(--warn-soft)' : 'var(--surface)'};width:5.5rem" ${x.set.auto && x.set.auto.ontop ? 'title="จากค่าคอมพิเศษรายคัน"' : ''}>` : `<span class="num" style="${x.set.auto && x.set.auto.ontop ? 'background:var(--warn-soft)' : ''}">${crM(x.set.ontop)}</span>`}</td></tr>
      <tr><td></td><td colspan="10" class="pb-2 text-xs text-muted">${[rc.fnSrc, rc.pNote].concat(rc.accNote, rc.insNote).filter(Boolean).map(esc).join(' · ')}</td></tr>`; }).join('');
  return `<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th>#</th><th class="text-left">ลูกค้า / รถ</th><th class="text-left">ช่อง</th><th class="text-right">Margin</th><th class="text-right">FOC (ส่วนลด+ของแถม)</th><th class="text-right">คงเหลือ</th><th class="text-right">ส่วนพิเศษ (P)</th><th class="text-right">FN (AT)</th><th class="text-right">อุปกรณ์</th><th class="text-right">ประกัน</th><th class="text-right">Ontop</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
// the monthly part; who: 'sales' (edit = may change) or 'mgr' (supEdit = the manager may change Sales support)
function crMonthly(c, edit, supEdit) {
  const rn = c.run, dis = edit ? '' : 'disabled';
  const row = (l, v, note) => `<div class="flex items-center gap-2 py-1 border-t border-line"><span class="flex-1 text-sm">${l}${note ? `<div class="text-xs text-muted">${note}</div>` : ''}</span>${v}</div>`;
  const ro = v => `<span class="num px-2 py-1 rounded" style="background:var(--surface-2)">${v}</span>`;
  const inp = (k, v, w) => !edit ? ro(crM(v)) : `<input type="number" inputmode="decimal" data-cr="${k}" value="${esc(v ?? '')}" ${dis} placeholder="0" ${crInpS} style="background:var(--surface);width:${w || '6rem'}">`;
  const csiA = c.csiOk ? CommCalc.csiAmount(num(c.csi)) : null, og = crOldGuide(c);
  const adj = (rn.adj || []).map((x, i) => `<div class="flex gap-2 mb-1"><input class="flex-1 min-w-0 p-1 rounded border border-line" style="background:var(--surface)" data-cra="label" data-i="${i}" value="${esc(x.label || '')}" ${dis}><input type="number" class="p-1 rounded border border-line text-right" style="background:var(--surface);width:7rem" data-cra="amount" data-i="${i}" value="${esc(x.amount ?? '')}" ${dis}>${edit ? (S.crAdjAsk === `${crunId(rn.round, rn.seller)}|${i}` ? `<button class="btn btn-sm" style="background:var(--bad);color:#fff" data-act="cr-adj-del" data-i="${i}" data-ok="1" aria-label="ยืนยันลบ ${esc(x.label || '')}">ยืนยันลบ</button><button class="btn btn-ghost btn-sm" data-act="cr-adj-del-no">ไม่ลบ</button>` : `<button class="btn btn-ghost btn-sm" data-act="cr-adj-del" data-i="${i}">ลบ</button>`) : ''}</div>${S.crAdjAsk === `${crunId(rn.round, rn.seller)}|${i}` ? `<div class="text-xs mb-1" style="color:var(--bad)">ลบ "${esc(x.label || '')}" ${esc(fmtAdj(x.amount))} ใช่ไหม · กด ยืนยันลบ อีกครั้ง</div>` : ''}`).join('');
  return `<div class="card p-3 mb-3"><h3 class="font-semibold mb-1">รายเดือน</h3>
    ${row('เงินเดือน', ro(crM(CR_SAL)), 'คงที่')}
    ${row(`Sales support${c.supMgr ? ' (ผจก. แก้)' : ' (อัตโนมัติ)'}`, supEdit ? `<input type="number" data-cr="support_mgr" value="${esc(rn.support_mgr ?? '')}" placeholder="${esc(crM(c.sup.perMonth))}" ${crInpS} style="background:var(--surface);width:6rem">` : ro(crM(c.supV)), esc(c.sup.src) + (supEdit ? ' · เว้นว่าง = ใช้อัตโนมัติ' : ''))}
    ${row(`CSI สาขา ${esc(c.br)} เดือน ${fmtM(c.csiM)}`, ro(c.csiOk ? `${num(c.csi)}% → ${crM(csiA)}` : 'รอกรอก'), c.csiOk ? 'ค่าของสาขา · แก้ที่ช่อง CSI ด้านบน · ทุกใบในสาขาเปลี่ยนตาม' : 'แอดมินสาขา / ผจก. ยังไม่ได้กรอก CSI สาขานี้')}
    ${row('ขาดงาน (วัน) · สาย (นาที)', `${inp('absent', rn.absent, '4.5rem')}${inp('late', rn.late, '4.5rem')}`)}
    ${row('ค่าคอมรถเก่า (บาท)', inp('old', rn.old), og.note)}
    ${row('รถเก่าเทิร์นเดือนนี้ (คัน)', inp('old_n', rn.old_n, '4.5rem'), 'ใช้คิด Sales support ไตรมาสถัดไป')}
    ${edit && og.n && (num(rn.old) !== og.amt || num(rn.old_n) !== og.n) ? `<div class="text-right mt-1"><button class="btn btn-ghost btn-sm" data-act="cr-old-guide">ใช้ตัวเลขแนะนำ (${og.n} คัน · ${crM(og.amt)})</button></div>` : ''}
    <div class="text-sm font-semibold mt-3 mb-1">รายการปรับแก้ (+/−)</div>${adj || '<p class="text-xs text-muted">ไม่มี</p>'}${edit ? '<button class="btn btn-ghost btn-sm mt-1" data-act="cr-adj-add">+ เพิ่มรายการ</button>' : ''}</div>`;
}
function crTotalBox(c, R) {
  return `<div class="card p-3 mb-3 text-center"><div class="text-xs text-muted">${['draft', 'back', 'reopen'].includes(c.state) ? 'ค่าคอมโดยประมาณ · ยังไม่ผ่าน ผจก.' : 'สรุปรวมค่าคอม'} รอบ ${fmtM(R)} · ${c.xs.length} คัน</div><div class="text-3xl font-semibold num" style="color:var(--red)">${crM(c.L('NET').value)}</div><div class="text-xs text-muted">ก่อนหัก ภงด./ปกส. · ยังไม่ใช่ยอดจ่ายจนผู้บริหารอนุมัติ</div>
    <details class="mt-2 text-left"><summary class="text-sm cursor-pointer">ที่มาของตัวเลข</summary>${crLinesTable(c, CR_KEYS)}</details></div>`;
}
function crHistLine(rn) {
  const h = (rn.hist || []).filter(x => /ส่งใบสรุป|อนุมัติ|ส่งกลับ|ดึงกลับ/.test(x.act || '') && !/หลังอนุมัติ:/.test(x.act || '')).slice(-4);
  return h.length ? `<div class="text-xs text-muted mb-2">ประวัติ: ${h.map(x => `${esc(x.act)} ${fmtDT(x.at)}${x.by ? ' · ' + esc(x.by) : ''}`).join(' → ')}</div>` : '';
}
function crPrintLabel(st) { return { sent: 'พิมพ์ใบปะ (รอ ผจก. ตรวจ)', mgr_ok: 'พิมพ์ใบปะส่งผู้บริหาร', exec_ok: 'พิมพ์ใบปะ (อนุมัติแล้ว)' }[st] || 'พิมพ์ใบปะ (ร่าง)'; }
// the seller's tab "ใบสรุปรอบ"
function crSheetSales(D, R) {
  const seller = crMySeller(D); if (!seller) return '<p class="text-sm text-muted">ไม่พบชื่อเซลล์</p>';
  const pend = crPend(D, R, seller), n = crCars(D, R, seller).length;
  if (!n && !crunDoc(R, seller).no_cars) return `<p class="text-sm text-muted">รอบ ${fmtM(R)} ยังไม่มีรถที่ลูกค้าชำระครบและข้อมูลครบ · รถจะเข้าใบสรุปของเดือนที่ลูกค้าชำระครบเอง (ดูแท็บ "ข้อมูลยังไม่ครบ")</p>
    <div class="card p-3 mt-2"><p class="text-sm mb-2">เดือนนี้ไม่มียอดปล่อย แต่ยังเบิกเงินเดือน / Sales support / CSI ได้</p><button class="btn btn-red" data-act="cr-empty-start">ทำใบสรุปเดือนนี้ (ไม่มียอดปล่อย)</button></div>`;
  const c = crCalc(D, R, seller), st = c.state, rn = c.run, edit = crEditable(st);
  const ban = (t, tone) => `<div class="p-3 rounded-lg mb-3 text-sm" style="background:var(--${tone}-soft);color:var(--${tone})">${t}</div>`;
  const banner = st === 'reopen' ? ban(`<b>มีคันยืนยันเพิ่ม</b> · ใบสรุปที่ส่ง${rn.state === 'sent' ? '' : '/อนุมัติ'}ไว้ (${crM(rn.k45)}) ถูกเปิดใหม่ · ยอดใหม่ ${crM(c.L('NET').value)} · ส่งใบสรุปใหม่อีกครั้ง`, 'warn')
    : st === 'back' ? ban(`<b>ส่งกลับแก้</b> · ${esc(rn.back_why || '')}${rn.back_by ? ' · ' + esc(rn.back_by) : ''}`, 'warn')
    : st === 'sent' ? ban(`ส่งชุดเบิกแล้ว ${fmtDT(rn.sent_at)} · รอ ผจก. ตรวจ · ต้องการแก้กด "ดึงกลับมาแก้"`, 'good')
    : st === 'mgr_ok' ? ban(`<b>ผจก. อนุมัติแล้ว</b> ${esc(rn.mgr_by || rn.checked_by || '')} ${fmtDT(rn.mgr_at || rn.checked_at)} · รอผู้บริหารอนุมัติ`, 'good')
    : st === 'exec_ok' ? ban(`<b>ผู้บริหารอนุมัติแล้ว</b> ${esc(rn.exec_by || '')} ${fmtDT(rn.exec_at)} · ใบสรุปล็อกแล้ว`, 'good') + (crXNote(rn) ? ban(crXNote(rn), 'warn') : '')
    : st === 'exec_edit' ? ban(crXNote(rn, c.L('NET').value) + ' · แก้ไม่ได้ระหว่างนี้', 'warn') : '';
  const why = c.warn ? 'เลือกช่อง / ใส่ Fn % ให้ครบทุกคันก่อน' : '';
  const btns = `<div class="grid gap-2 mb-1" style="grid-template-columns:1fr 1fr"><button class="btn btn-ghost" data-act="cr-print-set" data-s="${esc(seller)}">พิมพ์ชุดเบิก / เลือกพิมพ์…</button>${edit ? `<button class="btn btn-red" data-act="cr-send" ${why ? `disabled title="${esc(why)}"` : ''}>${st === 'draft' ? 'ส่งให้ ผจก. ›' : 'ส่งชุดใหม่ให้ ผจก. ›'}</button>` : st === 'sent' ? '<button class="btn btn-ghost" data-act="cr-pull">ดึงกลับมาแก้</button>' : '<span></span>'}</div>
    ${edit ? `<p class="text-xs text-muted mb-3">${why ? esc(why) + ' · ' : ''}ส่งทั้งชุดครั้งเดียว · ผจก. ตรวจทุกคันพร้อมใบสรุป</p>` : ''}`;
  return `<div class="flex flex-wrap items-center gap-2 mb-2 text-sm text-muted">รอบ ${fmtM(R)} ${crChip(st)}${edit ? `<button class="btn btn-ghost btn-sm" data-act="cr-move-open" data-s="${esc(seller)}">ย้ายรอบ…</button>` : ''}</div>${crHistLine(rn)}${banner}
    <div class="card p-3 mb-3"><h3 class="font-semibold mb-2">${!c.xs.length ? 'เดือนนี้ไม่มียอดปล่อย (ใบสรุปเงินเดือน / Sales support / CSI)' : `รถในรอบนี้ ${c.xs.length} คัน (ลูกค้าชำระครบ ข้อมูลครบ)`}</h3>${crCarTable(c, D, edit)}</div>
    ${crMonthly(c, edit, false)}${crTotalBox(c, R)}${btns}`;
}
// CSI of the branches, once per branch per round (branch admin and up)
// approved sheets of a branch in a round (CSI changes reach them too)
function crCsiApproved(D, R, br) { return crSellers(D, R).filter(x => x.br === br).map(x => ({ s: x.s, c: crCalc(D, R, x.s) })).filter(x => ['exec_ok', 'exec_edit'].includes(x.c.state)); }
// 12/12 (user, แบบ ก): once a sheet of the branch is approved, only the executive may change its CSI
function crCsiEdit(D, R, br) { return crCsiCan(br) && (S.role.role === 'exec' || !crCsiApproved(D, R, br).length); }
function crCsiBox(D, R) {
  const brs = BRS.filter(crCsiCan); if (!brs.length) return '';
  const doc = crCsiDoc(R), lock = brs.filter(b => !crCsiEdit(D, R, b));
  return `<div class="card p-3 mb-3 flex flex-wrap items-center gap-3"><b>CSI เดือน ${fmtM(crCsiMonth(R))}</b> <span class="text-xs text-muted">(ใช้กับรอบ ${fmtM(R)})</span>${brs.map(b => `<label class="flex items-center gap-1 text-sm">${b} <input type="number" step="0.01" inputmode="decimal" data-csi="${b}" value="${esc(doc[b] ?? '')}" ${crInpS} ${lock.includes(b) ? 'disabled title="มีใบที่ผู้บริหารอนุมัติแล้ว · ผู้บริหารเท่านั้นแก้ได้"' : ''} style="background:var(--surface);width:5.5rem"> %</label>`).join('')}<span class="text-xs text-muted">แอดมินสาขาขึ้นไปกรอก · ครั้งเดียวต่อสาขา · ทุกเซลล์ในสาขาใช้ค่านี้ รวมใบที่อนุมัติแล้ว${lock.length ? ` · ${lock.join(', ')} ล็อก: มีใบอนุมัติแล้ว ผู้บริหารเท่านั้นแก้ได้` : S.role.role === 'exec' ? ' · หลังมีใบอนุมัติ ผู้บริหารเท่านั้นแก้ได้' : ''}</span></div>`;
}
function crCsiModal(m, D) {
  return `<h2 class="font-head text-xl font-semibold mb-1">แก้ CSI สาขา ${esc(m.br)} เดือน ${fmtM(crCsiMonth(m.R))}</h2><p class="text-sm mb-2">${m.from === '' || m.from == null ? '(ว่าง)' : m.from + '%'} → <b>${m.v === '' ? '(ว่าง)' : m.v + '%'}</b> · รอบ ${fmtM(m.R)}</p>
    <p class="text-sm" style="color:var(--warn)">จะกระทบใบที่ผู้บริหารอนุมัติแล้ว ${m.list.length} ใบ · ยอดคิดใหม่และบันทึกในประวัติของแต่ละใบ</p>
    <div class="text-sm mt-2">${m.list.map(x => `<div class="py-1 border-t border-line">${salesName(x.s)} <span class="text-muted">ยอดตอนนี้ ${crM(x.net)}</span></div>`).join('')}</div>
    <div class="mt-4 flex gap-2 justify-end"><button class="btn btn-ghost" data-act="cr-csi-cancel">ยกเลิก</button><button class="btn btn-red" data-act="cr-csi-ok">ยืนยันแก้ CSI</button></div>`;
}
async function crCsiWrite(br, R, v) {
  const M = crCsiMonth(R), id = 'csi:' + M, cur = { ...(S.ref.get(id) || {}) }, at = new Date().toISOString();
  cur[br] = v; cur.month = M; cur.round = R; cur.hist = [...(cur.hist || []), { br, v, at, by: S.me.name || '' }].slice(-40);
  return write('ref', id, cur);
}
// manager / executive: want = 'sent' (ใบสรุปรอตรวจ), 'mgr_ok' (รอผู้บริหาร) or '' (ภาพรวมรอบ: every seller)
function crSheetMgr(D, st, want) {
  const R = st.round, all = crSellers(D, R).filter(x => x.ok || x.empty).map(x => ({ ...x, c: crCalc(D, R, x.s) }));
  const ov = want ? null : crOvState(D), isEx = S.role.role === 'exec', list = want ? all.filter(x => x.c.state === want || (want === 'mgr_ok' && isEx && x.c.state === 'sent')) : all.filter(x => (!ov.br || crOvBr(x) === ov.br) && (!ov.s || x.s === ov.s));
  const head = (want === 'mgr_ok' ? '' : crCsiBox(D, R)) + (want ? '' : crOverview(D, st));
  if (!list.length) return head + `<p class="text-sm text-muted">${want === 'sent' ? `รอบ ${fmtM(R)} ยังไม่มีใบสรุปที่เซลล์ส่งมา` : want === 'mgr_ok' ? `รอบ ${fmtM(R)} ไม่มีใบสรุปที่รอผู้บริหารอนุมัติ` : `รอบ ${fmtM(R)} ยังไม่มีคันที่ยืนยัน`}</p>`;
  const cur = list.find(x => x.s === st.crS) || list[0]; st.crS = cur.s;
  const c = cur.c, rn = c.run, s = cur.s, stt = c.state;
  const side = `<div class="card p-3 mb-3"><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th class="text-left">เซลล์</th><th class="text-right">คัน</th><th class="text-right">ยอด</th></tr></thead><tbody>${list.map(x => `<tr class="border-t border-line cursor-pointer" style="${x.s === s ? 'background:var(--surface-2)' : ''}" data-act="cr-pick" data-s="${esc(x.s)}"><td class="py-2 pr-2 ${x.s === s ? 'font-semibold' : ''}">${salesName(x.s)}<div class="text-xs text-muted font-normal">${esc(x.br || '')}${x.c.run.sent_at ? ' · ส่ง ' + fmtD(x.c.run.sent_at) : ''}${x.wait ? ` · รอยืนยัน ${x.wait}` : ''}</div>${want ? '' : `<div class="mt-1">${crChip(x.c.state)}</div>`}</td><td class="text-right num">${x.ok}</td><td class="text-right num">${crM(x.c.L('NET').value)}</td></tr>`).join('')}</tbody></table></div></div>`;
  const isExec = S.role.role === 'exec', canM = stt === 'sent' && claimApprover(), canE = (stt === 'mgr_ok' || stt === 'sent') && isExec, xe = crXEd(stt);
  const acts = `${stt === 'exec_ok' && isExec ? `<button class="btn btn-ghost btn-sm" data-act="cr-xedit-open" data-s="${esc(s)}">แก้ไขหลังอนุมัติ…</button>` : ''}${xe ? `<button class="btn btn-ghost btn-sm" data-act="cr-move-open" data-s="${esc(s)}">ย้ายรอบ…</button><button class="btn btn-ghost btn-sm" data-act="cr-xedit-cancel" data-s="${esc(s)}">ยกเลิกการแก้</button><button class="btn btn-red btn-sm" data-act="cr-xedit-save" data-s="${esc(s)}" ${!c.csiOk ? 'disabled title="กรอก CSI สาขาก่อน"' : ''}>บันทึกและอนุมัติใหม่</button>` : ''}${crEditable(stt) && (claimApprover() || isExec) ? `<button class="btn btn-ghost btn-sm" data-act="cr-move-open" data-s="${esc(s)}">ย้ายรอบ…</button>` : ''}${canM || canE ? `<button class="btn btn-ghost btn-sm" data-act="cr-back-open" data-s="${esc(s)}">ส่งกลับทั้งชุด…</button>` : ''}${canM ? `<button class="btn btn-red btn-sm" data-act="cr-mok" data-s="${esc(s)}" ${!c.csiOk ? 'disabled title="กรอก CSI สาขาก่อน"' : c.warn ? 'disabled title="ยังมีคันที่ไม่ได้เลือกช่อง"' : ''}>อนุมัติทั้งชุด › ส่งผู้บริหาร</button>` : ''}${canE ? `<button class="btn btn-red btn-sm" data-act="cr-eok" data-s="${esc(s)}">${stt === 'sent' ? 'อนุมัติข้าม ผจก.' : 'ผู้บริหารอนุมัติ'}</button>` : ''}<button class="btn btn-ghost btn-sm" data-act="cr-print-set" data-s="${esc(s)}">พิมพ์ชุดเบิก</button>`;
  const note = stt === 'sent' && cur.wait ? `<p class="text-xs mb-2" style="color:var(--warn)">ยังมีคันรอยืนยันรายคัน ${cur.wait} คัน</p>` : stt === 'sent' && !c.csiOk ? `<p class="text-xs mb-2" style="color:var(--warn)">ยังไม่ได้กรอก CSI สาขา ${esc(c.br)} · กรอกที่กล่องด้านบน</p>` : '';
  const det = `<div class="card p-3 mb-3"><div class="flex flex-wrap items-center gap-2 mb-2"><h3 class="font-semibold flex-1">${salesName(s)} · ใบสรุปรอบ ${fmtM(R)} · ${crM(c.L('NET').value)}</h3>${crChip(stt)}${acts}</div>${crHistLine(rn)}${note}
      ${stt === 'back' ? `<p class="text-xs mb-2" style="color:var(--warn)">ส่งกลับ: ${esc(rn.back_why || '')}</p>` : ''}${crXNote(rn, xe || stt === 'exec_edit' ? c.L('NET').value : null) ? `<div class="p-2 rounded-lg mb-2 text-xs" style="background:var(--warn-soft);color:var(--warn)">${crXNote(rn, stt === 'exec_edit' ? c.L('NET').value : null)}</div>` : ''}${crCarTable(c, D, xe, canM || (canE && stt === 'sent') || xe)}<p class="text-xs text-muted mt-1">${xe ? 'โหมดผู้บริหารแก้หลังอนุมัติ · แก้ได้ทั้งช่อง / เหมา / Ontop / รายการรายเดือน (CSI แก้ที่ช่องสาขาด้านบน) · เงื่อนไขเซลล์กับเงื่อนไขส่งบัญชีแก้แยกกัน · ทุกการแก้มีบันทึก' : 'ช่อง / เหมา / Ontop เซลล์เป็นคนกรอก · ผจก. แก้แคมเปญรายคัน และรายการรายเดือนได้เอง (บันทึกว่า ผจก. แก้) · หรือส่งกลับทั้งชุดพร้อมเหตุผล'}</p></div>
    ${crMonthly(c, canM || (canE && stt === 'sent') || xe, canM || xe)}${crTotalBox(c, R)}`;
  return head + `<div class="flex flex-wrap gap-3 items-start"><div class="min-w-0" style="flex:1 1 15rem;max-width:22rem">${side}</div><div class="min-w-0" style="flex:999 1 30rem">${det}</div></div>`;
}
// the round at a glance, 18/12: by branch, one row per seller (summed over a period) or one row per month (all or one seller);
// months before the claim rounds have no real sheet: worked out from the cars, in grey
const CR_OV_KEY = 'ath-crov';
function crOvState(D) {
  const st = claimState(D);
  if (!st.ov) { let o = {}; try { o = JSON.parse(localStorage.getItem(CR_OV_KEY) || '{}') || {}; } catch (e) { o = {}; }
    const mb = mgrBranches(); st.ov = { mode: o.mode === 'month' ? 'month' : 'seller', rng: o.rng || 'round', from: o.from || '', to: o.to || '', br: o.br ?? (S.role.role !== 'exec' && mb.length === 1 ? mb[0] : ''), s: o.s || '' }; }
  return st.ov;
}
function crOvSave(ov) { try { localStorage.setItem(CR_OV_KEY, JSON.stringify(ov)); } catch (e) { /* private window */ } }
function crOvBr(x) { return salesBranch(x.s) || x.br || ''; }
function crOvMonths(D, st, ov) {
  const R = st.round, back = n => { const [y, m] = R.split('-').map(Number); return Array.from({ length: n }, (_, k) => new Date(Date.UTC(y, m - 1 - (n - 1 - k), 1)).toISOString().slice(0, 7)); };
  if (ov.rng === '3') return back(3); if (ov.rng === '6') return back(6);
  if (/^y\d{4}$/.test(ov.rng)) { const y = ov.rng.slice(1), cur = D.today.slice(0, 7); return Array.from({ length: 12 }, (_, k) => `${y}-${String(k + 1).padStart(2, '0')}`).filter(m => m <= cur); }
  if (ov.rng === 'custom' && ov.from && ov.to) { const out = []; let m = ov.from <= ov.to ? ov.from : ov.to; const end = ov.from <= ov.to ? ov.to : ov.from; while (m <= end && out.length < 36) { out.push(m); const [y, mo] = m.split('-').map(Number); m = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7); } return out; }
  return [R];
}
var CR_OV_MEMO = { v: null, m: new Map() };
function crOvCalc(D, R, s) {
  if (CR_OV_MEMO.v !== S.dataV || CR_OV_MEMO.D !== D) CR_OV_MEMO = { v: S.dataV, D, m: new Map() };
  const k = R + '|' + s; if (!CR_OV_MEMO.m.has(k)) { let c = null; try { c = crCalc(D, R, s); } catch (e) { console.error('overview', R, s, e); } CR_OV_MEMO.m.set(k, c); } return CR_OV_MEMO.m.get(k);
}
const CR_OV_KEYS = ['n', 'st', 'mg', 'm', 'ex', 'sb', 'mgv', 'fn', 'sal', 'oth', 'old', 'net'];
function crOvNums(c) {
  const v = k => num(c.L(k).value);
  return { n: c.xs.length, st: c.xs.filter(y => ['S1', 'S2', 'ST'].includes(y.chK)).length, mg: c.xs.filter(y => y.chK === 'MG').length, m: v('K30') + v('K31') + v('K32'), ex: v('K33'), sb: v('K34') + v('K35'), mgv: v('K44'), fn: v('K36') + v('K37'), sal: v('K38') + v('K39'), oth: v('K42') + v('K43') + v('ADJ'), net: v('NET'), old: v('OLD') };
}
function crOvAdd(t, r) { return crOvAdd0(t, r); }
const crOvAdd0 = (t, r) => { CR_OV_KEYS.forEach(k => { t[k] = (t[k] || 0) + num(r[k]); }); return t; };
function crOverview(D, st) {
  const ov = crOvState(D), ms = crOvMonths(D, st, ov), from = claimFrom();
  // every (month, seller) cell in the period, in the user's branches
  const cells = []; ms.forEach(R => crSellers(D, R).forEach(x => { if (ov.br && crOvBr(x) !== ov.br) return; const c = crOvCalc(D, R, x.s); if (c) cells.push({ R, x, old: R < from, c }); }));
  const brN = {}; ms.forEach(R => crSellers(D, R).forEach(x => { const b = crOvBr(x); (brN[b] = brN[b] || new Set()).add(x.s); }));
  const allS = new Set(Object.values(brN).flatMap(z => [...z]));
  const sellers = [...new Set(cells.map(y => y.x.s))].sort((p, q) => String(p).localeCompare(String(q), 'th'));
  const pill = (on, act, v, label) => `<button class="btn btn-sm ${on ? 'btn-red' : 'btn-ghost'}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
  const years = [...new Set(cmxMonths(D).map(m => m.slice(0, 4)))].sort();
  const monthOpts = cur => cmxMonths(D).slice().reverse().map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${fmtM(m)}</option>`).join('');
  const ctl = `<div class="flex flex-col gap-2 mb-3 text-sm">
    <div class="flex flex-wrap items-center gap-1"><span class="text-xs text-muted" style="width:4.5rem">มุมมอง</span>${pill(ov.mode === 'seller', 'cr-ov-mode', 'seller', 'รายเซลล์ (รวมช่วง)')}${pill(ov.mode === 'month', 'cr-ov-mode', 'month', 'รายเดือน')}</div>
    <div class="flex flex-wrap items-center gap-1"><span class="text-xs text-muted" style="width:4.5rem">ช่วงเวลา</span>${pill(ov.rng === 'round', 'cr-ov-rng', 'round', `รอบนี้ (${fmtM(st.round)})`)}${pill(ov.rng === '3', 'cr-ov-rng', '3', '3 เดือน')}${pill(ov.rng === '6', 'cr-ov-rng', '6', '6 เดือน')}${years.map(y => pill(ov.rng === 'y' + y, 'cr-ov-rng', 'y' + y, `ทั้งปี ${y}`)).join('')}${pill(ov.rng === 'custom', 'cr-ov-rng', 'custom', 'เลือกเอง')}${ov.rng === 'custom' ? `<span class="flex items-center gap-1">จาก <select data-crov="from" class="p-1 rounded border border-line" style="background:var(--surface)">${monthOpts(ov.from || ms[0])}</select> ถึง <select data-crov="to" class="p-1 rounded border border-line" style="background:var(--surface)">${monthOpts(ov.to || ms[ms.length - 1])}</select></span>` : ''}</div>
    <div class="flex flex-wrap items-center gap-1"><span class="text-xs text-muted" style="width:4.5rem">สาขา</span>${pill(!ov.br, 'cr-ov-br', '', `ทุกสาขา ${allS.size}`)}${BRS.filter(b => brN[b]).map(b => pill(ov.br === b, 'cr-ov-br', b, `${b} ${brN[b].size}`)).join('')}</div>
    <div class="flex flex-wrap items-center gap-1"><span class="text-xs text-muted" style="width:4.5rem">เซลล์</span>${pill(!ov.s, 'cr-ov-s', '', 'ทุกคน')}<select data-crov="s" class="p-1 rounded border border-line" style="background:var(--surface)" aria-label="เลือกเซลล์"><option value="">เลือกเซลล์…</option>${sellers.map(x => `<option value="${esc(x)}" ${x === ov.s ? 'selected' : ''}>${esc(salesName(x))}</option>`).join('')}</select></div></div>`;
  const td = (v, b) => `<td class="text-right num ${b ? 'font-semibold' : ''}" style="${v < 0 ? 'color:var(--bad)' : ''}">${crM(v)}</td>`;
  const nums = r => `<td class="text-right num">${r.n || 0}</td><td class="text-right num">${r.st || 0}</td><td class="text-right num">${r.mg || 0}</td>${['m', 'ex', 'sb', 'mgv', 'fn', 'sal', 'oth', 'old'].map(k => td(num(r[k]))).join('')}${td(num(r.net), true)}`;
  const head = first => `<thead><tr><th class="text-left">${first}</th><th class="text-right">คัน</th><th class="text-right">STEP</th><th class="text-right">เหมา</th><th class="text-right">คอม Margin</th><th class="text-right">หักส่วนเกิน</th><th class="text-right">STEP + Bonus</th><th class="text-right">เหมา (บาท)</th><th class="text-right">FN + อุปกรณ์ + ประกัน + Ontop</th><th class="text-right">เงินเดือน + Support</th><th class="text-right">CSI / ขาด-สาย / ปรับแก้</th><th class="text-right">รถเก่า</th><th class="text-right">สรุปรวมค่าคอม</th><th class="text-left">สถานะ</th></tr></thead>`;
  const calcChip = '<span class="chip" style="background:var(--surface-2);color:var(--muted)">คำนวณจากเว็บ</span>';
  const okOf = ys => { const real = ys.filter(y => !y.old), ok = real.filter(y => y.c.state === 'exec_ok').length; return (real.length ? chip(`อนุมัติ ${ok}/${real.length}`, ok === real.length ? 'good' : 'neutral') : '') + (ys.some(y => y.old) ? ' ' + calcChip : ''); };
  const where = `${ov.br || 'ทุกสาขา'} · ${ms.length === 1 ? fmtM(ms[0]) : `${fmtM(ms[0])} – ${fmtM(ms[ms.length - 1])}`}`;
  let body = '', title = '';
  if (ov.mode === 'seller') {
    const rows = sellers.filter(x => !ov.s || x === ov.s).map(x => { const ys = cells.filter(y => y.x.s === x); return { s: x, br: crOvBr(ys[0].x), ys, t: ys.reduce((t, y) => crOvAdd(t, crOvNums(y.c)), {}) }; }).sort((p, q) => q.t.net - p.t.net);
    const tot = rows.reduce((t, r) => crOvAdd(t, r.t), {});
    title = `ภาพรวม ${where} · รายเซลล์`;
    body = rows.length ? `<table class="w-full text-sm">${head('เซลล์')}<tbody>${rows.map(r => `<tr class="border-t border-line cursor-pointer" data-act="cr-ov-pick" data-s="${esc(r.s)}" title="ดูรายเดือนของ ${esc(salesName(r.s))}"><td class="py-1 pr-2" style="min-width:9rem">${salesName(r.s)} <span class="text-xs text-muted">${esc(r.br)}</span></td>${nums(r.t)}<td class="pl-2">${okOf(r.ys)}</td></tr>`).join('')}
      <tr class="border-t border-line font-semibold"><td class="py-1 nowrap">รวม${ov.br ? ' ' + ov.br : ''} ${rows.length} คน</td>${nums(tot)}<td></td></tr></tbody></table>` : '';
  } else {
    const rows = ms.map(R => { const ys = cells.filter(y => y.R === R && (!ov.s || y.x.s === ov.s)); return { R, ys, old: R < from, t: ys.reduce((t, y) => crOvAdd(t, crOvNums(y.c)), {}) }; }).filter(r => r.ys.length);
    const tot = rows.reduce((t, r) => crOvAdd(t, r.t), {});
    title = `ภาพรวม ${ov.s ? esc(salesName(ov.s)) + ' · ' : ''}${where} · รายเดือน`;
    body = rows.length ? `<table class="w-full text-sm">${head('เดือน')}<tbody>${rows.map(r => `<tr class="border-t border-line ${r.old ? '' : 'cursor-pointer'}" ${r.old ? 'style="color:var(--muted)"' : `data-act="cr-ov-month" data-v="${r.R}"`}><td class="py-1 pr-2 nowrap">${fmtM(r.R)}${ov.s ? '' : ` <span class="text-xs text-muted">${r.ys.length} คน</span>`}</td>${nums(r.t)}<td class="pl-2">${r.old ? calcChip : ov.s ? crChip(r.ys[0].c.state) : okOf(r.ys)}</td></tr>`).join('')}
      <tr class="border-t border-line font-semibold"><td class="py-1 nowrap">รวม ${rows.length} เดือน</td>${nums(tot)}<td></td></tr></tbody></table>` : '';
  }
  return `<div class="card p-3 mb-3"><h3 class="font-semibold mb-2">ภาพรวมค่าคอม</h3>${ctl}<div class="font-semibold text-sm mb-1">${title}</div><p class="text-xs text-muted mb-2">ดูในเว็บเท่านั้น · ${ov.mode === 'seller' ? 'กดแถวเพื่อดูรายเดือนของเซลล์คนนั้น' : 'กดแถวเดือนเพื่อเปิดรอบนั้น'}${cells.some(y => y.old) ? ` · ตัวเทา / "คำนวณจากเว็บ" = เดือนก่อน ${fmtM(from)} ยังไม่มีใบสรุปจริง ตัวเลขคิดจากข้อมูลรถในเว็บ` : ''}</p><div class="overflow-x-auto">${body || '<p class="text-sm text-muted">ไม่มีข้อมูลในช่วงนี้</p>'}</div></div>`;
}
// 12/12: choose what goes in the printed set: the cover sheet and/or the sale-approval sheet of chosen cars
function crPrintModal(m, D) {
  const xs = crCars(D, claimState(D).round, m.s), cars = new Set(m.cars), n = (m.cover ? 1 : 0) + cars.size;
  const box = (on, act, id, label, sub) => `<label class="flex items-center gap-2 text-sm py-1.5 border-t border-line"><input type="checkbox" data-act="${act}" ${id ? `data-id="${esc(id)}"` : ''} ${on ? 'checked' : ''}> ${label} ${sub ? `<span class="text-xs text-muted">${sub}</span>` : ''}</label>`;
  return `<h2 class="font-head text-xl font-semibold mb-1">พิมพ์ชุดเบิก</h2><p class="text-sm text-muted mb-3">${salesName(m.s)} · รอบ ${fmtM(claimState(D).round)} · ติ๊กเฉพาะที่ต้องการพิมพ์</p>
    ${box(m.cover, 'cr-pr-cover', '', '<b>ใบปะหน้า</b> (สรุปค่าคอมประจำเดือน)', '')}
    <div class="flex items-center gap-2 mt-3 mb-1"><span class="text-sm font-semibold flex-1">ใบอนุมัติขาย (${cars.size}/${xs.length} คัน)</span>${xs.length ? `<button class="btn btn-ghost btn-sm" data-act="cr-pr-all" data-v="${cars.size === xs.length ? '' : '1'}">${cars.size === xs.length ? 'ไม่เลือกทั้งหมด' : 'เลือกทั้งหมด'}</button>` : ''}</div>
    <div class="max-h-72 overflow-auto">${xs.map(a => box(cars.has(a.id), 'cr-pr-car', a.id, esc(a.cust || ''), esc(crCarShort(a)))).join('') || '<p class="text-sm text-muted">ไม่มีรถในรอบนี้</p>'}</div>
    <div class="mt-4 flex gap-2 justify-end items-center"><span class="text-xs text-muted flex-1">${n ? `PDF ${n} ใบ` : 'ยังไม่ได้เลือก'}</span><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="cr-print-go" ${n ? '' : 'disabled'}>พิมพ์</button></div>`;
}
function crXEditModal(m, D) {
  const c = crCalc(D, claimState(D).round, m.s);
  return `<h2 class="font-head text-xl font-semibold mb-1">แก้ไขใบสรุปหลังอนุมัติ</h2><p class="text-sm text-muted mb-3">${salesName(m.s)} · รอบ ${fmtM(claimState(D).round)} · ยอดที่อนุมัติไว้ ${crM(c.L('NET').value)}</p>
    <textarea id="cr-xwhy" class="w-full p-2 rounded border border-line" rows="3" placeholder="เหตุผลที่แก้ (เช่น CSI ผิด · คันอารียาต้องเป็นช่อง 2)" style="background:var(--surface)">${esc(m.note || '')}</textarea>
    <p class="text-xs text-muted mt-2">ระหว่างแก้ เซลล์และ ผจก. แก้ใบนี้ไม่ได้ · แก้เสร็จกด "บันทึกและอนุมัติใหม่" · กด "ยกเลิกการแก้" จะคืนค่าเดิมทั้งใบและเงื่อนไขของทุกคัน</p>
    <div class="mt-4 flex gap-2 justify-end"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="cr-xedit-start">เริ่มแก้ไข</button></div>`;
}
function crBackModal(m, D) {
  return `<h2 class="font-head text-xl font-semibold mb-1">ส่งใบสรุปกลับให้เซลล์แก้</h2><p class="text-sm text-muted mb-3">${salesName(m.s)} · รอบ ${fmtM(claimState(D).round)}</p>
    <textarea id="cr-why" class="w-full p-2 rounded border border-line" rows="3" placeholder="เหตุผล (เช่น คันลูกค้า ปรีชา ต้องเป็นช่อง 2 · สายผิด)" style="background:var(--surface)">${esc(m.note || '')}</textarea>
    <div class="text-sm font-semibold mt-3 mb-1">คันที่มีปัญหา (ติ๊กได้หลายคัน · ทั้งชุดกลับไปที่เซลล์)</div>
    <div class="max-h-64 overflow-auto">${crCars(D, claimState(D).round, m.s).map(a => `<label class="flex items-center gap-2 text-sm py-1 border-t border-line"><input type="checkbox" data-act="cr-back-flag" data-id="${esc(a.id)}" ${(m.bad || []).includes(a.id) ? 'checked' : ''}> ${esc(a.cust || '')} <span class="text-xs text-muted">${esc(crCarShort(a))}</span></label>`).join('')}</div>
    <div class="mt-4 flex gap-2 justify-end"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="cr-back">ส่งกลับทั้งชุด</button></div>`;
}
// Sales support suggestion: the seller's cars confirmed in the 3 rounds of the previous quarter (new cars; old cars as typed in those rounds)
function crSupport(D, R, seller, sent) {
  const [y, m] = R.split('-').map(Number), q0 = Math.floor((m - 1) / 3) * 3 - 3, ms = [0, 1, 2].map(i => { const d = new Date(y, q0 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  // a sheet already sent / approved keeps the count it was sent with (cars approved in the web rounds only)
  if (sent) { const mo = ms.map(mm => ({ newCars: D.at.filter(a => !a.cancelled && (a.sales || '') === seller && claimOf(a) && claimOf(a).status === 'ok' && claimOf(a).round === mm).length, oldCars: num(crunDoc(mm, seller).old_n) }));
    const s0 = CommCalc.salesSupport(mo); s0.src = `ไตรมาสก่อน (${ms.map(fmtM).join(', ')}): ` + s0.src; return s0; }
  // 15/12: the history comes from the person report (รายบุคคล): "เบิกค่าคอม" per month (paid-in-full month / month set / invoice month,
  // invoice-only cars included); old cars as typed in that round, else the trade-ins of that month
  const keep = a => (a.sales || '') === seller, byY = {}, st = y0 => byY[y0] || (byY[y0] = pmStats(D, keep, y0));
  const months = ms.map(mm => { const r = st(Number(mm.slice(0, 4)))[mm] || { cm: [], tr: [] }, od = crunDoc(mm, seller).old_n;
    return { m: mm, newCars: r.cm.length, oldCars: od !== undefined && od !== null && od !== '' ? num(od) : r.tr.length, oldTyped: od !== undefined && od !== null && od !== '' }; });
  const s = CommCalc.salesSupport(months); s.src = `ไตรมาสก่อน (${months.map(x => `${fmtM(x.m)}: ${x.newCars} คัน${x.oldCars ? ` + รถเก่า ${x.oldCars}${x.oldTyped ? '' : ' (เทิร์น)'}` : ''}`).join(', ')}): ` + s.src; return s;
}
function crCarShort(a) {
  const mt = String(a.model || '').split(/\s+/).filter(Boolean), up = new Set(mt.map(t => t.toUpperCase()));
  const toks = [...mt, ...String(a.grade || '').split(/\s+/).filter(t => t && !up.has(t.toUpperCase()))].map(t => /^HATCHBACK$/i.test(t) ? 'HB' : t);
  const nm = toks.map(t => /^[A-Z]{4,}$/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t).join(' ');   // CITY → City, HR-V / e:HEV / RS stay
  const v = atVin(a); return `${nm}${v ? ' #' + String(v).slice(-6) : ''}`;
}
function crPrintSub(c) {
  const rn = c.run, st = c.state, xl = (rn.exec_edits || []).slice(-1)[0];
  return (xl && st === 'exec_ok' ? `แก้ไขหลังอนุมัติ ${fmtD(xl.at)} · ` : '') + (st === 'sent' ? `ส่งใบสรุป ${fmtD(rn.sent_at)} · รอผู้จัดการตรวจ` : st === 'mgr_ok' ? `ผจก. อนุมัติแล้ว ${rn.mgr_by || rn.checked_by || ''} ${fmtD(rn.mgr_at || rn.checked_at)} · รอผู้บริหารอนุมัติ`
    : st === 'exec_ok' ? `ผจก. อนุมัติ ${fmtD(rn.mgr_at)} · ผู้บริหารอนุมัติแล้ว ${rn.exec_by || ''} ${fmtD(rn.exec_at)}` : st === 'reopen' ? 'ร่าง · มีคันยืนยันเพิ่ม รอส่งใบสรุปใหม่' : st === 'back' ? 'ร่าง · ผจก. ส่งกลับแก้' : 'ร่าง · ยังไม่ส่งผู้จัดการ');
}
function crPrint(D, R, seller) { const spec = crPrintSpec(D, R, seller); if (spec) openDoc(spec, docName('ค่าคอม', String(seller).split(/\s+/)[0], R)); }
function crPrintSpec(D, R, seller) {
  const c = crCalc(D, R, seller); if (!c.xs.length && !c.run.no_cars) return null;
  const v = k => crM(c.L(k).value), [y, m] = R.split('-').map(Number), nMg = c.xs.filter(x => x.chK === 'MG').length;
  const step = k => k === 'MG' ? 'เหมา' : CommCalc.CH[k] || '—';
  const cars = c.xs.map((x, i) => { const rc = c.res.cars[i], fl = x.a.flow || {};
    return [String(i + 1), `${x.a.cust || ''}\n${crCarShort(x.a)}`, `${x.a.date ? fmtD(x.a.date) : '–'}\n${fl.deliveredDate ? fmtD(fl.deliveredDate) : '–'}`, crM(rc.ontop), step(x.chK).replace('STEP ', ''), crM(x.r.margin), crM(x.r.foc), crM(rc.fnAt), crM(rc.insSum), crM(rc.accSum), x.a.rec.source || '', crM(rc.o), typeof rc.p === 'number' ? (x.chK === 'S1' ? '' : crM(rc.p)) : rc.p]; });
  const m1 = c.xs.filter(x => x.chK === 'S1'), sm = k => m1.reduce((t, x) => t + num(x.r[k]), 0);
  const sum = [['ยอดขาย', `ขายจริง ${c.xs.length} · หักเหมาเหลือ STEP ${c.L('L25').value}`], ['รวม (Margin / FOC) ช่อง 1', `${crM(sm('margin'))} / ${crM(sm('foc'))}`],
    ['คงเหลือ ช่อง 1', v('K27')], ['คงเหลือ ช่อง 2', v('K28')], ['คงเหลือ รถ STOCK', v('K29')], ['คอม MG ช่อง 1 (STEP)', v('K30')], ['คอม MG ช่อง 2 (20%)', v('K31')], ['คอม MG 50% สูงสุด 3,000/คัน', v('K32')],
    ['ยอดหักส่วนเกิน', v('K33')], ['Bonus', v('K34')], ['STEP', v('K35')], ['คอม Ontop', v('K36')], ['คอม FN + อุปกรณ์ + ประกัน', v('K37')], ['เงินเดือน', v('K38')], ['เงินสนับสนุนการขาย', v('K39')],
    ['รวม คอม', v('K40')], ['รถเก่า', v('OLD')], ['CSI', `${v('K42')}${c.csiOk ? ` (CSI ${c.br} เดือน ${fmtM(c.csiM)} ${c.csi}%)` : ''}`], ['ขาดงาน / สาย (นาทีละ 5 บาท)', v('K43')], ['เหมา (ไม่นับคัน ไม่นับ Margin)', v('K44')],
    ...(num(c.L('ADJ').value) ? [['รายการปรับแก้', `${v('ADJ')} · ${c.L('ADJ').src}`]] : []), ['สรุปรวมค่าคอม', v('NET')]];
  const spec = { onePage: true, margin: 38, title: `ค่าคอมประจำเดือน ${TH_MON_FULL()[m - 1]} ${y + 543}`, sub: `${String(salesName(seller)).replace(/<[^>]*>/g, '')} · สาขา ${c.br || ''} · ${crPrintSub(c)}`, font: '"Sarabun"', fs: 12, compact: true, landscape: true, paged: true,
    meta: [`รอบ ${fmtM(R)}`, `พิมพ์ ${fmtD(todayISO())}`],   // 11/12: no formula version on the sheet
    blocks: [{ items: { cols: ['#', 'ลูกค้า / รุ่น / ตัวถัง', 'จอง / ออกรถ', 'On top', 'STEP / เหมา', 'Margin', 'FOC ที่ใช้', 'FN', 'ประกัน', 'อุปกรณ์', 'ที่มา', 'คงเหลือ', 'MG พิเศษ'], widths: [0.03, 0.22, 0.075, 0.05, 0.065, 0.075, 0.075, 0.065, 0.055, 0.06, 0.085, 0.075, 0.07], rows: cars } },
      { keep: 430, items: { cols: ['สรุป', 'บาท', 'สรุป', 'บาท'], widths: [0.27, 0.23, 0.27, 0.23], rows: (() => { const h = Math.ceil(sum.length / 2), out = []; for (let i = 0; i < h; i++) out.push([...sum[i], ...(sum[i + h] || ['', ''])]); return out; })() } },
      { items: { cols: ['สำหรับเจ้าหน้าที่ฝ่ายบัญชี', 'Commission', 'เงินเดือน', 'หัก ภงด. 5%', 'หัก ปกส.'], widths: [0.24, 0.19, 0.19, 0.19, 0.19], rows: [['', '', '', '', '']] } },
      { sign: ['ที่ปรึกษาการขาย', 'ผู้จัดการฝ่ายขาย', 'ผู้บริหาร'] }] };
  return spec;
}
// STEP channel changed in the round summary goes back into the booking's sale terms (1/12): at_step, the AT campaign margin for that
// step (the month's standard table) and the total margin follow, the old values kept in the terms' history
async function crSetStep(a, D, step) {
  const r = S.bookings.get(a.id); if (!r || !r.deal || !r.deal.at) return false;
  const d = r.deal; if (d.at_step === step) return true;
  const st = marginStdFor(termsCtxAt(a, D), d.campaign_id), oldAt = num(d.margin_at), newAt = step === '1' ? num(st.step1) : num(st.step2);
  const nd = { ...d, hist: [...(d.hist || []), dealOld(d)].slice(-20), at_step: step, margin_at: newAt, margin: num(d.margin) - oldAt + newAt, at: new Date().toISOString(), ...actor(), how: `แก้ช่อง STEP เป็นช่อง ${step} จากสรุปค่าคอม`, why: null };
  const ok = await write('bookings', a.id, { ...r, deal: nd, log: [...(r.log || []), { ...actor(), act: 'แก้ช่อง STEP (สรุปค่าคอม)', note: `ช่อง ${d.at_step || '–'} → ${step} · AT แคมเปญ ${money(oldAt)} → ${money(newAt)}` }].slice(-40) });
  if (ok) toast(`แก้เงื่อนไขการขายแล้ว: ช่อง ${step} · AT แคมเปญ ${money(newAt)}`); return ok;
}
// force: the manager / executive steps (approve, send back, Sales support) and the seller's send / pull back; the seller's other edits
// only while the sheet is open (draft, sent back, reopened by a new car)
// 11/12: move confirmed cars of a seller to another round, car by car (both sheets must be open for edits)
const crMoveRounds = () => { const now = todayISO().slice(0, 7); return [-3, -2, -1, 0].map(k => mAdd(now, k)); };
function crMoveCan(D, R, s) { const st = crState(D, R, s, crunDoc(R, s)); return (crEditable(st) || crXEd(st)) && (isSales() ? isMine(s) : (claimApprover() || S.role.role === 'exec')); }
function crMoveModal(m, D) {
  const xs = crCars(D, m.R, m.s), opts = [...new Set([...crMoveRounds(), m.R])].sort();
  const rows = xs.map(a => { const pd = payFullDate(a), v = m.v[a.id] || m.R;
    return `<tr class="border-t border-line"><td class="py-1 pr-2">${esc(a.cust || '')}<div class="text-xs text-muted">${esc(crCarShort(a))}</div></td><td class="pr-2 text-sm nowrap">${pd ? fmtD(pd) : '–'}${pd && pd.slice(0, 7) !== m.R ? ` <span class="text-xs" style="color:var(--warn)">(เดือน ${fmtM(pd.slice(0, 7))})</span>` : ''}</td>
      <td><select data-modal="v.${esc(a.id)}" aria-label="รอบของ ${esc(a.cust || '')}">${opts.map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>รอบ ${fmtM(o)}${o === m.R ? ' (เดิม)' : ''}</option>`).join('')}</select></td></tr>`; }).join('');
  const n = xs.filter(a => (m.v[a.id] || m.R) !== m.R).length;
  return `<h2 class="font-head text-xl font-semibold mb-1">ย้ายรอบค่าคอม</h2><p class="text-sm text-muted mb-3">${salesName(m.s)} · รอบ ${fmtM(m.R)} · เลือกรอบให้แต่ละคัน (ช่อง / เหมา / Fn % / Ontop ของคันนั้นย้ายตามไป) · ใบสรุปของรอบปลายทางต้องยังไม่ได้ส่ง</p>
    <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr><th class="text-left">ลูกค้า / รถ</th><th class="text-left">ชำระครบ</th><th class="text-left">รอบ</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="flex justify-end gap-2 mt-4"><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-dark" data-act="cr-move-save" ${n ? '' : 'disabled'}>ย้าย ${n} คัน</button></div>`;
}
var fmtAdj = v => { const n = Number(v) || 0; return (n > 0 ? '+' : '') + n.toLocaleString('en-US'); };
async function crSave(R, seller, fn, act, force) {
  const id = crunId(R, seller), cur = { ...(S.ref.get(id) || {}) };
  if (!force) { const st = crState(derive(), R, seller, cur); if (!crEditable(st)) { toast(st === 'sent' ? 'ส่งใบสรุปแล้ว · กด "ดึงกลับมาแก้" ก่อน' : 'ใบสรุปอนุมัติแล้ว แก้ไม่ได้', 'bad'); render(); return false; } }
  const nx = fn(cur); nx.round = R; nx.seller = seller; nx.at = new Date().toISOString(); nx.by = S.me.name || '';
  nx.hist = [...(cur.hist || []), { act, at: nx.at, by: nx.by }].slice(-40);
  return write('ref', id, nx);
}
// 12/12: the claim of every car of a sheet moves with the sheet (send / pull back / approve / send back)
async function crClaims(xs, from, fn, act, note) {
  let n = 0;
  for (const a of xs) { const c0 = claimOf(a); if (c0 && !from.includes(c0.status)) continue; if (!c0 && !from.includes('')) continue;
    if (await claimSet(a.id, c => fn({ ...(c || {}) }, a), r => from.includes(r.claim ? r.claim.status : ''), act, note)) n++; }
  return n;
}
// a checker editing someone else's sheet: the manager on a sent set, or the executive fixing an approved one (writes go through even though the sheet is not a draft)
function crChecker(D, R, s) { const st = crState(D, R, s); return crXEd(st) || (!isSales() && (claimApprover() || S.role.role === 'exec') && st === 'sent'); }
Object.assign(ACTIONS, {
  async 'cr-empty-start'() {
    const D = derive(), R = claimState(D).round, s = crMySeller(D); if (!isSales() || !s) return;
    if (crCars(D, R, s).length || crPend(D, R, s)) { toast('รอบนี้มีรถแล้ว ใช้ใบสรุปปกติ', 'bad'); return; }
    await crSave(R, s, r => ({ ...r, state: r.state || 'draft', no_cars: true, br: crSellerBr(D, R, s) }), 'ทำใบสรุปเดือนที่ไม่มียอดปล่อย'); render();
  },
  async 'cr-old-guide'() {
    const D = derive(), R = claimState(D).round, s = crWho(D); if (!s) return;
    const og = crOldGuide(crCalc(D, R, s)); if (!og.n) return;
    const ck = crChecker(D, R, s); if (!isSales() && !ck) return;
    await crSave(R, s, r => ({ ...r, old: og.amt, old_n: og.n }), `ใช้ตัวเลขรถเก่าแนะนำ ${og.n} คัน · ${og.amt}`, ck); render();
  },
  'cr-move-open'(el) {
    const D = derive(), R = claimState(D).round, s = el.dataset.s || crWho(D); if (!s || !crMoveCan(D, R, s)) { toast('ย้ายรอบได้เมื่อใบสรุปยังไม่ได้ส่ง (ดึงกลับมาแก้ก่อน)', 'bad'); return; }
    // a car whose payment finished in another month is suggested for that month's round
    const v = {}; crCars(D, R, s).forEach(a => { const pd = payFullDate(a), pm = pd && pd.slice(0, 7); if (pm && pm !== R && crMoveRounds().includes(pm)) v[a.id] = pm; });
    S.modal = { kind: 'crmove', R, s, v }; render();
  },
  async 'cr-move-save'(el) {
    const m = S.modal; if (!m || m.kind !== 'crmove') return; const D = derive();
    if (!crMoveCan(D, m.R, m.s)) { toast('ใบสรุปรอบนี้ส่งแล้ว ย้ายไม่ได้', 'bad'); return; }
    const mv = crCars(D, m.R, m.s).filter(a => (m.v[a.id] || m.R) !== m.R).map(a => ({ a, to: m.v[a.id] }));
    const dests = [...new Set(mv.map(x => x.to))], bad = dests.filter(t => !crEditable(crState(D, t, m.s, crunDoc(t, m.s))));
    if (bad.length) { toast(`ใบสรุปรอบ ${bad.map(fmtM).join(', ')} ส่งแล้ว · ดึงกลับมาแก้ก่อน`, 'bad'); return; }
    el.disabled = true; const src = crunDoc(m.R, m.s).cars || {}; let done = 0;
    for (const x of mv) {
      // 12/12: a car not sent yet carries its round as a draft claim (the pool then puts it in that round)
      const ok = await claimSet(x.a.id, c => ({ ...c, status: c.status === 'ok' ? 'ok' : 'draft', round: x.to }), r => !r.claim || (['ok', 'draft', 'back'].includes(r.claim.status) && (r.claim.status !== 'ok' || r.claim.round === m.R)), 'ย้ายรอบค่าคอม', `${fmtM(m.R)} → ${fmtM(x.to)}`);
      if (!ok) continue; done++;
      if (src[x.a.id]) await crSave(x.to, m.s, r => ({ ...r, state: r.state || 'draft', cars: { ...(r.cars || {}), [x.a.id]: src[x.a.id] } }), `รับรถย้ายจากรอบ ${fmtM(m.R)}: ${x.a.cust || ''}`, true);
      else await crSave(x.to, m.s, r => ({ ...r, state: r.state || 'draft' }), `รับรถย้ายจากรอบ ${fmtM(m.R)}: ${x.a.cust || ''}`, true);
    }
    if (done) await crSave(m.R, m.s, r => { const cars = { ...(r.cars || {}) }; mv.forEach(x => delete cars[x.a.id]); return { ...r, cars }; }, `ย้ายรถ ${done} คันไปรอบ ${dests.map(fmtM).join(', ')}`, true);
    S.modal = null; toast(done === mv.length ? `ย้ายรอบแล้ว ${done} คัน` : `ย้ายได้ ${done} จาก ${mv.length} คัน`, done === mv.length ? 'good' : 'bad'); render();
  },
  'cr-pick'(el) { claimState(derive()).crS = el.dataset.s || ''; render(); },
  'cr-ov-mode'(el) { const ov = crOvState(derive()); ov.mode = el.dataset.v; crOvSave(ov); render(); },
  'cr-ov-rng'(el) { const D = derive(), st = claimState(D), ov = crOvState(D); ov.rng = el.dataset.v; if (ov.rng === 'custom' && !ov.from) { const ms = crOvMonths(D, st, { rng: '3' }); ov.from = ms[0]; ov.to = ms[2]; } crOvSave(ov); render(); },
  'cr-ov-br'(el) { const ov = crOvState(derive()); ov.br = el.dataset.v || ''; if (ov.s && ov.br && salesBranch(ov.s) && salesBranch(ov.s) !== ov.br) ov.s = ''; crOvSave(ov); render(); },
  'cr-ov-s'(el) { const ov = crOvState(derive()); ov.s = el.dataset.v || ''; crOvSave(ov); render(); },
  'cr-ov-pick'(el) { const D = derive(), st = claimState(D), ov = crOvState(D); ov.s = el.dataset.s || ''; ov.mode = 'month'; st.crS = ov.s; crOvSave(ov); render(); },
  'cr-ov-month'(el) { const D = derive(), st = claimState(D), ov = crOvState(D); if (el.dataset.v >= claimFrom()) st.round = el.dataset.v; if (ov.s) st.crS = ov.s; render(); },
  // 12/12: the whole claim set in one PDF: the round's cover sheet, then the sale-approval sheet of every car
  'cr-print-set'(el) {
    const D = derive(), st = claimState(D), s = isSales() ? crMySeller(D) : (el.dataset.s || st.crS); if (!s) return;
    S.modal = { kind: 'crprint', s, cover: true, cars: crCars(D, st.round, s).map(a => a.id) }; render();
  },
  'cr-pr-cover'() { const m = S.modal; if (m && m.kind === 'crprint') { m.cover = !m.cover; render(); } },
  'cr-pr-car'(el) { const m = S.modal; if (!m || m.kind !== 'crprint') return; const c = new Set(m.cars); c.has(el.dataset.id) ? c.delete(el.dataset.id) : c.add(el.dataset.id); m.cars = [...c]; render(); },
  'cr-pr-all'(el) { const m = S.modal; if (!m || m.kind !== 'crprint') return; m.cars = el.dataset.v ? crCars(derive(), claimState(derive()).round, m.s).map(a => a.id) : []; render(); },
  'cr-print-go'() {
    const m = S.modal; if (!m || m.kind !== 'crprint') return;
    const D = derive(), R = claimState(D).round, s = m.s, want = new Set(m.cars);
    const cover = m.cover ? crPrintSpec(D, R, s) : null;
    const apps = crCars(D, R, s).filter(a => want.has(a.id)).map(a => { const d = saleAppData(a, D); return { title: d.ca ? 'ใบอนุมัติค่าคอม' : 'ใบอนุมัติการขาย', onePage: true, margin: 38, blocks: [], paint: saleAppPaint(d) }; });
    const parts = [...(cover ? [cover] : []), ...apps]; if (!parts.length) return;
    const first = String(s).split(/\s+/)[0];
    if (parts.length === 1 && cover) { openDoc(cover, docName('ค่าคอม', first, R)); return; }
    const what = [cover ? 'ใบปะหน้า' : '', apps.length ? `ใบอนุมัติขาย ${apps.length} คัน` : ''].filter(Boolean).join(' + ');
    openDoc({ title: `ชุดเบิกค่าคอม รอบ ${fmtM(R)} · ${what}`, blocks: [], multi: parts }, docName(cover ? 'ชุดเบิกค่าคอม' : 'ใบอนุมัติขาย', first, R));
  },
  'cr-print'(el) { const D = derive(), st = claimState(D), s = isSales() ? crMySeller(D) : (el.dataset.s || st.crS); if (s) crPrint(D, st.round, s); },
  async 'cr-send'(el) {
    const D = derive(), R = claimState(D).round, s = crMySeller(D); if (!isSales() || !s) return;
    const c = crCalc(D, R, s); if (!crEditable(c.state) || (!c.xs.length && !c.run.no_cars)) return;
    if (c.warn) { toast('เลือกช่อง / ใส่ Fn % ให้ครบทุกคันก่อน', 'bad'); return; }
    el.disabled = true; const now = new Date().toISOString(), batch = claimBatchId(D, c.br);
    // the cars go with the sheet (one send for the whole set, 12/12)
    await crClaims(c.xs.map(x => x.a), ['', 'draft', 'back'], (cl, a) => ({ ...cl, status: 'sent', round: R, batch, sent_at: now, sent_by: S.me.name || s, snap: claimSnap(a, D), back_why: null, back_flag: null }), 'ส่งเบิกค่าคอม (ทั้งชุด)', `รอบ ${fmtM(R)}`);
    const ok = await crSave(R, s, r => ({ ...r, state: 'sent', checked: false, sent_at: now, sent_by: S.me.name || s, car_ids: c.xs.map(x => x.a.id), k45: c.L('NET').value, ver: CommCalc.VERSION, back_why: null, mgr_at: null, mgr_by: null, exec_at: null, exec_by: null }),
      c.state === 'draft' ? 'ส่งใบสรุปให้ ผจก.' : 'ส่งใบสรุปใหม่ให้ ผจก.', true);
    toast(ok ? `ส่งใบสรุปแล้ว ${crM(c.L('NET').value)} · รอ ผจก. ตรวจ` : 'ส่งไม่สำเร็จ', ok ? 'good' : 'bad'); render();
  },
  async 'cr-pull'() {
    const D = derive(), R = claimState(D).round, s = crMySeller(D); if (!isSales() || crState(D, R, s) !== 'sent') return;
    await crClaims(crCars(D, R, s), ['sent'], cl => ({ ...cl, status: 'draft' }), 'ดึงชุดเบิกกลับมาแก้', `รอบ ${fmtM(R)}`);
    await crSave(R, s, r => ({ ...r, state: 'draft' }), 'ดึงกลับมาแก้', true); render();
  },
  async 'cr-mok'(el) {
    if (!claimApprover()) return;
    const D = derive(), R = claimState(D).round, s = el.dataset.s || '', c = crCalc(D, R, s); if (c.state !== 'sent') return;
    if (!c.csiOk) { toast('กรอก CSI สาขาก่อน', 'bad'); return; }
    el.disabled = true; const now = new Date().toISOString();
    await crClaims(c.xs.map(x => x.a), ['sent'], (cl, a) => ({ ...cl, status: 'ok', snap: claimSnap(a, D), ok_at: now, ok_by: S.me.name || '', ok_role: actor().role || '' }), 'ผจก. อนุมัติชุดเบิกค่าคอม', `รอบ ${fmtM(R)}`);
    const ok = await crSave(R, s, r => ({ ...r, state: 'mgr_ok', checked: true, checked_at: now, checked_by: S.me.name || '', mgr_at: now, mgr_by: S.me.name || '', car_ids: c.xs.map(x => x.a.id), k45: c.L('NET').value, ver: CommCalc.VERSION }), 'ผจก. อนุมัติใบสรุป', true);
    toast(ok ? 'อนุมัติใบสรุปแล้ว · เซลล์พิมพ์ใบปะส่งผู้บริหาร' : 'ไม่สำเร็จ', ok ? 'good' : 'bad'); render();
  },
  async 'cr-eok'(el) {
    if (S.role.role !== 'exec') return;
    const D = derive(), R = claimState(D).round, s = el.dataset.s || '', c = crCalc(D, R, s); if (!['mgr_ok', 'sent'].includes(c.state)) return;
    const skip = c.state === 'sent';   // 12/12: the executive may approve a set the manager has not checked yet
    if (skip && !c.csiOk) { toast('กรอก CSI สาขาก่อน', 'bad'); return; }
    el.disabled = true; const now = new Date().toISOString();
    await crClaims(c.xs.map(x => x.a), ['sent', 'ok'], (cl, a) => cl.status === 'ok' ? cl : ({ ...cl, status: 'ok', snap: claimSnap(a, D), ok_at: now, ok_by: S.me.name || '', ok_role: actor().role || '' }), skip ? 'ผู้บริหารอนุมัติชุดเบิก (ไม่ผ่าน ผจก.)' : 'ผู้บริหารอนุมัติชุดเบิก', `รอบ ${fmtM(R)}`);
    const ok = await crSave(R, s, r => ({ ...r, state: 'exec_ok', exec_at: now, exec_by: S.me.name || '', exec_skip: skip || null, car_ids: c.xs.map(x => x.a.id), k45: c.L('NET').value, ver: CommCalc.VERSION }), skip ? 'ผู้บริหารอนุมัติใบสรุป (ไม่ผ่าน ผจก.)' : 'ผู้บริหารอนุมัติใบสรุป', true);
    toast(ok ? 'ผู้บริหารอนุมัติแล้ว · ใบสรุปล็อก' : 'ไม่สำเร็จ', ok ? 'good' : 'bad'); render();
  },
  'cr-csi-cancel'() { S.modal = null; render(); },
  async 'cr-csi-ok'(el) {
    const m = S.modal; if (!m || m.kind !== 'crcsi' || S.role.role !== 'exec') return; el.disabled = true;
    if (!(await crCsiWrite(m.br, m.R, m.v))) { el.disabled = false; return; }
    const D = derive(), now = new Date().toISOString(), why = `CSI สาขา ${m.br} แก้ ${m.from === '' ? '(ว่าง)' : m.from + '%'} → ${m.v === '' ? '(ว่าง)' : m.v + '%'}`;
    for (const x of m.list) { const net = crCalc(D, m.R, x.s).L('NET').value; if (net === x.net) continue;
      await crSave(m.R, x.s, r => ({ ...r, k45: r.state === 'exec_ok' ? net : r.k45, exec_edits: [...(r.exec_edits || []), { why, at: now, by: S.me.name || '', from: x.net, to: net, csi: true }] }), `${why} · ยอด ${crM(x.net)} → ${crM(net)}`, true); }
    S.modal = null; toast(`บันทึก CSI ${m.br} แล้ว · คิดใบที่อนุมัติแล้วใหม่ ${m.list.length} ใบ`); render();
  },
  'cr-xedit-open'(el) { if (S.role.role !== 'exec') return; S.modal = { kind: 'crxedit', s: el.dataset.s || '' }; render(); },
  async 'cr-xedit-start'(el) {
    const m = S.modal; if (!m || m.kind !== 'crxedit' || S.role.role !== 'exec') return;
    const why = ((document.getElementById('cr-xwhy') || {}).value || '').trim(); if (!why) { toast('ใส่เหตุผลที่แก้ก่อน', 'bad'); return; }
    const D = derive(), R = claimState(D).round, c = crCalc(D, R, m.s); if (c.state !== 'exec_ok') return;
    el.disabled = true;
    const { hist, xedit, exec_edits, ...sheet } = c.run;   // what "ยกเลิกการแก้" puts back
    const deals = Object.fromEntries(c.xs.map(x => { const { com_hist, hist: h, ...d } = x.a.rec.deal || {}; return [x.a.id, d]; }));
    const ok = await crSave(R, m.s, r => ({ ...r, state: 'exec_edit', xedit: { why, at: new Date().toISOString(), by: S.me.name || '', net0: c.L('NET').value, sheet: JSON.parse(JSON.stringify(sheet)), deals: JSON.parse(JSON.stringify(deals)) } }), 'ผู้บริหารเปิดแก้ไขหลังอนุมัติ: ' + why, true);
    if (ok) { S.modal = null; toast('เปิดแก้ไขแล้ว · แก้เสร็จกด "บันทึกและอนุมัติใหม่"'); } render();
  },
  async 'cr-xedit-save'(el) {
    const D = derive(), R = claimState(D).round, s = el.dataset.s || '', c = crCalc(D, R, s); if (!crXEd(c.state) || !c.run.xedit) return;
    if (!c.csiOk) { toast('กรอก CSI สาขาก่อน', 'bad'); return; }
    el.disabled = true; const x = c.run.xedit, now = new Date().toISOString(), net = c.L('NET').value;
    const ok = await crSave(R, s, r => ({ ...r, state: 'exec_ok', xedit: null, car_ids: c.xs.map(y => y.a.id), k45: net, ver: CommCalc.VERSION,
      exec_edits: [...(r.exec_edits || []), { why: x.why, at: now, by: S.me.name || '', from: x.net0, to: net, since: x.at }] }), `ผู้บริหารแก้หลังอนุมัติ · อนุมัติใหม่ ${crM(x.net0)} → ${crM(net)}`, true);
    if (ok) toast(`อนุมัติใหม่แล้ว · ${crM(x.net0)} → ${crM(net)}`); render();
  },
  async 'cr-xedit-cancel'(el) {
    const D = derive(), R = claimState(D).round, s = el.dataset.s || '', run = crunDoc(R, s), x = run.xedit; if (!crXEd(crState(D, R, s)) || !x) return;
    el.disabled = true;
    // the cars' terms (seller set + accounting) go back to what they were when the edit began
    for (const [id, d0] of Object.entries(x.deals || {})) { const a = atById(id); if (!a) continue; const d = a.rec.deal || {}, { com_hist, hist, ...now } = d;
      if (JSON.stringify(now) !== JSON.stringify(d0)) await saveFlow(a, { deal: { ...d0, com_hist: d.com_hist, hist: d.hist } }, 'ยกเลิกการแก้หลังอนุมัติ · คืนเงื่อนไขเดิม'); }
    const ok = await crSave(R, s, r => ({ ...x.sheet, state: 'exec_ok', xedit: null, exec_edits: r.exec_edits || [], hist: r.hist }), 'ยกเลิกการแก้หลังอนุมัติ · คืนค่าเดิม', true);
    if (ok) toast('ยกเลิกแล้ว · กลับเป็นค่าที่อนุมัติไว้'); render();
  },
  'cr-back-open'(el) { S.modal = { kind: 'crback', s: el.dataset.s || '', bad: [] }; render(); },
  'cr-back-flag'(el) { const m = S.modal; if (!m || m.kind !== 'crback') return; const t = document.getElementById('cr-why'); if (t) m.note = t.value; const b = new Set(m.bad || []); b.has(el.dataset.id) ? b.delete(el.dataset.id) : b.add(el.dataset.id); m.bad = [...b]; render(); },
  async 'cr-back'() {
    const m = S.modal, t = document.getElementById('cr-why'), why = (t && t.value || '').trim(); if (!m) return;
    if (!why) { toast('ใส่เหตุผลที่ส่งกลับ', 'bad'); return; }
    const D = derive(), R = claimState(D).round, st = crState(D, R, m.s);
    if (!((st === 'sent' && (claimApprover() || S.role.role === 'exec')) || (st === 'mgr_ok' && S.role.role === 'exec'))) return;
    // the whole set goes back (แบบ ก, 12/12); the cars the checker ticked carry the reason
    const bad = new Set(m.bad || []);
    await crClaims(crCars(D, R, m.s), ['sent', 'ok'], (cl, a) => ({ ...cl, status: 'back', back_why: bad.has(a.id) || !bad.size ? why : null, back_flag: bad.has(a.id) || null, back_at: new Date().toISOString(), back_by: S.me.name || '' }), 'ส่งชุดเบิกกลับให้เซลล์แก้', why);
    const ok = await crSave(R, m.s, r => ({ ...r, state: 'back', checked: false, back_why: why, back_at: new Date().toISOString(), back_by: S.me.name || '' }), st === 'mgr_ok' ? 'ผู้บริหารส่งกลับใบสรุป' : 'ผจก. ส่งกลับใบสรุป', true);
    if (ok) { S.modal = null; toast('ส่งใบสรุปกลับให้เซลล์แก้แล้ว'); } render();
  },
  async 'cr-adj-add'() { const D = derive(), s = crWho(D), ck = s && crChecker(D, claimState(D).round, s); if ((!isSales() && !ck) || !s) return; await crSave(claimState(D).round, s, r => ({ ...r, adj: [...(r.adj || []), { label: 'รายการใหม่', amount: 0 }] }), 'เพิ่มรายการปรับแก้', ck); render(); },
  // 14/12: delete asks first (a row was lost to a mis-tap on the iPad); the history keeps the deleted row's label and amount
  async 'cr-adj-del'(el) { const D = derive(), s = crWho(D), i = Number(el.dataset.i), R = claimState(D).round, ck = s && crChecker(D, R, s); if ((!isSales() && !ck) || !s) return;
    const key = `${crunId(R, s)}|${i}`; if (!el.dataset.ok || S.crAdjAsk !== key) { S.crAdjAsk = key; render(); return; }
    S.crAdjAsk = null; const x = ((S.ref.get(crunId(R, s)) || {}).adj || [])[i] || {};
    await crSave(R, s, r => ({ ...r, adj: (r.adj || []).filter((_, j) => j !== i) }), `ลบรายการปรับแก้: ${x.label || '-'} ${fmtAdj(x.amount)}`, ck); render(); },
  'cr-adj-del-no'() { S.crAdjAsk = null; render(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t || !t.dataset) return;
  if (t.dataset.csi) {
    const D = derive(), br = t.dataset.csi, R = claimState(D).round; if (!crCsiEdit(D, R, br)) { render(); return; }
    const v = t.value === '' ? '' : Number(t.value), from = crCsiDoc(R)[br] ?? '';
    const list = crCsiApproved(D, R, br).map(x => ({ s: x.s, net: x.c.L('NET').value }));
    if (list.length) { S.modal = { kind: 'crcsi', br, R, v, from, list }; render(); return; }   // approved sheets change too: confirm first
    if (await crCsiWrite(br, R, v)) toast(`บันทึก CSI ${br} ${v === '' ? '(ว่าง)' : v + '%'}`); render(); return;
  }
  if (!(t.dataset.cr || t.dataset.crc || t.dataset.cra)) return;
  const D = derive(), R = claimState(D).round, s = crWho(D), v = t.value === '' ? '' : (t.type === 'number' ? Number(t.value) : t.value); if (!s) return;
  if (t.dataset.cr === 'support_mgr') { if (claimApprover() && crState(D, R, s) === 'sent') await crSave(R, s, r => ({ ...r, support_mgr: v }), 'ผจก. แก้ Sales support', true); render(); return; }
  // 12/12: the manager (or the executive) checking a sent set may fix its monthly figures themselves (logged as their edit)
  const xEd = crXEd(crState(D, R, s));
  const mgrEd = xEd || (!isSales() && (claimApprover() || S.role.role === 'exec') && crState(D, R, s) === 'sent' && !t.dataset.crc);
  if (!isSales() && !mgrEd) return;
  if (t.dataset.cr) await crSave(R, s, r => ({ ...r, [t.dataset.cr]: v }), (xEd ? 'ผู้บริหารแก้หลังอนุมัติ: ' : mgrEd ? 'ผจก. แก้ ' : 'แก้ ') + t.dataset.cr, mgrEd);
  else if (t.dataset.crc) {
    const id = t.dataset.id, k = t.dataset.crc, val = k === 'mg' ? t.checked : v;
    if (!crEditable(crState(D, R, s)) && !xEd) { toast('ใบสรุปส่งแล้ว / อนุมัติแล้ว แก้ไม่ได้', 'bad'); render(); return; }
    if (k === 'ch' && (val === 'S1' || val === 'S2')) { const a = D.at.find(x => x.id === id); if (a && !(await crSetStep(a, D, val === 'S1' ? '1' : '2'))) { render(); return; } }
    await crSave(R, s, r => ({ ...r, cars: { ...(r.cars || {}), [id]: { ...((r.cars || {})[id] || {}), [k]: k === 'ch' ? (val === 'ST' ? 'ST' : '') : val } } }), (xEd ? 'ผู้บริหารแก้หลังอนุมัติ: ' : '') + (k === 'mg' ? (val ? 'ติ๊กเหมา' : 'เอาเหมาออก') : 'แก้รายคัน ' + k), xEd);
  }
  else { const i = Number(t.dataset.i), o = ((S.ref.get(crunId(R, s)) || {}).adj || [])[i] || {}, was = t.dataset.cra === 'amount' ? fmtAdj(o.amount) : `"${o.label || ''}"`, now = t.dataset.cra === 'amount' ? fmtAdj(num(v)) : `"${v}"`;
    await crSave(R, s, r => ({ ...r, adj: (r.adj || []).map((x, j) => j === i ? { ...x, [t.dataset.cra]: t.dataset.cra === 'amount' ? num(v) : v } : x) }), `${mgrEd ? 'ผจก. แก้รายการปรับแก้' : 'แก้รายการปรับแก้'}: ${o.label || 'แถว ' + (i + 1)} · ${was} → ${now}`, mgrEd); }
  render();
});
// 18/12: overview selects (custom period, one seller)
document.addEventListener('change', ev => {
  const t = ev.target; if (!t || !t.dataset || !t.dataset.crov) return;
  const ov = crOvState(derive()), k = t.dataset.crov; ov[k] = t.value || '';
  if (k === 's' && ov.s) claimState(derive()).crS = ov.s;
  crOvSave(ov); render();
});
