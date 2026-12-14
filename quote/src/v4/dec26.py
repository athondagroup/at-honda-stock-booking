# exec'd at the end of patch.py (uses rep / resub / s from there)
# 2/12/2569 (SP158/26 HR-V e:HEV ใหม่ · SP159/26 CR-V HRC TRAILSPORT · SP160/26 City e:HEV RS ภายในเทาแพลทินัม · MODEL CODE 02 DEC 2026)
# - City / City Hatchback: one model in the picker; the old-price set ("ราคาแนะนำ") shows as grades marked "ราคาเก่า"
# - HR-V e:HEV MY27 (E / EL / EL ภายในเทาเบจ / HRC TRAILSPORT / RS) first; MY26 grades (both price levels) marked "ราคาเก่า"
# - CR-V HRC TRAILSPORT · City e:HEV RS ภายในสีเทาแพลทินัม
# - a "ราคาเก่า" grade shows only while AT stock still holds such a car (user 2/12)
# - campaign options follow the grade: HR-V MY27 E → hrv27E, other MY27 → hrv27, MY26 → hrv (เดิม) · CR-V HRC → crvHrc

# ---------- data: grades and colours (after the static tables, before anything copies them)
rep("        const BALLOON_RATE_CITY = { 48: 0.45, 60: 0.40, 84: 0.25 };\n", """        // 2/12 ราคาใหม่ (SP158/26 · SP159/26 · SP160/26): HR-V MY27 ขึ้นก่อน เกรดเดิมเป็นราคาเก่า
        GRADES_DATA["HR-V eHEV"].unshift({ name: "e:HEV E (MY27)", price: 929000 }, { name: "e:HEV EL (MY27)", price: 1099000 }, { name: "e:HEV EL ภายในสีเทาเบจ (MY27)", price: 1099000 }, { name: "HRC TRAILSPORT (MY27)", price: 1127000 }, { name: "e:HEV RS (MY27)", price: 1207000 });
        GRADES_DATA["CR-V eHEV"].push({ name: "HRC TRAILSPORT", price: 1799000 });
        GRADES_DATA["New City Regular"].push({ name: "e:HEV RS (ภายในสีเทาแพลทินัม)", price: 779000 });
        (() => {
            const add = (mk, name, grades, extra) => { const c = (MODEL_COLORS[mk] || []).find(x => x.name === name); if (!c) return; c.grades = [...(c.grades || []), ...grades]; if (c.priceByGrade || extra) c.priceByGrade = { ...(c.priceByGrade || {}), ...Object.fromEntries(grades.map(g => [g, extra && extra[g] !== undefined ? extra[g] : c.price || 0])) }; };
            const E = "e:HEV E (MY27)", EL = "e:HEV EL (MY27)", ELB = "e:HEV EL ภายในสีเทาเบจ (MY27)", T = "HRC TRAILSPORT (MY27)", RS = "e:HEV RS (MY27)";
            add("HR-V eHEV", "Crystal Black Pearl", [E, EL, ELB, T, RS], { [E]: 8000, [EL]: 8000, [ELB]: 8000, [T]: 0, [RS]: 0 });
            add("HR-V eHEV", "Meteoroid Gray Metallic", [E, EL], { [E]: 0, [EL]: 0 });
            add("HR-V eHEV", "Platinum White Pearl", [E, EL, ELB, T, RS], { [E]: 12000, [EL]: 12000, [ELB]: 12000, [T]: 4000, [RS]: 4000 });
            MODEL_COLORS["HR-V eHEV"].push({ name: "Urban Gray Pearl", grades: [T, RS], code: "#787C83", price: 0 });
            MODEL_COLORS["HR-V eHEV"].push({ name: "Rose Gold Metallic หลังคาดำ", grades: [EL, RS], code: "#B76E79", price: 0, priceByGrade: { [EL]: 10000, [RS]: 2000 } });
            MODEL_COLORS["CR-V eHEV"].forEach(c => { if (c.name === "Urban Gray Pearl") { c.grades = [...c.grades, "HRC TRAILSPORT"]; c.priceByGrade = { ...(c.priceByGrade || {}), "HRC TRAILSPORT": 0 }; } });
            (MODEL_COLORS["New City Regular"] || []).forEach(c => { if (c.name === "สีขาวแพลทินัม") { c.grades = [...c.grades, "e:HEV RS (ภายในสีเทาแพลทินัม)"]; c.priceByGrade = { ...(c.priceByGrade || {}), "e:HEV RS (ภายในสีเทาแพลทินัม)": 0 }; } });
        })();
        const BALLOON_RATE_CITY = { 48: 0.45, 60: 0.40, 84: 0.25 };
""")

# ---------- price list map, colour codes, campaign groups
rep("        // ชื่อสีในใบเสนอราคา → รหัสสีในใบราคา Honda\n", """        Object.assign(AT_PRICE_MAP["HR-V eHEV"], { "e:HEV E (MY27)": ['HR-V e:HEV', 'e:HEV E', 2027, 'cur'], "e:HEV EL (MY27)": ['HR-V e:HEV', 'e:HEV EL', 2027, 'cur'], "e:HEV EL ภายในสีเทาเบจ (MY27)": ['HR-V e:HEV', 'e:HEV EL', 2027, 'cur'], "HRC TRAILSPORT (MY27)": ['HR-V e:HEV', 'HRC TRAILSPORT', 2027, 'cur'], "e:HEV RS (MY27)": ['HR-V e:HEV', 'e:HEV RS', 2027, 'cur'] });
        AT_PRICE_MAP["CR-V eHEV"]["HRC TRAILSPORT"] = ['CR-V e:HEV', 'HRC TRAILSPORT', 2027, 'cur'];
        AT_PRICE_MAP["New City Regular"]["e:HEV RS (ภายในสีเทาแพลทินัม)"] = ['CITY e:HEV', 'e:HEV RS', 2027, 'cur'];
        // ชื่อสีในใบเสนอราคา → รหัสสีในใบราคา Honda
""")
rep("            [/lunar|ลูน่า/i, 'LUS'],", "            [/rose ?gold|โรสโกลด์/i, 'RS1'], [/lunar|ลูน่า/i, 'LUS'],")
rep("            civic: 'Civic eHEV', civicEL: 'Civic eHEV EL', hrv: 'HR-V eHEV', accord: 'Accord eHEV', crv: 'CR-V eHEV', crvHunt: 'CR-V eHEV',",
    "            civic: 'Civic eHEV', civicEL: 'Civic eHEV EL', hrv: 'HR-V eHEV', hrv27: 'HR-V eHEV', hrv27E: 'HR-V eHEV', accord: 'Accord eHEV', crv: 'CR-V eHEV', crvHunt: 'CR-V eHEV', crvHrc: 'CR-V eHEV',")
# option ids per extra group (ids of different tables of one model must not clash) · group name on the option
rep("                if (r.group !== 'crvHunt' && !AT_ACTIVE.labels[mk]) AT_ACTIVE.labels[mk] = r.model;",
    "                if (!AT_SUB_GROUP[r.group] && !AT_ACTIVE.labels[mk]) AT_ACTIVE.labels[mk] = r.model;")
rep("                rows.slice().sort((a, b) => (a.group === 'crvHunt') - (b.group === 'crvHunt') || String(a.code).localeCompare(String(b.code), 'en', { numeric: true }))",
    "                rows.slice().sort((a, b) => (!!AT_SUB_GROUP[a.group]) - (!!AT_SUB_GROUP[b.group]) || String(a.group).localeCompare(String(b.group)) || String(a.code).localeCompare(String(b.code), 'en', { numeric: true }))")
rep("                        const id = (r.group === 'crvHunt' ? 'H' : '') + suffix;", "                        const id = ((AT_SUB_GROUP[r.group] || {}).id || '') + suffix;")
rep("                            id, name: (r.group === 'crvHunt' ? 'HuNT · ' : '') + r.name,", "                            id, name: ((AT_SUB_GROUP[r.group] || {}).tag || '') + r.name,")
rep("        const cfgStr = (v) => (v === undefined || v === null) ? '' : String(v).trim();\n",
    """        // กลุ่มแคมเปญย่อยของรุ่นเดียวกัน (ตารางแยกตามเกรด): รหัสนำหน้า id ทางเลือก และป้ายหน้าชื่อ
        const AT_SUB_GROUP = { crvHunt: { id: 'H', tag: 'HuNT · ' }, crvHrc: { id: 'T', tag: '' }, hrv27: { id: 'N', tag: '' }, hrv27E: { id: 'NE', tag: '' } };
        const cfgStr = (v) => (v === undefined || v === null) ? '' : String(v).trim();
""")

# ---------- campaign options per grade
rep("""        const campaignOptionsFor = (mKey, gradeName) => {
            const list = OPTION_DATA[mKey] || [];
            if (!list.some(o => o.group === 'crvHunt')) return list;
            const hunt = /HuNT/i.test(gradeName || '');
            const f = list.filter(o => (o.group === 'crvHunt') === hunt);
            return f.length ? f : list;
        };""", """        // ตารางแคมเปญตามเกรด (2/12): CR-V HuNT / HRC TRAILSPORT · HR-V MY27 (E แยก) / MY26 ใช้ทางเลือกเดิม
        const campaignGroupFor = (mKey, gradeName) => {
            const g = String(gradeName || '');
            if (mKey === 'CR-V eHEV') return /HRC/.test(g) ? 'crvHrc' : /HuNT/i.test(g) ? 'crvHunt' : 'crv';
            if (mKey === 'HR-V eHEV') return /\\(MY27\\)/.test(g) ? (/^e:HEV E \\(/.test(g) ? 'hrv27E' : 'hrv27') : 'hrv';
            return null;
        };
        const campaignOptionsFor = (mKey, gradeName) => {
            const list = OPTION_DATA[mKey] || [], want = campaignGroupFor(mKey, gradeName);
            if (!want) return list;
            const main = want === 'crv' || want === 'hrv';
            const f = list.filter(o => o.group ? o.group === want : main);
            if (f.length) return f;
            if (want === 'crvHunt') return list.filter(o => !o.group || o.group === 'crv');   // HuNT ยังไม่มีตารางของตัวเอง: ใช้ของ CR-V
            return [];
        };""")

