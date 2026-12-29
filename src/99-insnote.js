// ------------------------------------------------------------------ ใบแจ้งประกันภัย: insurer, sum insured, premium (ตกลง 29/12)
// The frame is Honda's letter HAIB078/2026 (1 ธ.ค. 2569 – 31 พ.ค. 2570): HEI 26-D (1 year), Super Pack (2 years), Triple Pack (3 years),
// premiums for a person / a company, the sum-insured range of each model, the insurers of each plan, accessories over 30,000.
// Sum insured (ผู้บริหาร 29/12), on the car price before discount:
//  HEI 26-D financed: down < 15% → 90% · 15% to < 20% → 85% + 10,000 · 20% and over → 80% + 10,000
//  HEI 26-D cash: the highest allowed: 95% of the price, but not over the model's top, and not under 80%
//  Super / Triple Pack: as Honda's letter: year 1 = 80% of the price, year 2 = 90% of year 1, year 3 = 90% of year 2
//  under the model's range → the model's lowest sum
// Only function declarations / constants here: the first render runs before this part of the file.
const INSN_PLAN = { 1: 'HEI 26-D', 2: 'Super Pack (2 ปี)', 3: 'Triple Pack (3 ปี)' };
// per model group: range (HEI 26-D) and premiums [person years…] / [company years…]; HAIB078/2026
const INSN_RATE = {
  city: { r: [460000, 750000], 1: [[23000.72], [28000.83]], 2: [[19900.93, 19900.93], [24899.97, 24899.97]], 3: [[19900.93, 19900.93, 18000.61], [24899.97, 24899.97, 23000.72]] },
  civic: { r: [760000, 1150000], r2: [760000, 1200000], 1: [[27700.16], [32700.27]], 2: [[25999.93, 22660.46], [31000.04, 27660.57]], 3: [[25999.93, 22660.46, 19500.75], [31000.04, 27660.57, 24500.86]] },
  accord: { r: [1200000, 1650000], 1: [[30700.44], [35700.55]], 2: [[29000.21, 24360.69], [34000.32, 29360.80]], 3: [[29000.21, 24360.69, 21000.89], [34000.32, 29360.80, 25999.93]] },
  hrv: { r: [750000, 1150000], 1: [[23000.72], [28000.83]], 2: [[22300.94, 14700.73], [27299.98, 19700.84]], 3: [[22300.94, 14700.73, 14700.73], [27299.98, 19700.84, 19700.84]] },
  crv: { r: [1150000, 1700000], 1: [[23800.01], [28800.12]], 2: [[23000.72, 17300.83], [28000.83, 22300.94]], 3: [[23000.72, 17300.83, 16000.78], [28000.83, 22300.94, 21000.89]] },
  avancier: { r: [1500000, 1800000], 1: [[25000.55], [30000.66]], 2: [[23000.72, 19001.06], [28000.83, 24000.10]], 3: [[23000.72, 19001.06, 19001.06], [28000.83, 24000.10, 24000.10]] },
  en1: { r: [960000, 1100000], 1: [[30500.35], [35500.46]], 2: [[28500.52, 28000.83], [33500.63, 33000.94]], 3: [[28500.52, 28000.83, 25000.55], [33500.63, 33000.94, 30000.66]] },
  en2: { r: [1150000, 1350000], 1: [[30500.35], [35500.46]], 2: [[28500.52, 28000.83], [33500.63, 33000.94]], 3: [[28500.52, 28000.83, 25000.55], [33500.63, 33000.94, 30000.66]] },
  step: { r: [1450000, 1700000], 1: [[37000.60], [42000.71]], 2: [[35000.77, 30000.66], [40000.88, 35000.77]], 3: [[35000.77, 30000.66, 27000.38], [40000.88, 35000.77, 32000.49]] }
};
const INSN_GRP = { cityHb: 'city', cityTurbo: 'city', civicEL: 'civic', civic15: 'civic', accord15: 'accord', crv15: 'crv' };
// the insurers in each plan (Super / Triple: แอกซ่า only for AVANCIER; Triple: no กรุงเทพประกันภัย)
function insnInsurers(plan, grp) {
  const all = ['คุ้มภัยโตเกียวมารีนประกันภัย', 'ซมโปะประกันภัย', 'ประกันภัยไทยวิวัฒน์', 'มิตซุย สุมิโตโม อินชัวรันซ์', 'กรุงเทพประกันภัย', 'ธนชาตประกันภัย', 'แอกซ่าประกันภัย'];
  return all.filter(n => !(plan === 3 && n === 'กรุงเทพประกันภัย') && !(plan > 1 && n === 'แอกซ่าประกันภัย' && grp !== 'avancier'));
}
function insnAccTotal(a) {
  const po = (a.rec.flow && a.rec.flow.po) || {};
  return (po.items || []).reduce((t, x) => t + num(x.sale) * (num(x.qty) || 1), 0);
}
function insnCompany(a) { const d = a.rec.deal || {}; return d.reg_type === 'นิติบุคคล' || /^(บริษัท|บจก|หจก|ห้างหุ้นส่วน)/.test(String(a.cust || '').trim()); }
// the figures the web works out (each can be typed over in the form)
function insnCalc(a, o = {}) {
  const x = ddInfo(a), d = x.d, g0 = feeGrp(a, 'ins'), grp = INSN_GRP[g0] || g0, R = INSN_RATE[grp] || null;
  const plan = Number(o.plan) || (d.ins3_by ? 3 : d.ins2_by ? 2 : 1), who = o.who || (insnCompany(a) ? 'j' : 'p');
  const price = x.price, cash = x.cash, downPct = price && x.down ? x.down / price * 100 : 0;
  const range = R ? (plan > 1 && R.r2 ? R.r2 : R.r) : null;
  let s1 = 0, rule = '';
  if (price) {
    if (plan > 1) { s1 = price * 0.8; rule = `${INSN_PLAN[plan]}: ปีที่ 1 = 80% ของราคารถ`; }
    else if (cash) { s1 = price * 0.95; rule = 'ซื้อสด: สูงสุด 95% ของราคารถ'; if (range && s1 > range[1]) { s1 = Math.max(range[1], price * 0.8); rule += ` · ไม่เกินทุนสูงสุดของรุ่น ${money(range[1])}`; } }
    else if (downPct < 15) { s1 = price * 0.9; rule = `ดาวน์ ${downPct.toFixed(1)}% (< 15%): 90% ของราคารถ`; }
    else if (downPct < 20) { s1 = price * 0.85 + 10000; rule = `ดาวน์ ${downPct.toFixed(1)}% (15–<20%): 85% + 10,000`; }
    else { s1 = price * 0.8 + 10000; rule = `ดาวน์ ${downPct.toFixed(1)}% (20% ขึ้นไป): 80% + 10,000`; }
    s1 = Math.round(s1);
    if (range && s1 < range[0]) { rule += ` · ต่ำกว่าช่วงของรุ่น ปัดขึ้นเป็น ${money(range[0])}`; s1 = range[0]; }
  }
  const sums = [s1]; if (plan >= 2) sums.push(Math.round(sums[0] * 0.9)); if (plan >= 3) sums.push(Math.round(sums[1] * 0.9));
  // premiums: a person's from the fee table (หลังบ้าน › เบี้ยประกัน) when it has the model, else the letter; a company's from the letter
  const fees = refStatic('fees'), ft = who === 'p' && fees && fees.ins && fees.ins[g0] && fees.ins[g0][plan];
  const base = (ft && ft.length >= plan ? ft : R && R[plan] ? R[plan][who === 'j' ? 1 : 0] : []) || [];
  const acc = o.acc !== undefined && o.acc !== '' ? num(o.acc) : insnAccTotal(a), over = Math.max(0, acc - 30000), accAdd = over ? Math.ceil(over / 10000) * 400.18 : 0;
  const prems = sums.map((_, i) => base[i] ? Math.round((Number(base[i]) + accAdd) * 100) / 100 : 0);
  return { plan, who, grp, range, price, cash, downPct, rule, sums, prems, acc, accAdd, insurers: insnInsurers(plan, grp), known: !!R };
}
const insnN = v => { const s = String(v ?? '').replace(/,/g, '').trim(); return s === '' ? null : Number(s); };
function insnModal(m, D) {
  const a = D.at.find(x => x.id === m.id); if (!a) return '';
  const c = insnCalc(a, m), val = (k, i) => m[k + i] !== undefined && m[k + i] !== '' ? m[k + i] : (k === 'sum' ? c.sums[i] : c.prems[i]);
  const yrs = c.sums.map((_, i) => i);
  const warn = [];
  const s0 = insnN(val('sum', 0));
  if (c.range && s0 && (s0 < c.range[0] || s0 > c.range[1])) warn.push(`ทุนประกันปีที่ 1 อยู่นอกช่วงของรุ่น (${money(c.range[0])}–${money(c.range[1])})`);
  if (c.price && s0 && c.plan === 1 && (s0 < c.price * 0.8 - 1 || s0 > c.price * 0.95 + 1)) warn.push('ทุนประกันไม่อยู่ใน 80–95% ของราคารถ');
  if (!c.known) warn.push('รุ่นนี้ไม่มีในตารางของ Honda (HAIB078/2026) กรอกทุนและเบี้ยเอง');
  const co = m.co ?? (a.rec.insn && a.rec.insn.co) ?? ((a.rec.deal || {}).ins1_kind || '');
  return `<h2 class="font-head text-xl font-semibold mb-1">ใบแจ้งประกันภัย</h2><p class="text-sm text-muted mb-3">${esc(a.cust)} · ${esc(a.model)} ${esc(gradeShort(a.model, a.grade) || '')} · ราคา ${money(c.price)} ${c.cash ? '· ซื้อสด' : `· ดาวน์ ${c.downPct.toFixed(1)}%`}</p>
  <div class="grid sm:grid-cols-2 gap-3">
    <div class="field"><label for="in-plan">ประเภทเบี้ย</label><select id="in-plan" data-modal="plan">${[1, 2, 3].map(p => `<option value="${p}" ${c.plan === p ? 'selected' : ''}>${INSN_PLAN[p]}</option>`).join('')}</select></div>
    <div class="field"><label for="in-who">ผู้เอาประกัน</label><select id="in-who" data-modal="who"><option value="p" ${c.who === 'p' ? 'selected' : ''}>บุคคลธรรมดา</option><option value="j" ${c.who === 'j' ? 'selected' : ''}>นิติบุคคล</option></select></div>
    <div class="field sm:col-span-2"><label for="in-co">บริษัทประกันภัย</label><select id="in-co" data-modal="co"><option value="">เลือกบริษัทประกัน</option>${c.insurers.map(n => `<option ${co === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}${co && !c.insurers.includes(co) ? `<option selected>${esc(co)}</option>` : ''}</select></div>
    ${yrs.map(i => `<div class="field"><label for="in-s${i}">ทุนประกัน ปีที่ ${i + 1} (บาท)</label><input id="in-s${i}" inputmode="decimal" data-modal="sum${i}" value="${esc(money(insnN(val('sum', i)) || 0))}"></div>
      <div class="field"><label for="in-p${i}">เบี้ยประกัน ปีที่ ${i + 1} (บาท รวม พ.ร.บ.)</label><input id="in-p${i}" inputmode="decimal" data-modal="prem${i}" value="${esc(val('prem', i) === '' || val('prem', i) == null ? '' : Number(String(val('prem', i)).replace(/,/g, '')).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}"></div>`).join('')}
    <div class="field"><label for="in-acc">ค่าอุปกรณ์ตกแต่ง (บาท)</label><input id="in-acc" inputmode="decimal" data-modal="acc" value="${esc(m.acc ?? String(c.acc))}"></div>
    <div class="field"><label for="in-kind">ประเภท</label><select id="in-kind" data-modal="ikind">${['ระบุชื่อ', 'ไม่ระบุชื่อ', 'รถประจำตำแหน่ง'].map(k => `<option ${(m.ikind ?? (a.rec.insn && a.rec.insn.kind) ?? 'ระบุชื่อ') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
  </div>
  <div class="text-xs text-muted mt-2">${esc(c.rule)}${c.accAdd ? ` · อุปกรณ์เกิน 30,000 คิดเบี้ยเพิ่ม ${money(c.accAdd)} ต่อปี` : ''} · ตาราง Honda HAIB078/2026 (1 ธ.ค. 69 – 31 พ.ค. 70)</div>
  ${warn.map(w => `<div class="text-xs mt-1" style="color:var(--bad)">⚠ ${esc(w)}</div>`).join('')}
  <div class="flex flex-wrap justify-end gap-2 mt-4"><button class="btn btn-ghost" data-act="insn-reset">คำนวณใหม่</button><button class="btn btn-ghost" data-act="close">ยกเลิก</button><button class="btn btn-red" data-act="insn-save">บันทึกและพิมพ์</button></div>`;
}
Object.assign(ACTIONS, {
  'insn-open'(el) { const a = atById(el.dataset.id); if (!a) return; const s = a.rec.insn || {}; S.modal = { kind: 'insn', id: a.id, back: S.modal, ...(s.plan ? { plan: s.plan, who: s.who } : {}), ...(s.sums ? Object.fromEntries([...s.sums.map((v, i) => ['sum' + i, v]), ...(s.prems || []).map((v, i) => ['prem' + i, v])]) : {}), ...(s.acc !== undefined ? { acc: String(s.acc) } : {}) }; render(); },
  'insn-reset'() { const m = S.modal; if (!m) return; for (const k of Object.keys(m)) if (/^(sum|prem)\d$/.test(k) || k === 'acc') delete m[k]; render(); },
  async 'insn-save'() {
    const m = S.modal, a = atById(m.id); if (!a) return;
    const c = insnCalc(a, m), pick = (k, i) => { const v = m[k + i]; return v !== undefined && v !== '' ? insnN(v) : (k === 'sum' ? c.sums[i] : c.prems[i]); };
    const co = m.co ?? (a.rec.insn && a.rec.insn.co) ?? ((a.rec.deal || {}).ins1_kind || '');
    const insn = { plan: c.plan, who: c.who, co: co || null, sums: c.sums.map((_, i) => pick('sum', i)), prems: c.sums.map((_, i) => pick('prem', i)), acc: c.acc, kind: m.ikind || (a.rec.insn && a.rec.insn.kind) || 'ระบุชื่อ', rule: c.rule, ...actor() };
    if (await saveFlow(a, { insn }, 'บันทึกข้อมูลใบแจ้งประกัน')) { S.modal = m.back || { kind: 'at', id: a.id }; printInsNote(atById(a.id) || a); }
  }
});
