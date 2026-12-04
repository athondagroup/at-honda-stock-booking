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