# ---------- stock: the price year of the grade (y = per model year from AT stock) · n = cars in stock (free + booked)
rep("""            const a = AT_AVAIL.specs[`${sp.model}|${sp.grade}|${sp.color}`] || { f: 0, i: 0, w: 0 };
            const hasOld = Object.values(AT_PRICE_MAP).some(g => Object.values(g).some(x => x[0] === sp.model && x[1] === sp.grade && x[3] === 'old'));
            if (!hasOld) return a;""", """            const a = AT_AVAIL.specs[`${sp.model}|${sp.grade}|${sp.color}`] || { f: 0, i: 0, w: 0 };
            const mm = (AT_PRICE_MAP[MODEL_MAPPING[uiModel]] || {})[gradeName] || [], yr = Number(mm[2]) || 0;
            const same = Object.values(AT_PRICE_MAP).flatMap(g => Object.values(g)).filter(x => x[0] === sp.model && x[1] === sp.grade);
            const years = [...new Set(same.map(x => Number(x[2]) || 0))], latest = Math.max(...years, 0);
            if (a.y && (years.length > 1 || same.some(x => x[3] === 'old'))) {
                const Y = a.y[yr] || { n: 0, f: 0, on: 0, of: 0 }, o = a.o || { f: 0, w: 0 };
                if (mm[3] === 'old') return { f: Y.of || 0, n: Y.on || 0, i: 0, w: yr === latest ? (o.w || 0) : 0, tier: 'old' };
                return { f: Math.max(0, (Y.f || 0) - (Y.of || 0)), n: Math.max(0, (Y.n || 0) - (Y.on || 0)), i: yr === latest ? a.i || 0 : 0, w: yr === latest ? Math.max(0, (a.w || 0) - (o.w || 0)) : 0, ...(Y.b && !Y.of ? { b: Y.b } : {}), tier: yr < latest ? 'old' : 'cur' };
            }
            const hasOld = same.some(x => x[3] === 'old');
            if (!hasOld) return a;""")
# grey / grey-beige interiors carry their own colour codes (CBX / MTX / PMX)
rep("            const code = /ภายใน.*แพลทินัม|platinum interior/i.test(gradeName || '') ? ({ CBL: 'CBX', MTG: 'MTX' }[c0] || c0) : c0;",
    "            const code = /ภายใน.*(แพลทินัม|เทาเบจ)|platinum interior/i.test(gradeName || '') ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[c0] || c0) : c0;")
rep("สต็อก AT{av.tier === 'old' ? ' (ราคาเดิม)' : av.tier === 'cur' ? ' (ราคาใหม่)' : ''}", "สต็อก AT{av.tier === 'old' ? ' (ราคาเก่า)' : av.tier === 'cur' ? ' (ราคาใหม่)' : ''}")

# ---------- prices: a grey-interior grade prices from its own colour codes when the list has them
rep("                    const rows = prices.filter(p => p.model === m[0] && p.grade === m[1] && Number(p.year) === m[2] && (p.tier || 'cur') === m[3] && Number(p.price) > 0);",
    """                    const rows0 = prices.filter(p => p.model === m[0] && p.grade === m[1] && Number(p.year) === m[2] && (p.tier || 'cur') === m[3] && Number(p.price) > 0);
                    const inner = /ภายใน.*(แพลทินัม|เทาเบจ)/.test(g.name) ? rows0.filter(p => /^(CBX|MTX|PMX)$/.test(p.color)) : [];
                    const rows = /ภายใน.*เทาแพลทินัม/.test(g.name) && /RS/.test(g.name) ? (inner.length ? inner : rows0.filter(p => p.color === 'PMX')) : rows0;""")
rep("                        const hit = rows.find(p => p.color === atColorCode(c.name));",
    "                        const cc = atColorCode(c.name), cx = /ภายใน.*(แพลทินัม|เทาเบจ)/.test(g.name) ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[cc] || cc) : cc, hit = rows.find(p => p.color === cx) || rows.find(p => p.color === cc);")

# ---------- the picker: one model per family, grades marked ราคาเก่า, old grades only while in stock
rep("        const campaignGroupFor = (mKey, gradeName) => {", """        const QFAMILY = [
            { label: 'City', members: ['City ราคาปกติ – แคมเปญ ต.ค.', 'City ราคาแนะนำ – แคมเปญเดิม ก.ย.'] },
            { label: 'City Hatchback', members: ['City Hatchback ราคาปกติ – แคมเปญ ต.ค.', 'City Hatchback ราคาแนะนำ – แคมเปญเดิม ก.ย.'] }
        ];
        const qFamilyOf = (ui) => QFAMILY.find(f => f.members.includes(ui));
        const qModelValue = (ui) => { const f = qFamilyOf(ui); return f ? f.members[0] : ui; };
        const qModelOptions = () => { const out = [], seen = new Set(); UI_MODELS.forEach(m => { const f = qFamilyOf(m); if (!f) { out.push({ value: m, label: uiModelLabel(m) }); return; } if (seen.has(f.label)) return; seen.add(f.label); out.push({ value: f.members[0], label: f.label }); }); return out; };
        // a grade is "ราคาเก่า" when its price set is the old one or a newer model year has the same model / grade
        const qGradeOld = (mKey, name) => {
            const m = (AT_PRICE_MAP[mKey] || {})[name]; if (!m) return false; if (m[3] === 'old') return true;
            if (mKey === 'HR-V eHEV' && Number(m[2]) < 2027) return true;   // HR-V MY26 ทุกเกรด (รวม HuNT) = ราคาเก่า
            return Object.values(AT_PRICE_MAP).flatMap(g => Object.values(g)).some(x => x[0] === m[0] && x[1] === m[1] && Number(x[2]) > Number(m[2]));
        };
        const qGradeBase = (name) => String(name || '').replace(/\\s*\\((New Price|MY27)\\)\\s*$/, '');
        const qGradeLabel = (mKey, g) => qGradeOld(mKey, g.name) ? `${qGradeBase(g.name)} · ราคาเก่า ${formatCurrency(g.price)}` : qGradeBase(g.name);
        const qGradeInStock = (ui, name) => {
            if (!AT_AVAIL.specs) return true;
            const mk = MODEL_MAPPING[ui], all = MODEL_COLORS[mk] || [], cs0 = all.filter(c => !c.grades || c.grades.includes(name)), cs = cs0.length ? cs0 : all;
            const as = cs.map(c => atAvailOf(ui, name, c.name)).filter(Boolean); if (!as.length) return true;   // ไม่รู้สเปกในสต็อก → แสดงไว้
            return as.some(a => a.n !== undefined ? a.n > 0 : (a.f || 0) + (a.w || 0) + (a.i || 0) > 0);
        };
        const qGradeOptions = (ui, keep) => {
            const f = qFamilyOf(ui), members = f ? f.members : [ui], rows = [];
            members.forEach(m => (GRADES_DATA[MODEL_MAPPING[m]] || []).forEach(g => rows.push({ ui: m, g, old: qGradeOld(MODEL_MAPPING[m], g.name) })));
            return rows.filter(r => !r.old || (r.ui === ui && r.g.name === keep) || qGradeInStock(r.ui, r.g.name))
                .sort((a, b) => a.old - b.old)
                .map(r => ({ value: r.ui + '\\u0001' + r.g.name, label: qGradeLabel(MODEL_MAPPING[r.ui], r.g), ui: r.ui, name: r.g.name }));
        };
        const qFirstGrade = (mKey, gs) => (gs || []).find(g => !qGradeOld(mKey, g.name)) || (gs || [])[0];
        const qPickGrade = (v) => { const [ui, name] = String(v || '').split('\\u0001'); const g = (GRADES_DATA[MODEL_MAPPING[ui]] || []).find(x => x.name === name); return g ? { ui, g } : null; };
        const campaignGroupFor = (mKey, gradeName) => {""")
rep("""<select id="q-model" aria-label="รุ่น" value={uiModel} onChange={(e) => setUiModel(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">{UI_MODELS.map(m => <option key={m} value={m}>{uiModelLabel(m)}</option>)}</select>""",
    """<select id="q-model" aria-label="รุ่น" value={qModelValue(uiModel)} onChange={(e) => setUiModel(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">{qModelOptions().map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select>""")
rep("""<select id="q-grade" value={grade.name} onChange={(e) => setGrade(GRADES_DATA[MODEL_MAPPING[uiModel]].find(g => g.name === e.target.value))} className={`${QSEL} text-lg text-red-600`}>{GRADES_DATA[MODEL_MAPPING[uiModel]]?.map(g => <option key={g.name} value={g.name}>{g.name}</option>)}</select>""",
    """<select id="q-grade" value={uiModel + '\\u0001' + grade.name} onChange={(e) => { const p = qPickGrade(e.target.value); if (!p) return; if (p.ui !== uiModel) setUiModel(p.ui); setGrade(p.g); }} className={`${QSEL} text-lg text-red-600`}>{qGradeOptions(uiModel, grade.name).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>""")
# the comparison page
rep("""<select value={uiModelShort(item.model)} onChange={(e) => { const nextModel=e.target.value; const nextMKey=MODEL_MAPPING[nextModel]; updateItem({model:nextModel, grade:GRADES_DATA[nextMKey][0].name, campaignId:OPTION_DATA[nextMKey]?.[0]?.id || '1', color:null}); }} className="md:col-span-3 text-xs border-gray-200 rounded p-1.5 bg-gray-50 font-bold text-gray-700">{UI_MODELS.map(m=><option key={m} value={m}>{uiModelLabel(m)}</option>)}</select>""",
    """<select value={qModelValue(item.model)} onChange={(e) => { const nextModel=e.target.value; const nextMKey=MODEL_MAPPING[nextModel]; const g0=qFirstGrade(nextMKey, GRADES_DATA[nextMKey]).name; updateItem({model:nextModel, grade:g0, campaignId:campaignOptionsFor(nextMKey, g0)?.[0]?.id || '1', color:null}); }} className="md:col-span-3 text-xs border-gray-200 rounded p-1.5 bg-gray-50 font-bold text-gray-700">{qModelOptions().map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select>""")
