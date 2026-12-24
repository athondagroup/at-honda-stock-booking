# exec'd at the end of patch.py (after dec26.py) · 24/12/2569
# Accord e:HEV RS: colour codes ending in X (LUX / MTX / UBX / CBX / PMX) = white interior (ภายในสีขาว), same price as
# LUS / MTG / UBG / CBL / PMW. Shown as its own grade so the quotation says it, and the booking / stock get the X code.
rep("        const BALLOON_RATE_CITY = { 48: 0.45, 60: 0.40, 84: 0.25 };\n", """        // 24/12 Accord e:HEV RS ภายในสีขาว (รหัสสีลงท้าย X)
        (() => {
            const RS = "e:HEV RS (New Price)", W = "e:HEV RS ภายในสีขาว (New Price)", g = (GRADES_DATA["Accord eHEV"] || []).find(x => x.name === RS);
            if (!g) return;
            GRADES_DATA["Accord eHEV"].splice(GRADES_DATA["Accord eHEV"].indexOf(g) + 1, 0, { name: W, price: g.price });
            (MODEL_COLORS["Accord eHEV"] || []).forEach(c => { if ((c.grades || []).includes(RS)) { c.grades = [...c.grades, W]; if (c.priceByGrade && RS in c.priceByGrade) c.priceByGrade = { ...c.priceByGrade, [W]: c.priceByGrade[RS] }; } });
        })();
        const BALLOON_RATE_CITY = { 48: 0.45, 60: 0.40, 84: 0.25 };
""")
rep("        // ชื่อสีในใบเสนอราคา → รหัสสีในใบราคา Honda\n", """        AT_PRICE_MAP["Accord eHEV"]["e:HEV RS ภายในสีขาว (New Price)"] = ['ACCORD e:HEV', 'e:HEV RS', 2026, 'cur'];
        // ชื่อสีในใบเสนอราคา → รหัสสีในใบราคา Honda
""")
rep("            const code = /ภายใน.*(แพลทินัม|เทาเบจ)|platinum interior/i.test(gradeName || '') ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[c0] || c0) : c0;",
    "            const code = /ภายใน.*(แพลทินัม|เทาเบจ)|platinum interior/i.test(gradeName || '') ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[c0] || c0) : /ภายในสีขาว/.test(gradeName || '') ? ({ LUS: 'LUX', MTG: 'MTX', UBG: 'UBX', CBL: 'CBX', PMW: 'PMX' }[c0] || c0) : c0;")
rep("cx = /ภายใน.*(แพลทินัม|เทาเบจ)/.test(g.name) ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[cc] || cc) : cc,",
    "cx = /ภายใน.*(แพลทินัม|เทาเบจ)/.test(g.name) ? ({ CBL: 'CBX', MTG: 'MTX', PMW: 'PMX' }[cc] || cc) : /ภายในสีขาว/.test(g.name) ? ({ LUS: 'LUX', MTG: 'MTX', UBG: 'UBX', CBL: 'CBX', PMW: 'PMX' }[cc] || cc) : cc,")