rep("""<select value={item.grade} onChange={(e) => updateItem({grade:e.target.value, color:null})} className="md:col-span-2 text-xs border-gray-200 rounded p-1.5 bg-gray-50 font-bold text-gray-700">{GRADES_DATA[mKey].map(g=><option key={g.name} value={g.name}>{g.name}</option>)}</select>""",
    """<select value={item.model + '\\u0001' + item.grade} onChange={(e) => { const p = qPickGrade(e.target.value); if (!p) return; const mk = MODEL_MAPPING[p.ui]; const ops = campaignOptionsFor(mk, p.g.name); updateItem({ model: p.ui, grade: p.g.name, color: null, ...(ops.some(o => String(o.id) === String(item.campaignId)) ? {} : { campaignId: ops[0]?.id || '1' }) }); }} className="md:col-span-2 text-xs border-gray-200 rounded p-1.5 bg-gray-50 font-bold text-gray-700">{qGradeOptions(item.model, item.grade).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>""")
resub(r"\{OPTION_DATA\[mKey\]\?\.map\(\(?o\)? ?=> ?<option key=\{o\.id\} value=\{o\.id\}>\{o\.name\}</option>\)\}", "{campaignOptionsFor(mKey, item.grade).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}")
# start on the current-price model (City ราคาปกติ), not the old-price set
rep("""            const [uiModel, setUiModel] = useState(UI_MODELS[0]); 
            const [grade, setGrade] = useState(GRADES_DATA[MODEL_MAPPING[UI_MODELS[0]]][0]);""",
    """            const [uiModel, setUiModel] = useState(qModelValue(UI_MODELS[0])); 
            const [grade, setGrade] = useState(GRADES_DATA[MODEL_MAPPING[qModelValue(UI_MODELS[0])]][0]);""")
rep("useState(OPTION_DATA[MODEL_MAPPING[UI_MODELS[0]]]?.[0] || {id:'1', name:'Standard'});", "useState(OPTION_DATA[MODEL_MAPPING[qModelValue(UI_MODELS[0])]]?.[0] || {id:'1', name:'Standard'});")
# a model change lands on the first current-price grade
rep("                    setGrade(gData[0]);", "                    setGrade(qFirstGrade(mKey, gData));", 2)

# ---------- ฮอนด้าช่วยผ่อน (SP158/26 HR-V E ทางเลือก 3): read from the option name
# "Double Smile Plus 7 ปี … ฮอนด้าช่วยผ่อนเดือนละ 3,599 บาท งวดที่ 1–12" → DSP only, 84 งวด, remark for the sales person
rep("        const getCampaignFinanceModes = (mKey, opId) => {", """        const qHelpOf = (mKey, opId) => {
            const n = String(getCampaignOption(mKey, opId)?.name || ''), m = n.match(/ช่วยผ่อน(?:เดือนละ)?\\s*([\\d,]+)\\s*บาท\\s*งวดที่\\s*(\\d+)\\s*[–-]\\s*(\\d+)/);
            if (!m) return null;
            const y = n.match(/Double Smile Plus\\s*(\\d+)\\s*ปี/);
            return { amt: Number(m[1].replace(/,/g, '')), from: Number(m[2]), to: Number(m[3]), dsp: /Double Smile Plus/.test(n), months: y ? Number(y[1]) * 12 : null };
        };
        const getCampaignFinanceModes = (mKey, opId) => {
            const qh = qHelpOf(mKey, opId); if (qh && qh.dsp) return ['dsp'];""")
rep("            if (financeType === 'dsp') return getDspAllowedTerms(mKey, Number(downPct));",
    "            if (financeType === 'dsp') { const t = getDspAllowedTerms(mKey, Number(downPct)), qh = qHelpOf(mKey, campaignId); return qh && qh.months && t.includes(qh.months) ? [qh.months] : t; }")
rep("""{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{isFlexi ? FLEXI_NOTE : DSP_EXTENSION_NOTE}</div>}""",
    """{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{isFlexi ? FLEXI_NOTE : DSP_EXTENSION_NOTE}</div>}
                                                    {(() => { const qh = qHelpOf(MODEL_MAPPING[uiModel], campaign?.id); if (!qh) return null; const t = qh.months || terms[0], r = calculatedInstallments?.[t], mo = Number(r?.monthly) || 0; return <div data-html2canvas-ignore="true" className="text-right text-[11px] text-emerald-700 font-medium italic">*ฮอนด้าช่วยผ่อน {qh.amt.toLocaleString()} บาท/เดือน งวดที่ {qh.from}–{qh.to}{mo > 0 ? <> · ลูกค้าจ่ายงวดที่ {qh.from}–{qh.to} = {Math.max(0, mo - qh.amt).toLocaleString()} บาท · งวดที่ {qh.to + 1}–{t} = {Math.round(mo).toLocaleString()} บาท</> : null}</div>; })()}""")
rep("if (isDSP && !(isFlexi ? (atFlexiFor(selectedModelKey)?.terms || []) : getDspAllowedTerms(selectedModelKey, downPct)).includes(t)) return null;",
    "if (isDSP && !(isFlexi ? (atFlexiFor(selectedModelKey)?.terms || []) : getAvailableFinanceTermOptions({ mKey: selectedModelKey, financeType: 'dsp', campaignId: campaign?.id, downPct })).includes(t)) return null;")
rep("""                                                {!isStandardEligible && (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <label htmlFor="q-bank-camp\"""",
    """                                                {!isStandardEligible && qHelpOf(MODEL_MAPPING[uiModel], campaign?.id)?.dsp && <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1.5 font-bold">ทางเลือกนี้ใช้ Double Smile Plus (HLTC){qHelpOf(MODEL_MAPPING[uiModel], campaign?.id)?.months ? ` ${qHelpOf(MODEL_MAPPING[uiModel], campaign?.id).months} งวด` : ''} เท่านั้น</p>}
                                                {!isStandardEligible && !qHelpOf(MODEL_MAPPING[uiModel], campaign?.id)?.dsp && (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <label htmlFor="q-bank-camp\"""")
# Honda Pro ดีcember (SP153/26) ไม่ร่วม: HR-V e:HEV ใหม่ / CR-V HRC TRAILSPORT (e:N2 / StepWGN / Avancier ไม่มีแถวสิทธิ์อยู่แล้ว) · user 2/12
rep("            const promoAvail = { rate: financeType !== 'cash' && promoRateOk(selectedModelKey, activeInterestMode), fuel: promoFuelOk(selectedModelKey) };",
    "            const promoNo = ['hrv27', 'hrv27E', 'crvHrc'].includes(campaignGroupFor(selectedModelKey, grade?.name || ''));\n            const promoAvail = { rate: !promoNo && financeType !== 'cash' && promoRateOk(selectedModelKey, activeInterestMode), fuel: !promoNo && promoFuelOk(selectedModelKey) };")
rep("{(AT_PROMO.rate || AT_PROMO.fuel) && (promoAvail.rate || promoAvail.fuel || (AT_PROMO.rate && AT_PROMO.rate.mk.has(promoMk(selectedModelKey)))) && (",
    "{!promoNo && (AT_PROMO.rate || AT_PROMO.fuel) && (promoAvail.rate || promoAvail.fuel || (AT_PROMO.rate && AT_PROMO.rate.mk.has(promoMk(selectedModelKey)))) && (")

# (2/12 ค่ำ) เกรด "ราคาเก่า" แสดงเฉพาะเมื่อ AT stock ยังมีรถ "ว่าง" ของเกรดนั้น (รถที่จองแล้ว / ใบจองรอรถ ไม่นับ) — HR-V MY26 ที่เหลือแต่คันติดจองไม่ต้องแสดง
rep("            return as.some(a => a.n !== undefined ? a.n > 0 : (a.f || 0) + (a.w || 0) + (a.i || 0) > 0);",
    "            return as.some(a => (a.f || 0) > 0);")

# 3/12 (SP159/26 · HAIB078/2026 · SP133/26 ฉบับเพิ่มเติม 3)
# - Gen to Gen ตามกลุ่มแคมเปญของเกรดก่อน (CR-V HRC TRAILSPORT 10,000 / 15,000 ≠ CR-V 25,000 / 30,000) แล้วค่อยใช้ของรุ่น
_n = s.count("AT_PRIV.gtg[atMkey]"); assert _n >= 3, _n
s = s.replace("AT_PRIV.gtg[atMkey]", "AT_PRIV.gtg[atPrivKey]")
_n = s.count("            const atMkey = AT_MKEY[MODEL_MAPPING[uiModel]] || '';\n"); assert _n == 1, _n
s = s.replace("            const atMkey = AT_MKEY[MODEL_MAPPING[uiModel]] || '';\n",
    "            const atMkey = AT_MKEY[MODEL_MAPPING[uiModel]] || '';\n            const atPrivKey = (() => { const g = campaignGroupFor(MODEL_MAPPING[uiModel], grade?.name || ''); return g && AT_PRIV.gtg[g] ? g : atMkey; })();\n")
# - เบี้ยประกัน AVANCIER (HAIB078/2026: HEI 26-D / Super Pack / Triple Pack) แยกจาก CR-V · ค่าจดยังใช้กลุ่มเดิม
#   รุ่นจากหลังบ้านใส่ "ins" แยกจาก "fee" ได้ · ตารางเบี้ยจากเว็บ AT stock รับกลุ่มที่ไม่มีในชุดเดิมด้วย
rep("                    AT_FEE_GROUP[mk] = { reg: meta.fee === 'civicEL' ? 'civic' : meta.fee, ins: meta.fee };",
    "                    AT_FEE_GROUP[mk] = { reg: meta.fee === 'civicEL' ? 'civic' : meta.fee, ins: meta.ins || meta.fee };")
rep("""                return [fees.month || r[0], r[1], r[2], r[3], r[4], ...y, String(Math.round(total * 100) / 100), r[9] || 'Y', r[10] || ''];
            });""", """                return [fees.month || r[0], r[1], r[2], r[3], r[4], ...y, String(Math.round(total * 100) / 100), r[9] || 'Y', r[10] || ''];
            });
            const seenIns = new Set((AT_SNAPSHOT.ins || []).map(r => r[2]));
            Object.entries(fees.ins || {}).filter(([g]) => !seenIns.has(g)).forEach(([g, t]) => ['1', '2', '3'].forEach(n => {
                const v = t && t[n]; if (!Array.isArray(v) || !v.length) return;
                const total = v.reduce((a, x) => a + (Number(x) || 0), 0);
                ins.push([fees.month || '', g, g, g, n, ...[0, 1, 2].map(i => fmt(v[i])), String(Math.round(total * 100) / 100), 'Y', '']);
            }));""")
# - e:N2 3 ปี ปีที่ 1 = 28,500.52 (เดิมพิมพ์ 28,500.83)
rep('"eN2": { 1: [30500.35], 2: [28500.52, 28000.83], 3: [28500.83, 28000.83, 25000.55] },',
    '"eN2": { 1: [30500.35], 2: [28500.52, 28000.83], 3: [28500.52, 28000.83, 25000.55] },')

# 4/12 KKP ดอกเบี้ยพิเศษร่วมแคมเปญ HATC (3/12/69): ช่องที่ติด ** (Incentive 15,000 · ดาวน์ 25% ผ่อน 12–48 เดือน) ไม่ให้ใช้กับ KKP
#   City ทุกตารางแคมเปญ (ราคาแนะนำ / ราคาปกติ / Hatchback) และ STEP WGN · ไฟแนนซ์อื่นใช้ได้ตามปกติ · HR-V E (ตารางเดียวกับ City ทาง 3) ไม่ติด **
rep("            const isBeg = paymentType === 'beginning';\n            const bankForRate =",
    """            if (selectedBankForRate === 'KK' && !(forcedFinanceType === 'standard' && !hasPromoRateForCampaign) && hasPromoRateForCampaign
                && (/^New City/.test(rawModelKeyForRate || '') || rawModelKeyForRate === 'StepWgn eHEV') && Number(downPct) >= 25 && Number(term) <= 48)
                return makeInvalidInstallment(term, 'ถ้าเลือก KKP ห้ามใช้ช่อง ดาวน์ 25% ผ่อน 12–48 งวด');
            const isBeg = paymentType === 'beginning';
            const bankForRate =""")

# 4/12 รูปใบเสนอราคา (iPad / html2canvas): ชื่อรุ่นโดนตัดครึ่งล่าง — ช่องชื่อรุ่นไม่ตัดข้อความ (ไม่ใช้ overflow hidden) ตัดบรรทัดได้ถ้ายาว
rep('<span className="truncate flex-1">{uiModelShort(uiModel)}</span>', '<span className="flex-1 min-w-0 break-words leading-normal pb-0.5">{uiModelShort(uiModel)}</span>')

# 4/12 ใบจองขึ้นซ้ำในรายงาน: เซลล์กด "สร้างใบจอง" หลายรอบ (แก้ดาวน์ / ชื่อ / เบอร์) → ได้บันทึกใบจองใหม่ทุกครั้ง
# (1) ใบจองที่สร้างไปแล้วในรอบนี้ ยังไม่ได้ส่งเข้าเว็บ AT stock และลูกค้าคนเดิม → แก้ใบเดิม ไม่สร้างใหม่
rep("""                quoteLog.add({
                    uid: atCfg.viewer.id || '', kind: 'booking', name: formData.customerName || quoteFileName, ...quoteSummary(),""",
    """                const bkPrev = stockBkId && quoteLog.entries.find(e => e.id === stockBkId && e.kind === 'booking' && !e.stock);
                const bkReuse = !!(bkPrev && qBkKey(bkPrev.customerName) === qBkKey(formData.customerName || customerName));
                (bkReuse ? (rec => quoteLog.update(stockBkId, { ...rec, at: new Date().toISOString() })) : quoteLog.add)({
                    uid: atCfg.viewer.id || '', kind: 'booking', name: formData.customerName || quoteFileName, ...quoteSummary(),""")
rep("                }).then(() => setStockBkId(quoteLog.lastId()));\n                setShowBookingForm(false);",
    "                }).then(() => setStockBkId(bkReuse ? stockBkId : quoteLog.lastId()));\n                setShowBookingForm(false);")
# (2) ใบที่ซ้ำอยู่แล้ว: ใบจองของเซลล์คนเดิม ลูกค้าคนเดิม รุ่นเดิม นับเป็นใบเดียว (เก็บใบที่ส่งเข้าเว็บ AT stock แล้ว ไม่มีก็ใบล่าสุด)
rep("        const QUOTE_KIND_LABEL = {", """        const qBkKey = (n) => String(n || '').replace(/^(คุณ|นาย|นางสาว|นาง|น\\.ส\\.)\\s*/, '').replace(/[\\s\\u0E48-\\u0E4C]/g, '').toLowerCase();
        const qBkDups = (entries) => {
            const best = {}, hide = new Set();
            (entries || []).forEach(e => {
                if (e.kind !== 'booking' || !qBkKey(e.customerName)) return;
                const k = [e.uid || e.consultantName || '', qBkKey(e.customerName), e.modelKey || e.uiModel || ''].join('|');
                const b = best[k];
                const better = !b || (!!e.stock !== !!b.stock ? !!e.stock : String(e.at || '') > String(b.at || ''));
                if (!b) { best[k] = e; return; }
                if (better) { hide.add(b.id); best[k] = e; } else hide.add(e.id);
            });
            return hide;
        };
        const QUOTE_KIND_LABEL = {""")
rep("""                const q = reportQuery.trim().toLowerCase();
                return quoteLog.entries.filter(e => {""", """                const q = reportQuery.trim().toLowerCase(), bkDup = qBkDups(quoteLog.entries);
                return quoteLog.entries.filter(e => {
                    if (bkDup.has(e.id)) return false;""")
rep("""            const history = useMemo(() => quoteLog.entries.filter(e => e.data && !e.hidden && (atCfg.isAdmin""",
    """            const history = useMemo(() => { const bkDup = qBkDups(quoteLog.entries); return quoteLog.entries.filter(e => e.data && !e.hidden && !bkDup.has(e.id) && (atCfg.isAdmin""")
rep("""                data: e.data, createdAt: new Date(e.at), stock: e.stock ? { at: e.stock.at } : null
            })), [quoteLog.entries, atCfg.isAdmin, atCfg.viewer.id]);""", """                data: e.data, createdAt: new Date(e.at), stock: e.stock ? { at: e.stock.at } : null
            })); }, [quoteLog.entries, atCfg.isAdmin, atCfg.viewer.id]);""")

# 4/12 หน้า "สรุปเซลล์" (ผู้ดูแล): ใครทำใบเสนอราคากี่ใบ รุ่นอะไร และเป็นใบจองกี่คัน (ใบจองจากเว็บ AT stock)
rep("        const QUOTE_KIND_LABEL = {", r"""        const qFam = (s) => {
            const t = String(s || '').toLowerCase().replace(/[\s\-_:]/g, '');
            if (t.includes('avancier')) return 'Avancier';
            if (t.includes('hatchback')) return 'City Hatchback';
            if (t.includes('city')) return 'City';
            if (t.includes('civic')) return 'Civic';
            if (t.includes('hrv')) return 'HR-V';
            if (t.includes('crv')) return 'CR-V';
            if (t.includes('accord')) return 'Accord';
            if (t.includes('en2') || t.includes('en1')) return 'e:N';
            if (t.includes('step')) return 'STEP WGN';
            if (t.includes('brv')) return 'BR-V';
            return String(s || '-').trim() || '-';
        };
        const QSalesSummary = ({ entries, roster, fmtMonth }) => {
            const ymNow = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
            const [ym, setYm] = useState(ymNow);
            const [br, setBr] = useState('all');
            const [bks, setBks] = useState(null);
            const [open, setOpen] = useState('');
            const months = useMemo(() => [...new Set([ymNow, ...(entries || []).map(e => String(e.at || '').slice(0, 7)).filter(Boolean)])].sort().reverse(), [entries]);
            useEffect(() => {
                let on = true; setBks(null);
                const q = window.__QWEB;
                if (!q || !q.bookingsSince) { setBks([]); return; }
                const from = new Date(Date.parse(ym + '-01T00:00:00+07:00') - 31 * 864e5).toISOString();
                q.bookingsSince(from).then(r => on && setBks(r || []), () => on && setBks([]));
                return () => { on = false; };
            }, [ym]);
            const brOf = useMemo(() => { const m = {}; (roster || []).forEach(r => { if (r && r.name) m[r.name.trim()] = r.br || ''; }); return m; }, [roster]);
            const data = useMemo(() => {
                const dup = qBkDups(entries);
                const qs = (entries || []).filter(e => !e.hidden && !dup.has(e.id) && ['image', 'saved', 'booking'].includes(e.kind) && !/ผู้ดูแลระบบ/.test(e.consultantName || ''));
                const tz = (t) => new Date(Date.parse(t) + 7 * 3600e3).toISOString();
                const inM = qs.filter(e => tz(e.at || '').slice(0, 7) === ym);
                const bkAll = (bks || []).filter(b => b.st !== 'cancelled');
                const bkM = bkAll.filter(b => (b.bd || tz(b.at || '')).slice(0, 7) === ym);
                const S = {}, M = {};
                const row = (n) => S[n] || (S[n] = { name: n, br: brOf[n] || '', imgs: 0, deals: new Set(), cust: new Set(), fam: {}, bk: 0, via: 0, link: 0, bkFam: {}, last: '' });
                const mrow = (f) => M[f] || (M[f] = { fam: f, deals: 0, bk: 0, via: 0, grades: {} });
                inM.forEach(e => {
                    const n = (e.consultantName || '-').trim(), r = row(n), f = qFam(e.uiModel || e.modelKey), d = tz(e.at).slice(0, 10);
                    if (e.kind === 'image') r.imgs++;
                    const k = [f, e.grade || '', e.color || '', d].join('|');
                    if (!r.deals.has(k)) { r.deals.add(k); r.fam[f] = (r.fam[f] || 0) + 1; const m = mrow(f); m.deals++; if (e.grade) m.grades[e.grade] = (m.grades[e.grade] || 0) + 1; }
                    if (qBkKey(e.customerName)) r.cust.add(qBkKey(e.customerName));
                    if (String(e.at) > r.last) r.last = e.at;
                });
                bkM.forEach(b => {
                    const n = (b.sales || '-').trim(), r = row(n), f = qFam(b.model), t = Date.parse(b.at || '') || 0;
                    if (!r.br && b.br) r.br = b.br;
                    r.bk++; r.bkFam[f] = (r.bkFam[f] || 0) + 1; const m = mrow(f); m.bk++;
                    const linked = !!b.q;
                    const near = linked || qs.some(e => (e.consultantName || '').trim() === n && qFam(e.uiModel || e.modelKey) === f && Date.parse(e.at) <= t + 36e5 && Date.parse(e.at) >= t - 30 * 864e5);
                    if (linked) r.link++;
                    if (near) { r.via++; m.via++; }
                });
                let rows = Object.values(S).map(r => ({ ...r, deals: r.deals.size, cust: r.cust.size }));
                if (br !== 'all') rows = rows.filter(r => r.br === br);
                rows.sort((a, b) => (b.deals - a.deals) || (b.bk - a.bk));
                const tot = rows.reduce((a, r) => ({ imgs: a.imgs + r.imgs, deals: a.deals + r.deals, cust: a.cust + r.cust, bk: a.bk + r.bk, via: a.via + r.via, link: a.link + r.link }), { imgs: 0, deals: 0, cust: 0, bk: 0, via: 0, link: 0 });
                const brs = [...new Set(Object.values(S).map(r => r.br).filter(Boolean))].sort();
                const models = Object.values(M).sort((a, b) => (b.deals - a.deals) || (b.bk - a.bk));
                return { rows, tot, brs, models };
            }, [entries, bks, ym, br, brOf]);
            const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '–';
            const famTxt = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
            const { rows, tot, brs, models } = data;
            const maxDeals = Math.max(1, ...models.map(m => m.deals));
            return (
                <div className="max-w-7xl mx-auto space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">สรุปเซลล์ · ใบเสนอราคา → ใบจอง</h2>
                            <p className="text-xs text-gray-500">ดีล = รุ่น เกรด สี เดียวกันในวันเดียวกัน นับครั้งเดียว (ส่งรูปซ้ำไม่นับเพิ่ม) · ใบจอง = ใบจองในเว็บ AT stock ของเดือนนี้ (ไม่รวมยกเลิก)</p>
                        </div>
                        <div className="flex gap-2">
                            <select id="ss-month" value={ym} onChange={e => setYm(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold bg-white">
                                {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
                            </select>
                            <select id="ss-br" value={br} onChange={e => setBr(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold bg-white">
                                <option value="all">ทุกสาขา</option>
                                {brs.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        {[['ดีลที่เสนอราคา', tot.deals, `${tot.imgs} รูปที่ส่ง`, 'text-gray-900'], ['ใบจองทั้งหมด', bks ? tot.bk : '…', 'จากเว็บ AT stock', 'text-emerald-600'], ['จองที่มีใบเสนอราคา', bks ? tot.via : '…', `ส่งจากใบเสนอราคา ${tot.link}`, 'text-blue-600'], ['เปลี่ยนเป็นจอง', bks ? pct(tot.via, tot.deals) : '…', 'จองที่มีใบเสนอราคา ÷ ดีล', 'text-red-600'], ['จองโดยไม่มีใบเสนอราคา', bks ? tot.bk - tot.via : '…', 'ยังไม่ได้ใช้หน้าเสนอราคา', 'text-amber-600']].map(([l, v, s, c]) => (
                            <div key={l} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
                                <div className="text-[10px] font-bold text-gray-500">{l}</div>
                                <div className={`text-2xl font-black ${c}`}>{v}</div>
                                <div className="text-[10px] text-gray-400">{s}</div>
                            </div>
                        ))}
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-100 font-bold text-gray-800 text-sm">รายเซลล์ ({rows.length})</div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-gray-50 text-gray-500">
                                    <tr>
                                        <th className="text-left py-2 px-3">ที่ปรึกษาการขาย</th>
                                        <th className="text-right py-2 px-2">ดีล</th>
                                        <th className="text-right py-2 px-2">รูปที่ส่ง</th>
                                        <th className="text-right py-2 px-2">มีชื่อลูกค้า</th>
                                        <th className="text-left py-2 px-3">รุ่นที่เสนอ</th>
                                        <th className="text-right py-2 px-2">ใบจอง</th>
                                        <th className="text-right py-2 px-2">มีใบเสนอราคา</th>
                                        <th className="text-right py-2 px-3">เปลี่ยนเป็นจอง</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map(r => (
                                        <React.Fragment key={r.name}>
                                            <tr className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer" onClick={() => setOpen(open === r.name ? '' : r.name)}>
                                                <td className="py-2 px-3"><div className="font-bold text-gray-900">{r.name}</div><div className="text-[10px] text-gray-400">{r.br || '-'}{r.last ? ' · ล่าสุด ' + new Date(r.last).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : ''}</div></td>
                                                <td className="py-2 px-2 text-right font-black text-gray-900">{r.deals}</td>
                                                <td className="py-2 px-2 text-right text-gray-500">{r.imgs}</td>
                                                <td className={`py-2 px-2 text-right ${r.deals && r.cust * 2 < r.deals ? 'text-amber-600 font-bold' : 'text-gray-500'}`}>{r.cust}</td>
                                                <td className="py-2 px-3 text-gray-600">{famTxt(r.fam) || '-'}</td>
                                                <td className="py-2 px-2 text-right font-black text-emerald-600">{bks ? r.bk : '…'}</td>
                                                <td className="py-2 px-2 text-right text-blue-600 font-bold">{bks ? r.via : '…'}</td>
                                                <td className={`py-2 px-3 text-right font-black ${r.deals && r.via ? 'text-red-600' : 'text-gray-400'}`}>{bks ? pct(r.via, r.deals) : '…'}</td>
                                            </tr>
                                            {open === r.name && (
                                                <tr className="bg-gray-50"><td colSpan={8} className="px-3 py-2 text-[11px] text-gray-600">
                                                    <div><b>จองรุ่น:</b> {famTxt(r.bkFam) || '-'}</div>
                                                    <div><b>จองที่ส่งจากใบเสนอราคา:</b> {r.link} คัน · <b>จองที่มีใบเสนอราคารุ่นเดียวกันภายใน 30 วันก่อนจอง:</b> {r.via - r.link} คัน · <b>จองโดยไม่มีใบเสนอราคา:</b> {r.bk - r.via} คัน</div>
                                                </td></tr>
                                            )}
                                        </React.Fragment>
                                    ))}
                                    {!rows.length && <tr><td colSpan={8} className="py-8 text-center text-gray-400">ยังไม่มีข้อมูลเดือนนี้</td></tr>}
                                </tbody>
                                {rows.length > 0 && (
                                    <tfoot className="bg-gray-50 font-bold border-t border-gray-200">
                                        <tr>
                                            <td className="py-2 px-3">รวม</td>
                                            <td className="py-2 px-2 text-right">{tot.deals}</td>
                                            <td className="py-2 px-2 text-right">{tot.imgs}</td>
                                            <td className="py-2 px-2 text-right">{tot.cust}</td>
                                            <td className="py-2 px-3"></td>
                                            <td className="py-2 px-2 text-right text-emerald-600">{bks ? tot.bk : '…'}</td>
                                            <td className="py-2 px-2 text-right text-blue-600">{bks ? tot.via : '…'}</td>
                                            <td className="py-2 px-3 text-right text-red-600">{bks ? pct(tot.via, tot.deals) : '…'}</td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                        <div className="font-bold text-gray-800 text-sm mb-3">รายรุ่น · ดีลที่เสนอ เทียบ ใบจอง</div>
                        <div className="space-y-2">
                            {models.map(m => (
                                <div key={m.fam}>
                                    <div className="flex justify-between text-xs"><span className="font-bold text-gray-900">{m.fam}</span><span className="text-gray-500">ดีล <b className="text-gray-900">{m.deals}</b> · จอง <b className="text-emerald-600">{bks ? m.bk : '…'}</b> · มีใบเสนอราคา <b className="text-blue-600">{bks ? m.via : '…'}</b> · {bks ? pct(m.via, m.deals) : ''}</span></div>
                                    <div className="h-2 bg-gray-100 rounded-full mt-1 relative overflow-hidden">
                                        <div className="h-2 bg-red-400 rounded-full absolute left-0 top-0" style={{ width: (m.deals * 100 / maxDeals) + '%' }}></div>
                                        <div className="h-2 bg-emerald-500 rounded-full absolute left-0 top-0" style={{ width: (Math.min(m.bk, maxDeals) * 100 / maxDeals) + '%' }}></div>
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">{famTxt(m.grades)}</div>
                                </div>
                            ))}
                        </div>
                        <div className="text-[10px] text-gray-400 mt-3">แถบแดง = ดีลที่เสนอราคา · แถบเขียว = ใบจอง · "มีใบเสนอราคา" = ใบจองที่ส่งจากหน้าใบเสนอราคา หรือเซลล์คนเดียวกันเสนอราคารุ่นเดียวกันภายใน 30 วันก่อนจอง</div>
                    </div>
                </div>
            );
        };
        const QUOTE_KIND_LABEL = {""")
rep("...(atCfg.isAdmin ? [{ key: 'report', label: 'รายงาน', icon: 'fa-chart-column' },",
    "...(atCfg.isAdmin ? [{ key: 'salessum', label: 'สรุปเซลล์', icon: 'fa-users' }, { key: 'report', label: 'รายงาน', icon: 'fa-chart-column' },")
rep("grid ${atCfg.isAdmin ? 'grid-cols-5' : 'grid-cols-3'} sm:flex sm:gap-1", "grid ${atCfg.isAdmin ? 'grid-cols-6' : 'grid-cols-3'} sm:flex sm:gap-1")
rep("(viewMode === 'report' || viewMode === 'admin')) setViewMode('quotation');", "(viewMode === 'report' || viewMode === 'admin' || viewMode === 'salessum')) setViewMode('quotation');")
rep("['quotation', 'table', 'compare_saved', 'report'].includes(d.viewMode)", "['quotation', 'table', 'compare_saved', 'report', 'salessum'].includes(d.viewMode)")
rep("                        {viewMode === 'report' && !atCfg.isAdmin && ",
    "                        {viewMode === 'salessum' && atCfg.isAdmin && <QSalesSummary entries={quoteLog.entries} roster={(atCfg.cfg && atCfg.cfg.roster) || []} fmtMonth={fmtMonth} />}\n                        {viewMode === 'report' && !atCfg.isAdmin && ")

# 5/12 HLTC2026/49–51: AVANCIER / CR-V HRC TRAILSPORT / HR-V e:HEV ใหม่ ใช้ร่วม Honda Loyalty ไม่ได้ (เหมือน Honda Pro)
rep("        const campaignOptionsFor = (mKey, gradeName) => {\n            const list = OPTION_DATA[mKey] || [], want",
    """        const qLoyaltyNo = (mKey, gradeName) => /avancier/i.test(String(mKey || '')) || ['hrv27', 'hrv27E', 'crvHrc'].includes(campaignGroupFor(mKey, gradeName));
        const campaignOptionsFor = (mKey, gradeName) => {
            const list = OPTION_DATA[mKey] || [], want""")
rep("            if (baseRate === null || baseRate === undefined || !Number.isFinite(Number(baseRate))) return null;\n",
    "            if (baseRate === null || baseRate === undefined || !Number.isFinite(Number(baseRate))) return null;\n            if (isHondaLoyalty && qLoyaltyNo(mKey, gradeName)) isHondaLoyalty = false;\n")
rep("""            const currentInterestDiscountEligibility = getInterestDiscountEligibility(selectedModelKey, activeInterestMode, selectedBank);""",
    """            const loyaltyNo = qLoyaltyNo(selectedModelKey, grade?.name || '');
            const currentInterestDiscountEligibility = (e => loyaltyNo ? { ...e, hondaLoyalty: false } : e)(getInterestDiscountEligibility(selectedModelKey, activeInterestMode, selectedBank));
            useEffect(() => { if (loyaltyNo && isHondaLoyalty) setIsHondaLoyalty(false); }, [loyaltyNo, isHondaLoyalty]);""")

# 5/12 (1) ฮอนด้าช่วยผ่อน: รายละเอียดอยู่ในรูปใบเสนอราคาด้วย (เดิมเห็นเฉพาะเซลล์)
rep('return <div data-html2canvas-ignore="true" className="text-right text-[11px] text-emerald-700 font-medium italic">*ฮอนด้าช่วยผ่อน',
    'return <div className="text-right text-[11px] text-emerald-700 font-medium italic">*ฮอนด้าช่วยผ่อน')
# 5/12 (2) AVANCIER Double Smile Plus มีแค่ 48 / 60 งวด (HLTC2026/49)
rep("            if (mKey === 'eN2') return [60];\n            return Number(dPct) < 10",
    "            if (mKey === 'eN2') return [60];\n            if (/avancier/i.test(String(mKey || ''))) return [48, 60];\n            return Number(dPct) < 10")
# 5/12 (3) คอม FN ค่าเริ่ม Double Smile Plus ของ AVANCIER = 6%
rep("isDSP && /CR-V|Accord|STEP WGN/i.test(String(uiModel || '')) ? 6 : 8;", "isDSP && /CR-V|Accord|STEP WGN|AVANCIER/i.test(String(uiModel || '')) ? 6 : 8;")
# 5/12 (4) ดอกเบี้ยรับขั้นต่ำ HLTC (จากช่องอ้างอิงของทางเลือก "ดอกเบี้ยรับขั้นต่ำ N") · Honda Pro −0.30% ลดขั้นต่ำตาม HLTC2026/54
#     เตือนสีแดงเฉพาะหน้าจอเซลล์ ไม่อยู่ในรูปใบเสนอราคา / ใบจอง
rep("""{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{isFlexi ? FLEXI_NOTE : DSP_EXTENSION_NOTE}</div>}""",
    """{isDSP && <div className="text-right text-[10px] text-gray-500 italic">{isFlexi ? FLEXI_NOTE : DSP_EXTENSION_NOTE}</div>}
                                                    {(() => {
                                                        if (isDSP || financeType === 'cash' || (selectedBank || 'HLTC') !== 'HLTC') return null;
                                                        const m = String(campaign?.ref || '').match(/ดอกเบี้ยรับขั้นต่ำ\\s*([\\d,]+)/); if (!m) return null;
                                                        const base = Number(m[1].replace(/,/g, '')), pro = promoEff === 'rate', min = pro ? ({ 15000: 6000, 25000: 16000, 40000: 31000 }[base] || base) : base;
                                                        const low = terms.map(t => [t, calculatedInstallments?.[t]]).filter(([, r]) => r && !r.invalid && Number(r.totalInterest) < min);
                                                        if (!low.length) return null;
                                                        return <div data-html2canvas-ignore="true" className="no-print text-right text-[11px] text-red-600 font-bold"><i className="fa-solid fa-triangle-exclamation mr-1"></i>HLTC ดอกเบี้ยรับขั้นต่ำ {min.toLocaleString()} บาท{pro ? ` (ใช้ Honda Pro −0.30% จากเดิม ${base.toLocaleString()})` : ''} · ต่ำกว่าขั้นต่ำ: {low.map(([t, r]) => `${t} งวด ${Math.round(r.totalInterest).toLocaleString()}`).join(' · ')}{pro && base === 40000 && low.some(([, r]) => Number(r.totalInterest) < 15000) ? ' · ต่ำกว่า 15,000 HLTC ไม่รับพิจารณาสินเชื่อ' : ` · ตรวจสอบดอกเบี้ยรับขั้นต่ำ ห้ามต่ำกว่า ${min.toLocaleString()} บาท`}</div>;
                                                    })()}""")

# ---------- 5/12: Civic e:HEV = one model in the picker (EL / EL+ / RS as grades)
rep("""            { label: 'City Hatchback', members: ['City Hatchback ราคาปกติ – แคมเปญ ต.ค.', 'City Hatchback ราคาแนะนำ – แคมเปญเดิม ก.ย.'] }
        ];""", """            { label: 'City Hatchback', members: ['City Hatchback ราคาปกติ – แคมเปญ ต.ค.', 'City Hatchback ราคาแนะนำ – แคมเปญเดิม ก.ย.'] },
            { label: 'Civic e:HEV', members: ['Civic eHEV EL (New)', 'Civic eHEV (EL+/RS)'] }
        ];""")

# ---------- 5/12: รุ่นจากหลังบ้านต้องยังอยู่ในรายการรุ่น (catalog.rows) — ราคาเก่าที่ค้างใน catalog.prices (เช่น e:N1) ไม่สร้างรุ่น
rep("""            prices.filter(p => !known.has(p.model) && Number(p.price) > 0 && (p.tier || 'cur') === 'cur')""",
    """            const liveModels = new Set((Array.isArray(catalog.rows) ? catalog.rows : []).map(r => String(r.model || '')));
            prices.filter(p => !known.has(p.model) && (!liveModels.size || liveModels.has(String(p.model))) && Number(p.price) > 0 && (p.tier || 'cur') === 'cur')""")

# ---------- 5/12: ค่าจด AVANCIER มีแถวของตัวเองในหลังบ้าน (avancier = เท่า CR-V) → รุ่นที่มีกลุ่มประกันของตัวเอง ใช้ค่าจดกลุ่มนั้นถ้ามี ไม่มีก็ใช้กลุ่มเดิม
rep("""            const grp = AT_FEE_GROUP[modelKey] && AT_FEE_GROUP[modelKey].reg;""",
    """            const fg = AT_FEE_GROUP[modelKey] || {}, grp = (fg.ins && fg.ins !== fg.reg && AT_FEES.reg && AT_FEES.reg[fg.ins] && !/^civic/.test(fg.ins)) ? fg.ins : fg.reg;""")
rep("en2: 'e:N2', step: 'STEP WGN' };", "en2: 'e:N2', step: 'STEP WGN', avancier: 'AVANCIER' };")
rep("""            const seenIns = new Set((AT_SNAPSHOT.ins || []).map(r => r[2]));""",
    """            const seenReg = new Set((AT_SNAPSHOT.reg || []).map(r => r[1]));
            Object.entries(fees.reg || {}).filter(([g, v]) => !seenReg.has(g) && Array.isArray(v)).forEach(([g, v]) => reg.push(['ค่าจดทะเบียน · ' + g, g, fmt(v[0]), fmt(v[1]), 'ลูกค้าชำระ', 'Y', '']));
            const seenIns = new Set((AT_SNAPSHOT.ins || []).map(r => r[2]));""")

# ---------- 5/12: ใบจองไฟแนนซ์ส่งเข้า AT stock แยก ส่วนลดราคารถ (ช่อง ส่วนลด (−)) กับ ส่วนลดดาวน์ (ช่อง ส่วนลดเงินดาวน์) — เดิมส่งยอดรวมแล้วหลังบ้านลงเป็นส่วนลดดาวน์ทั้งหมด
rep("""                        ...(cash ? {} : { down: Math.round(downAmount) || 0, rate: inst.rate !== undefined && inst.rate !== '-' ? Number(inst.rate) : '', term, adv_inst: paymentType === 'beginning' }),""",
    """                        ...(cash ? {} : { down: Math.round(downAmount) || 0, rate: inst.rate !== undefined && inst.rate !== '-' ? Number(inst.rate) : '', term, adv_inst: paymentType === 'beginning',
                            disc: priceAdjustment < 0 ? -priceAdjustment : 0, down_disc: getExpenseValue(expenses.cashDiscount) || 0 }),""")

# ---------- 5/12: HR-V e:HEV E ขาว ปี 2025 (รถพิเศษ 1 คัน) — ใช้ราคา 949,000 (ราคาเก่า QD-3-004/25) · ขาวแพลทินัม +12,000 · ขึ้นเฉพาะตอนมีในสต็อก
rep('        GRADES_DATA["CR-V eHEV"].push({ name: "HRC TRAILSPORT", price: 1799000 });',
    '        GRADES_DATA["HR-V eHEV"].push({ name: "e:HEV E (รถปี 2025)", price: 949000 });\n        GRADES_DATA["CR-V eHEV"].push({ name: "HRC TRAILSPORT", price: 1799000 });')
rep('            MODEL_COLORS["HR-V eHEV"].push({ name: "Urban Gray Pearl"',
    '            add("HR-V eHEV", "Platinum White Pearl", ["e:HEV E (รถปี 2025)"], { "e:HEV E (รถปี 2025)": 12000 });\n            MODEL_COLORS["HR-V eHEV"].push({ name: "Urban Gray Pearl"')
rep('        Object.assign(AT_PRICE_MAP["HR-V eHEV"], {', '        Object.assign(AT_PRICE_MAP["HR-V eHEV"], { "e:HEV E (รถปี 2025)": [\'HR-V e:HEV\', \'e:HEV E\', 2025, \'cur\'] });\n        Object.assign(AT_PRICE_MAP["HR-V eHEV"], {')

# ---------- 9/12: แท็บ "สรุปยอด" (เดิม สรุปเซลล์) — กดชื่อเซลล์ดูรายรุ่น · กดรุ่นดูเกรด + สี · ลิงก์ไปหน้ารายงานที่กรองไว้ · หน้ารายงานเหลือรายการใบ (ตัดส่วนแยกตามรุ่น/วัน)
_a = s.index('        const QSalesSummary = ('); _b = s.index('        const QUOTE_KIND_LABEL = {', _a)
s = s[:_a] + rd('salessum.jsx') + s[_b:]
rep("[{ key: 'salessum', label: 'สรุปเซลล์', icon: 'fa-users' },", "[{ key: 'salessum', label: 'สรุปยอด', icon: 'fa-users' },")
rep("<QSalesSummary entries={quoteLog.entries} roster={(atCfg.cfg && atCfg.cfg.roster) || []} fmtMonth={fmtMonth} />",
    "<QSalesSummary entries={quoteLog.entries} roster={(atCfg.cfg && atCfg.cfg.roster) || []} fmtMonth={fmtMonth} onJump={(o) => { setReportMonth(o.ym || 'all'); setReportSales(o.sales || 'all'); setReportModel(o.fam ? 'fam:' + o.fam : 'all'); setReportKind('all'); setReportQuery(''); setViewMode('report'); window.scrollTo(0, 0); }} />")
rep("                    if (reportModel !== 'all' && e.uiModel !== reportModel) return false;",
    "                    if (reportModel !== 'all' && (String(reportModel).startsWith('fam:') ? qFam(e.uiModel || e.modelKey) !== reportModel.slice(4) : e.uiModel !== reportModel)) return false;")
rep("""                                        <option value="all">ทุกรุ่น</option>
""", """                                        <option value="all">ทุกรุ่น</option>
                                        {String(reportModel).startsWith('fam:') && <option value={reportModel}>{reportModel.slice(4)} (ทุกเกรด)</option>}
""")
_a = s.index('                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">\n                                    <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-4">\n                                        <h3 className="font-bold text-gray-800 text-sm mb-3">แยกตามรุ่น</h3>')
_b = s.index('                                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">', _a)
s = s[:_a] + s[_b:]

# ---------- 9/12: หน้ารายงาน → เปิดใบ → ปุ่ม "ใบจอง" / "ใบสรุป" ออกรูปได้เลย (แชร์ / บันทึก ในหน้าพรีวิว) · ออกซ้ำไม่บันทึกประวัติ ไม่ส่งเข้า AT stock ซ้ำ
rep("const QuoteViewModal = ({ e, onClose, onLoad }) => {", "const QuoteViewModal = ({ e, onClose, onLoad, onMake }) => {")
rep("""                        <div className="px-4 py-3 border-t flex justify-end gap-2"><button type="button" onClick={onLoad}""",
    """                        <div className="px-4 py-3 border-t flex justify-end gap-2 flex-wrap">
                            {onMake && (bd ? <div className="mr-auto flex gap-2">
                                <button type="button" id="qv-make-booking" onClick={() => onMake('booking')} className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold"><i className="fa-solid fa-file-signature mr-1"></i>ใบจอง</button>
                                <button type="button" id="qv-make-sum" onClick={() => onMake('sum')} className="px-3 py-2 rounded-lg bg-amber-500 text-white text-xs font-bold"><i className="fa-solid fa-clipboard-list mr-1"></i>ใบสรุป</button>
                            </div> : <span className="mr-auto self-center text-[11px] text-gray-400">ยังไม่มีใบจอง จึงออกใบจอง / ใบสรุปไม่ได้</span>)}
                            <button type="button" onClick={onLoad}""")
rep("""{viewLog && <QuoteViewModal e={viewLog} onClose={() => setViewLog(null)} onLoad={() => { const x = viewLog; setViewLog(null); if (x && x.data) { handleLoad({ data: x.data }); setViewMode('quotation'); } }} />}""",
    """{viewLog && <QuoteViewModal e={viewLog} onClose={() => setViewLog(null)} onLoad={() => { const x = viewLog; setViewLog(null); if (x && x.data) { handleLoad({ data: x.data }); setViewMode('quotation'); } }}
                        onMake={(which) => { const x = viewLog; if (!x || !x.data || !x.data.bookingData) return; setViewLog(null); setQReprint(true); handleLoad({ data: x.data });
                            const nm = x.data.bookingData.customerName || x.customerName || x.name || 'ลูกค้า';
                            setPendingFileName(nm);
                            setTimeout(() => captureElement(which === 'sum' ? 'sales-summary-card' : 'booking-card', (which === 'sum' ? 'SaleSummary_' : 'Booking_') + nm, 2), 700); }} />}""")
rep("""canCreateSalesSummary={!!bookingData} onSendStock={sendToStock}""", """canCreateSalesSummary={!!bookingData} onSendStock={qReprint ? null : sendToStock}""")
rep("""onClose={() => setShowImagePreview(false)} />}""", """onClose={() => { setShowImagePreview(false); setQReprint(false); }} />}""")
rep("""            const [stockBkId, setStockBkId] = useState(null);""", """            const [stockBkId, setStockBkId] = useState(null);
            const [qReprint, setQReprint] = useState(false);""")

# ---------- 10/12: ใบรายละเอียดการจอง — ชุด DVP แยกเป็นรายการละชิ้น (เช่น "ชุด DVP-03 (...): คิ้วกันสาด + คิ้วบันได + ถาดท้าย" → 3 ข้อ)
rep("        const QuoteViewModal = (", """        const qDvpSplit = (gs) => {
            const out = [];
            (gs || []).forEach(g => {
                const t = String(g || '').trim(); if (!t) return;
                const m = t.match(/^ชุด\\s*DVP[-\\s]?\\d+[^:]*:\\s*(.+)$/i);
                if (m) m[1].split(/\\s*\\+\\s*/).map(x => x.trim()).filter(Boolean).forEach(x => out.push(x)); else out.push(t);
            });
            const n = Math.max(26, out.length + (out.length % 2));
            while (out.length < n) out.push('');
            return out;
        };
        const QuoteViewModal = (""")
_h = s.index('รายการอุปกรณ์ของแถม (FOC Accessory Items)</h3>')
_e = s.index('</h3>', _h); _t = s[_h:_h + 3000]
assert _t.count('{gifts.slice(0, 13).map((g, i) => (') == 1 and _t.count('{gifts.slice(13, 26).map((g, i) => (') == 1 and _t.count('{i+14}.') == 1
_t = _t.replace('{gifts.slice(0, 13).map((g, i) => (', '{(qDvpSplit(gifts)).slice(0, qDvpSplit(gifts).length / 2).map((g, i) => (', 1)
_t = _t.replace('{gifts.slice(13, 26).map((g, i) => (', '{(qDvpSplit(gifts)).slice(qDvpSplit(gifts).length / 2).map((g, i) => (', 1)
_t = _t.replace('<div key={i+13}', '<div key={i+qDvpSplit(gifts).length / 2}', 1).replace('{i+14}.', '{i + 1 + qDvpSplit(gifts).length / 2}.', 1)
s = s[:_h] + _t + s[_h + 3000:]

# ---------- 12/12: ปุ่มจองจาก Lead Bot (Telegram) เปิดเว็บ ?lead=LD-…&name=…&tel=… → ฟอร์มสร้างใบจองใส่ แหล่งที่มา Lead Bot · Lead ID · ชื่อ · เบอร์ ให้แล้ว
rep("        const BookingFormModal = ({ initialData, onConfirm, onClose, isDSP, currentInstallments, extensionInterest }) => {",
    """        // 13/12: the lead is used by the first booking form only, then forgotten (and the URL is cleaned), so a later booking
        // on the same page never starts with the earlier lead's customer
        const QLEAD_BOX = { v: (() => { try { const p = new URLSearchParams(location.search); let id = String(p.get('lead') || '').trim(), name = p.get('name') || '', tel = p.get('tel') || ''; const k = JSON.parse(localStorage.getItem('ath-lead') || 'null'); localStorage.removeItem('ath-lead'); if (!id && k && Date.now() - k.at < 30 * 60e3) { id = String(k.lead || '').trim(); name = k.name; tel = k.tel; } if (p.get('lead')) { ['lead', 'name', 'tel'].forEach(x => p.delete(x)); const q = p.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } return id ? { id, name: String(name || '').trim(), tel: String(tel || '').trim() } : null; } catch (e) { return null; } })() };
        const qTakeLead = () => { const v = QLEAD_BOX.v; QLEAD_BOX.v = null; return v; };
        const BookingFormModal = ({ initialData, onConfirm, onClose, isDSP, currentInstallments, extensionInterest }) => {""")
rep("""                customerName: initialData.customerName || '',
                customerPhone: initialData.customerPhone || '',
                deliveryMonth: '',""", """                customerName: initialData.customerName || (QLEAD && QLEAD.name) || '',
                customerPhone: initialData.customerPhone || (QLEAD && QLEAD.tel) || '',
                deliveryMonth: '',""")
rep("""                source: '',
                leadId: '',
                trade: 'no',""", """                source: QLEAD ? 'Lead Bot — รับเคสผ่าน Telegram' : '',
                leadId: QLEAD ? QLEAD.id : '',
                trade: 'no',""")

# ---------- 13/12: ข้อมูล Lead ใช้กับฟอร์มใบจองแรกเท่านั้น ใบต่อไปเริ่มว่าง
rep("""            const [form, setForm] = useState({
                customerName: initialData.customerName || (QLEAD && QLEAD.name) || '',""", """            const [form, setForm] = useState(() => { const QLEAD = qTakeLead(); return {
                customerName: initialData.customerName || (QLEAD && QLEAD.name) || '',""")
rep("""                dspSelection: 'balloon' 
            });""", """                dspSelection: 'balloon' 
            }; });""")

# 14/12 Margin / FOC: ใบสรุปการขาย กับรายงานใช้ตัวคำนวณเดียวกัน (qFocCalc) · บันทึกรูป/ข้อมูล/ใบจองเก็บ marginTotal / focGift / marginLeft ลงรายงาน
rep("            const quoteSummary = () => ({\n", rd('qfoc.jsx') + """            const qMarginOut = () => {
                try { const f = qFocCalc(); return { marginTotal: Math.round(totalMarginSum) || 0, focGift: Math.round(totalGiftValue) || 0, focUsed: Math.round(f.focUsed) || 0, marginLeft: Math.round(f.left) || 0 }; }
                catch (e) { return {}; }
            };
            const quoteSummary = () => ({
                ...qMarginOut(),
""")
rep("""                                                    <th className="py-2 px-3 text-right font-bold">รวมจ่ายวันรับรถ</th>
                                                    <th className="py-2 px-3"></th>""",
"""                                                    <th className="py-2 px-3 text-right font-bold">รวมจ่ายวันรับรถ</th>
                                                    <th className="py-2 px-3 text-right font-bold">Margin</th>
                                                    <th className="py-2 px-3 text-right font-bold">FOC</th>
                                                    <th className="py-2 px-3"></th>""")
rep("""{formatCurrency(e.totalOnDelivery)}</td>
                                                        <td className="py-2 px-3 text-right whitespace-nowrap">""",
"""{formatCurrency(e.totalOnDelivery)}</td>
                                                        <td className="py-2 px-3 text-right whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>{e.marginTotal === undefined ? <span className="text-gray-300" title="ใบที่บันทึกก่อน 14 ธ.ค. ไม่ได้เก็บ Margin ไว้ · กดเปิดเพื่อดู">–</span> : <><div className="font-bold text-gray-900">{formatCurrency(e.marginTotal)}</div><div className={`text-[10px] ${e.marginLeft < 0 ? 'text-red-600 font-bold' : 'text-gray-400'}`}>คงเหลือ {e.marginLeft < 0 ? '(' + formatCurrency(-e.marginLeft) + ')' : formatCurrency(e.marginLeft)}</div></>}</td>
                                                        <td className="py-2 px-3 text-right whitespace-nowrap font-bold text-red-600" style={{ fontVariantNumeric: 'tabular-nums' }}>{e.focGift === undefined ? <span className="text-gray-300">–</span> : formatCurrency(e.focGift)}</td>
                                                        <td className="py-2 px-3 text-right whitespace-nowrap">""")
rep("'รวมจ่ายวันรับรถ', 'ค่างวด']", "'รวมจ่ายวันรับรถ', 'ค่างวด', 'Margin', 'Margin คงเหลือ', 'FOC']")
rep("                        (e.installments || []).filter(x => x.m).map(x => `${x.t} งวด ${x.m}`).join(' / ')\n                    ].map(esc)",
    "                        (e.installments || []).filter(x => x.m).map(x => `${x.t} งวด ${x.m}`).join(' / '),\n                        e.marginTotal === undefined ? '' : e.marginTotal, e.marginLeft === undefined ? '' : e.marginLeft, e.focGift === undefined ? '' : e.focGift\n                    ].map(esc)")
rep('<table className="w-full text-sm min-w-[880px]">', '<table className="w-full text-sm min-w-[1060px]">')

# 14/12 ปุ่มผู้ดูแล "คำนวณ Margin ย้อนหลัง": เปิดแต่ละใบเข้าเครื่องคิดเลข (ตามแคมเปญ/Margin ในหลังบ้านตอนนี้) แล้วเก็บ Margin/FOC ลงใบเดิม
rep("            const quoteSummary = () => ({\n                ...qMarginOut(),\n", """            const qMarginRef = useRef(null); qMarginRef.current = qMarginOut;
            const qPickRef = useRef(null); qPickRef.current = { uiModel, grade: (grade && grade.name) || '' };
            const [mgFill, setMgFill] = useState(null);
            const mgStop = useRef(false);
            const qBackfillMargin = async () => {
                const W = window.__QWEB; if (!W || !W.quotesNeedMargin || !W.quoteMarginSave) return;
                mgStop.current = false; setMgFill({ i: 0, n: 0, ok: 0, bad: 0, run: true, msg: 'กำลังโหลดรายการ…' });
                let list = [];
                try { list = await W.quotesNeedMargin(); } catch (e) { setMgFill({ i: 0, n: 0, ok: 0, bad: 0, run: false, msg: 'โหลดรายการไม่ได้: ' + (e.message || e) }); return; }
                const keep = collectState(); const sleep = (ms) => new Promise(r => setTimeout(r, ms));
                let ok = 0, bad = 0;
                for (let i = 0; i < list.length; i++) {
                    if (mgStop.current) break;
                    const e = list[i]; setMgFill({ i: i + 1, n: list.length, ok, bad, run: true, msg: '' });
                    try {
                        handleLoad({ data: e.data }); await sleep(650);
                        const want = normalizeUiModelName(e.data.uiModel), cur = qPickRef.current;
                        const gName = (e.data.grade && e.data.grade.name) || '';
                        if (cur.uiModel !== want || (gName && cur.grade !== gName)) { await sleep(500); }
                        const c2 = qPickRef.current;
                        if (c2.uiModel !== want || (gName && c2.grade !== gName)) { await W.quoteMarginSave(e.id, { marginErr: 'รุ่น/เกรดนี้ไม่มีในหลังบ้านแล้ว' }); bad++; continue; }
                        const m = qMarginRef.current();
                        if (m.marginTotal === undefined) { bad++; continue; }
                        await W.quoteMarginSave(e.id, { ...m, marginCalc: 'ย้อนหลัง ' + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) }); ok++;
                    } catch (x) { bad++; }
                }
                handleLoad({ data: keep }); await sleep(500); setViewMode('report');
                setMgFill({ i: list.length, n: list.length, ok, bad, run: false, msg: mgStop.current ? 'หยุดแล้ว กดอีกครั้งเพื่อทำต่อ' : 'เสร็จแล้ว' });
            };
            const quoteSummary = () => ({
                ...qMarginOut(),
""")
rep("""                                <button type="button" onClick={exportReportCsv} disabled={!reportFiltered.length}""",
"""                                {atCfg.isAdmin && window.__QWEB && window.__QWEB.quotesNeedMargin && <button type="button" id="mg-fill" onClick={qBackfillMargin} disabled={mgFill && mgFill.run} className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-bold mr-2 disabled:opacity-40"><i className="fa-solid fa-calculator mr-1"></i>คำนวณ Margin ย้อนหลัง</button>}
                                <button type="button" onClick={exportReportCsv} disabled={!reportFiltered.length}""")
rep("                    {viewLog && <QuoteViewModal", """                    {mgFill && (
                        <div className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4">
                            <div className="bg-white rounded-2xl p-5 w-full max-w-sm text-center space-y-3">
                                <div className="font-bold text-gray-900">คำนวณ Margin / FOC ย้อนหลัง</div>
                                {mgFill.n > 0 && <><div className="h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-red-600" style={{ width: (mgFill.i * 100 / mgFill.n) + '%' }}></div></div>
                                <div id="mg-prog" className="text-sm text-gray-700" style={{ fontVariantNumeric: 'tabular-nums' }}>{mgFill.i} / {mgFill.n} ใบ · สำเร็จ {mgFill.ok}{mgFill.bad ? ` · ข้าม ${mgFill.bad}` : ''}</div></>}
                                {mgFill.msg && <div id="mg-msg" className="text-xs text-gray-500">{mgFill.msg}{!mgFill.run && mgFill.n === 0 && mgFill.msg === 'เสร็จแล้ว' ? ' · ไม่มีใบที่ต้องคำนวณ' : ''}</div>}
                                {mgFill.run ? <><p className="text-[11px] text-gray-400">ระหว่างนี้อย่าปิดหน้าเว็บ หรือพักหน้าจอ · ใช้แคมเปญ / Margin ในหลังบ้านตอนนี้</p><button type="button" onClick={() => { mgStop.current = true; }} className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold">หยุด</button></>
                                    : <button type="button" id="mg-close" onClick={() => setMgFill(null)} className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold">ปิด</button>}
                            </div>
                        </div>
                    )}
                    {viewLog && <QuoteViewModal""")
rep('<span className="text-gray-300" title="ใบที่บันทึกก่อน 14 ธ.ค. ไม่ได้เก็บ Margin ไว้ · กดเปิดเพื่อดู">–</span> : <><div className="font-bold text-gray-900">{formatCurrency(e.marginTotal)}</div>',
    '<span className="text-gray-300" title={e.marginErr || "ใบที่บันทึกก่อน 14 ธ.ค. ไม่ได้เก็บ Margin ไว้ · กดเปิดเพื่อดู"}>–</span> : <><div className="font-bold text-gray-900" title={e.marginCalc ? "คำนวณ" + e.marginCalc + " ตามแคมเปญ/Margin ในหลังบ้านวันนั้น" : ""}>{formatCurrency(e.marginTotal)}{e.marginCalc ? <sup className="text-gray-400">*</sup> : null}</div>')

# 14/12 รายงานบนมือถือ: บรรทัด Margin · FOC · คงเหลือ ใต้เงื่อนไขการขาย (ตัวเล็ก หนา)
rep("parseFloat(Number(e.downPct).toFixed(2))}%` : ''}</div></div>",
    "parseFloat(Number(e.downPct).toFixed(2))}%` : ''}</div>{e.marginTotal !== undefined && <div className=\"mt-0.5 font-bold text-gray-800\" style={{ fontVariantNumeric: 'tabular-nums' }}>Margin {formatCurrency(e.marginTotal)}{e.marginCalc ? '*' : ''} · <span className=\"text-red-600\">FOC {formatCurrency(e.focGift || 0)}</span> · <span className={e.marginLeft < 0 ? 'text-red-600' : 'text-emerald-700'}>คงเหลือ {e.marginLeft < 0 ? '(' + formatCurrency(-e.marginLeft) + ')' : formatCurrency(e.marginLeft)}</span></div>}</div>")
