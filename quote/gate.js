// AT Honda Sale Calculator (ใบเสนอราคา) on the website: the same sign-in as the AT stock web (Supabase Auth +
// table public.members), and an adapter so the page's window.claude.use(name) calls are answered by Supabase:
//   db        → table public.docs (config → col "qcfg", quotes → "quotes", staffreq → "qreq"), live by Realtime
//   user      → the signed-in member (executives = ผู้ดูแลระบบ of the quote page)
//   downloads → an ordinary browser download
//   mcp       → Edge Function "gsheet" (reads the campaign Google Sheet with the company service account)
(function () {
  'use strict';
  // 12/12: a Lead Bot link (?lead=…&name=…&tel=…) survives a sign-in redirect (the e-mail link / Google come back without the query)
  try { const p = new URLSearchParams(location.search); if (p.get('lead')) localStorage.setItem('ath-lead', JSON.stringify({ lead: p.get('lead'), name: p.get('name') || '', tel: p.get('tel') || '', at: Date.now() })); } catch (e) { /* ignore */ }
  const CFG = window.AT_CONFIG;
  const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  const gate = document.getElementById('gate');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STOCK_URL = new URL('../', location.href).href;

  function screen(html) { gate.hidden = false; gate.innerHTML = `<div class="gate-card"><div class="gate-brand">AT Honda</div><div class="gate-sub">ใบเสนอราคา · Sale Calculator</div>${html}</div>`; }
  let googleOn = null;
  async function googleEnabled() {
    if (googleOn !== null) return googleOn;
    try { const r = await fetch(CFG.url + '/auth/v1/settings', { headers: { apikey: CFG.key } }); const j = await r.json(); googleOn = !!(j && j.external && j.external.google); } catch (e) { googleOn = false; }
    return googleOn;
  }
  async function showLogin(msg) {
    const g = await googleEnabled(), last = localStorage.getItem('ath-email') || '';
    screen(`${msg ? `<p class="gate-msg">${msg}</p>` : ''}
      <form id="g-pass" class="gate-col">
        <input id="g-email" type="email" required placeholder="อีเมลที่ลงทะเบียนไว้" autocomplete="username" value="${esc(last)}">
        <input id="g-pw" type="password" placeholder="รหัสผ่าน" autocomplete="current-password">
        <button class="gate-btn">เข้าสู่ระบบ</button>
      </form>
      <div class="gate-or">ครั้งแรก หรือลืมรหัสผ่าน</div>
      <button class="gate-btn gate-ghost gate-wide" id="g-link">ส่งลิงก์เข้าระบบไปที่อีเมล</button>
      <p class="gate-note">ใช้อีเมลและรหัสผ่านเดียวกับเว็บ AT stock · กดลิงก์ในอีเมลแล้วระบบให้ตั้งรหัสผ่าน · ใช้อีเมลที่ผู้ดูแลระบบเพิ่มไว้แล้วเท่านั้น</p>
      ${g ? '<div class="gate-or">หรือ</div><button class="gate-btn gate-google" id="g-google">เข้าสู่ระบบด้วย Google</button>' : ''}`);
    const back = location.origin + location.pathname;
    const emailOf = () => document.getElementById('g-email').value.trim().toLowerCase();
    if (g) document.getElementById('g-google').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
      if (error) showLogin(`เข้าสู่ระบบด้วย Google ไม่ได้: ${esc(error.message)}`);
    };
    document.getElementById('g-pass').onsubmit = async ev => {
      ev.preventDefault();
      const email = emailOf(), password = document.getElementById('g-pw').value;
      if (!password) { showLogin('ใส่รหัสผ่าน หรือกด "ส่งลิงก์เข้าระบบไปที่อีเมล" ถ้ายังไม่เคยตั้ง'); return; }
      localStorage.setItem('ath-email', email);
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { showLogin(/invalid/i.test(error.message) ? 'อีเมลหรือรหัสผ่านไม่ถูก ถ้ายังไม่เคยตั้งรหัสผ่าน หรือลืม กดส่งลิงก์เข้าระบบ' : `เข้าระบบไม่ได้: ${esc(error.message)}`); return; }
      boot();
    };
    document.getElementById('g-link').onclick = async () => {
      const email = emailOf();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showLogin('ใส่อีเมลก่อน แล้วกดส่งลิงก์'); return; }
      localStorage.setItem('ath-email', email);
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back, shouldCreateUser: true } });
      showLogin(error ? `ส่งลิงก์ไม่ได้: ${esc(error.message)}` : `ส่งลิงก์ไปที่ ${esc(email)} แล้ว เปิดอีเมลแล้วกดลิงก์เพื่อเข้าระบบ`);
    };
  }
  function showSetPass(email, done, msg) {
    screen(`<p class="gate-msg">${msg || `ตั้งรหัสผ่านสำหรับ <b>${esc(email)}</b> ใช้ได้ทั้งเว็บใบเสนอราคาและเว็บ AT stock`}</p>
      <form id="g-set" class="gate-col">
        <input type="email" value="${esc(email)}" autocomplete="username" readonly hidden>
        <input id="g-p1" type="password" required minlength="6" placeholder="รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)" autocomplete="new-password">
        <input id="g-p2" type="password" required minlength="6" placeholder="พิมพ์รหัสผ่านอีกครั้ง" autocomplete="new-password">
        <button class="gate-btn">บันทึกรหัสผ่าน</button>
      </form>
      <button class="gate-btn gate-ghost gate-wide" id="g-skip" style="margin-top:10px">ข้ามไปก่อน</button>`);
    document.getElementById('g-skip').onclick = () => { localStorage.setItem('ath-pw-skip', email); done(); };
    document.getElementById('g-set').onsubmit = async ev => {
      ev.preventDefault();
      const p1 = document.getElementById('g-p1').value, p2 = document.getElementById('g-p2').value;
      if (p1.length < 6) { showSetPass(email, done, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัว'); return; }
      if (p1 !== p2) { showSetPass(email, done, 'รหัสผ่าน 2 ช่องไม่ตรงกัน ลองใหม่'); return; }
      const { error } = await sb.auth.updateUser({ password: p1, data: { pw_set: true } });
      if (error) { showSetPass(email, done, `ตั้งรหัสผ่านไม่ได้: ${esc(error.message)}`); return; }
      localStorage.setItem('ath-email', email);
      done();
    };
  }
  function showSalesOff(email, name, left) {
    screen(`<p class="gate-msg">${left ? `<b>${esc(name)}</b> ลาออกแล้วในรายชื่อเซลล์` : name ? `ไม่พบชื่อ <b>${esc(name)}</b> ในรายชื่อเซลล์` : `อีเมล <b>${esc(email)}</b> ยังไม่ได้เลือกชื่อเซลล์`}</p><p class="gate-note">ใบเสนอราคาใช้ได้เฉพาะเซลล์ที่ยังใช้งานในรายชื่อเซลล์ของเว็บ AT stock · แจ้งผู้ดูแลระบบ</p>
      <div class="gate-row"><button class="gate-btn" id="g-retry">ลองอีกครั้ง</button><button class="gate-btn gate-ghost" id="g-out">ใช้อีเมลอื่น</button></div>`);
    document.getElementById('g-retry').onclick = () => location.reload();
    document.getElementById('g-out').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  }
  function showWaiting(email) {
    screen(`<p class="gate-msg">อีเมล <b>${esc(email)}</b> ยังไม่มีสิทธิ์ใช้งาน</p><p class="gate-note">แจ้งผู้ดูแลระบบให้เพิ่มอีเมลนี้ที่เว็บ AT stock (หลังบ้าน → ผู้ใช้งานเว็บ) แล้วกดเข้าใหม่</p>
      <div class="gate-row"><button class="gate-btn" id="g-retry">ลองอีกครั้ง</button><button class="gate-btn gate-ghost" id="g-out">ใช้อีเมลอื่น</button></div>`);
    document.getElementById('g-retry').onclick = () => location.reload();
    document.getElementById('g-out').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  }

  // ---- db: the page's collection names → rows of public.docs
  // atref = หลังบ้านของเว็บ AT stock (อ่านอย่างเดียว เฉพาะตารางที่ใบเสนอราคาใช้ ไม่โหลดประวัติการแก้)
  const COL = { config: 'qcfg', quotes: 'quotes', staffreq: 'qreq', atref: 'ref', profiles: 'qprof' };
  const REF_IDS = ['campaigns', 'margins', 'privileges', 'fees', 'foc', 'catalog', 'gifts', 'sales', 'avail'];
  const REF_FIELDS = 'id,list:data->list,at:data->at,rows:data->rows,prices:data->prices,price_issue:data->price_issue,specs:data->specs,reg:data->reg,ins:data->ins,month:data->month,cols:data->cols,src:data->src,quote:data->quote';
  const colOf = name => { const c = COL[name]; if (!c) throw Object.assign(new Error('collection ' + name), { code: 'invalid_argument' }); return c; };
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  const err = (e, code) => Object.assign(new Error(e && e.message || code), { code: code || (e && /row-level security|permission|violates/i.test(e.message || '') ? 'not_granted' : /too large|payload/i.test(e && e.message || '') ? 'invalid_argument' : 'unavailable') });
  const subs = {}; // col -> [listener]
  let channel = null;
  // ref: only the AT stock tables this page uses, only the fields it reads (no edit history)
  const SYNC_KEY = 'q', SYNC_SELECT = col => col === 'ref' ? REF_FIELDS + ',updated_at' : 'id,data,updated_at';
  const SYNC_FILTER = (col, q) => col === 'ref' ? q.in('id', REF_IDS) : q;
  const SYNC_SHAPE = (col, r) => { if (col !== 'ref') return r.data; const d = {}; Object.keys(r).forEach(k => { if (k !== 'id' && k !== 'updated_at' && r[k] !== null && r[k] !== undefined) d[k] = r[k]; }); return d; };
  const SYNC_RESET = (col, m) => (subs[col] || []).forEach(s => s.reset(m));
  // ---- 08/12: ประหยัด egress ของ Supabase (Free plan 5 GB/เดือน เกินเพราะทุกครั้งที่กลับมาที่แท็บ หรือ Realtime หลุด
  // หน้าเว็บโหลดทุก collection ใหม่ทั้งก้อน เช่น quotes 3 MB+ ~1,700 ครั้ง/วัน)
  // ตอนนี้: เก็บสำเนาไว้ในเครื่อง (IndexedDB แยกตามผู้ใช้) แล้วถามเฉพาะแถวที่ updated_at ใหม่กว่าที่เคยเห็น + แถวที่ถูกลบ (docs_gone)
  // โหลดเต็มครั้งแรก ทุก 7 วัน หรือเมื่อถามแบบเฉพาะที่เปลี่ยนไม่ได้ · ผลที่แอปเห็นเหมือนเดิม (ส่งให้แอปหลังได้ข้อมูลล่าสุดแล้วเท่านั้น)
  // 16/12: ยังเกิน เพราะ (1) ทุกรอบส่งแถวในช่วง 5 นาทีสุดท้ายซ้ำทั้งก้อน (ids ~220 KB × ~200 รอบ/วัน)
  // (2) ถามไม่สำเร็จครั้งเดียวก็โหลดใหม่ทั้งก้อน (3) โหลดเต็มทุก 7 วัน · ตอนนี้: ถามแค่ id + เวลาแก้ในช่วงนั้นก่อน
  // แล้วดึงเฉพาะแถวที่ใหม่กว่าสำเนาในเครื่องจริง ๆ · ถามไม่สำเร็จ = ใช้สำเนาเดิม ลองใหม่รอบหน้า · โหลดเต็มทุก 30 วัน
  const SYNC_OVERLAP = 5 * 60e3, FULL_EVERY = 30 * 864e5;
  let UID = '', chanBroken = false;
  const idb = (() => {
    let p = null;
    const open = () => p || (p = new Promise((ok, bad) => {
      if (typeof indexedDB === 'undefined') { bad(new Error('no idb')); return; }
      const r = indexedDB.open('ath-docs', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('c');
      r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); r.onblocked = () => bad(new Error('blocked'));
    }));
    const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, bad) => { const t = d.transaction('c', mode), r = fn(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => bad(t.error); }); };
    return {
      get: k => tx('readonly', s => s.get(k)).catch(() => null),
      put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null),
      clear: () => tx('readwrite', s => s.clear()).catch(() => null)
    };
  })();
  const msOf = t => { const n = Date.parse(t || ''); return isNaN(n) ? 0 : n; };
  const store = {}; // col -> { map: id → data, at: id → updated_at (ms), wm, full, run }
  const stOf = col => store[col] || (store[col] = { map: null, at: new Map(), wm: 0, full: 0, last: 0, run: null, saveT: null });
  async function fetchRows(col, since, sel) {
    const out = []; let from = 0;
    for (;;) {
      let q = sb.from('docs').select(sel || SYNC_SELECT(col)).eq('col', col);
      q = SYNC_FILTER(col, q);
      if (since) q = q.gte('updated_at', since);
      const { data, error } = await q.order('id').range(from, from + 999);
      if (error) throw err(error);
      out.push(...data);
      if (data.length < 1000) return out;
      from += 1000;
    }
  }
  // whole rows for these ids only (100 to a request so the address stays short)
  async function fetchByIds(col, ids) {
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await SYNC_FILTER(col, sb.from('docs').select(SYNC_SELECT(col)).eq('col', col)).in('id', ids.slice(i, i + 100));
      if (error) throw err(error);
      out.push(...data);
    }
    return out;
  }
  async function fetchGone(col, since) {
    const { data, error } = await sb.from('docs_gone').select('id').eq('col', col).gte('at', since);
    if (error) throw err(error);
    return data;
  }
  function saveSoon(col) {
    const st = stOf(col); if (!UID || st.saveT) return;
    st.saveT = setTimeout(() => {
      st.saveT = null; if (!st.map) return;
      idb.put(SYNC_KEY + '|' + UID + '|' + col, { v: 1, wm: st.wm, full: st.full, rows: [...st.map].map(([id, d]) => [id, d, st.at.get(id) || 0]) });
    }, 4000);
  }
  // a row from Realtime / one-row refresh: keep the shared copy up to date (never older than what we have)
  function keepRow(col, id, data, t) {
    const st = stOf(col); if (!st.map) return;
    const ms = msOf(t);
    if (data === undefined) { st.map.delete(id); st.at.delete(id); }
    else { if (ms && ms < (st.at.get(id) || 0)) return; st.map.set(id, data); if (ms) st.at.set(id, ms); }
    saveSoon(col);
  }
  async function fullLoad(st, col) {
    const rows = await fetchRows(col, '');
    const m = new Map(), at = new Map(); let wm = 0;
    rows.forEach(r => { const ms = msOf(r.updated_at); m.set(r.id, SYNC_SHAPE(col, r)); at.set(r.id, ms); if (ms > wm) wm = ms; });
    st.map = m; st.at = at; st.wm = wm; st.full = Date.now();
  }
  // brings store[col] up to date; { map, changed } — changed = something differs from what the page already had
  function syncCol(col) {
    const st = stOf(col);
    if (st.run) return st.run;
    if (st.map && !chanBroken && Date.now() - st.last < 10e3) return Promise.resolve({ map: st.map, changed: false });
    st.run = (async () => {
      let changed = false;
      if (!st.map && UID) {
        const c = await idb.get(SYNC_KEY + '|' + UID + '|' + col);
        if (c && c.v === 1 && Array.isArray(c.rows) && Date.now() - c.full < FULL_EVERY) {
          st.map = new Map(c.rows.map(r => [r[0], r[1]])); st.at = new Map(c.rows.map(r => [r[0], r[2]])); st.wm = c.wm || 0; st.full = c.full; changed = true;
        }
      }
      if (!st.map || !st.wm || Date.now() - st.full >= FULL_EVERY) { await fullLoad(st, col); changed = true; }
      else {
        const since = new Date(st.wm - SYNC_OVERLAP).toISOString();
        let rows, gone;
        try {
          let heads;
          [heads, gone] = await Promise.all([fetchRows(col, since, 'id,updated_at'), fetchGone(col, since)]);
          const need = heads.filter(r => !st.map.has(r.id) || msOf(r.updated_at) > (st.at.get(r.id) || 0)).map(r => r.id);
          rows = need.length ? await fetchByIds(col, need) : [];
        }
        catch (e) { return { map: st.map, changed }; } // keep the local copy; the next round (tab back, online, Realtime) asks again
        const live = new Set(rows.map(r => r.id));
        gone.forEach(g => { if (!live.has(g.id) && st.map.has(g.id)) { st.map.delete(g.id); st.at.delete(g.id); changed = true; } });
        rows.forEach(r => {
          const ms = msOf(r.updated_at);
          if (ms > st.wm) st.wm = ms;
          if (st.map.has(r.id) && ms <= (st.at.get(r.id) || 0)) return;
          st.map.set(r.id, SYNC_SHAPE(col, r)); st.at.set(r.id, ms); changed = true;
        });
      }
      st.last = Date.now();
      if (changed) saveSoon(col);
      return { map: st.map, changed };
    })();
    st.run.then(() => { st.run = null; }, () => { st.run = null; });
    return st.run;
  }
  async function loadCol(col) { const r = await syncCol(col); return new Map(r.map); }
  // all open collections, only what changed; several calls close together share one round
  let syncing = null, lastSync = 0, retryT = null;
  function syncAll(minGap) {
    if (syncing) return syncing;
    if (minGap && Date.now() - lastSync < minGap) return Promise.resolve();
    lastSync = Date.now();
    syncing = Promise.all(Object.keys(subs).filter(c => (subs[c] || []).length).map(async col => {
      try { const r = await syncCol(col); if (r.changed) SYNC_RESET(col, r.map); } catch (e) { /* next time */ }
    })).then(() => { syncing = null; }, () => { syncing = null; });
    return syncing;
  }
  function onChanStatus(stt) {
    if (paused) return;
    if (stt === 'CHANNEL_ERROR' || stt === 'TIMED_OUT' || stt === 'CLOSED') {
      chanBroken = true;
      if (!retryT) retryT = setTimeout(() => { retryT = null; syncAll(30e3); }, 3000);
    } else if (stt === 'SUBSCRIBED' && chanBroken) { chanBroken = false; syncAll(0); } // back online: pick up what was missed
  }
  // 25/12: ลด Realtime egress: (1) รับเฉพาะ collection ที่หน้านี้ฟังอยู่ (filter col=in.(...))
  // (2) แท็บถูกซ่อนเกิน 2 นาที = ปิด Realtime ไว้ก่อน กลับมาที่แท็บ = ต่อใหม่ แล้วดึงเฉพาะแถวที่เปลี่ยน (แถวที่ถูกแก้หลายรอบระหว่างนั้นโหลดครั้งเดียว)
  let paused = false, hideT = null, chanCols = '', chanT = null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!hideT) hideT = setTimeout(() => {
        hideT = null;
        if (document.visibilityState !== 'hidden' || !channel) return;
        paused = true; const old = channel; channel = null; chanCols = ''; sb.removeChannel(old);
      }, 2 * 60e3);
      return;
    }
    clearTimeout(hideT); hideT = null;
    if (paused) { paused = false; chanBroken = true; ensureChannel(); } // SUBSCRIBED → syncAll(0) picks up what was missed
    syncAll(3000);
  });
  window.addEventListener('online', () => syncAll(3000));
  async function refreshOne(col, id) {
    const { data, error } = await sb.from('docs').select('data,updated_at').eq('col', col).eq('id', id).maybeSingle();
    if (error) return;
    if (col !== 'ref' || REF_IDS.includes(id)) keepRow(col, id, data ? data.data : undefined, data && data.updated_at);
    (subs[col] || []).forEach(s => s.put(id, data ? data.data : undefined));
  }
  function ensureChannel() {
    clearTimeout(chanT);
    chanT = setTimeout(() => {
      if (paused) return;
      const cols = Object.keys(subs).filter(c => (subs[c] || []).length).sort().join(',');
      if (!cols || (channel && cols === chanCols)) return;
      if (channel) { const old = channel; channel = null; sb.removeChannel(old); }
      chanCols = cols;
      const ch = sb.channel('quote-' + Date.now()).on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: `col=in.(${cols})` }, onRow);
      channel = ch;
      ch.subscribe(stt => { if (ch === channel) onChanStatus(stt); });
    }, 300);
  }
  function onRow(p) {
      const row = p.new && p.new.col ? p.new : p.old; if (!row || !row.col) return;
      const mine = row.col !== 'ref' || REF_IDS.includes(row.id);
      if (p.eventType === 'DELETE') { if (mine) keepRow(row.col, row.id, undefined); (subs[row.col] || []).forEach(s => s.put(row.id, undefined)); return; }
      if (!subs[row.col]) return;
      if (p.new && p.new.data) { if (mine) keepRow(row.col, row.id, p.new.data, p.new.updated_at); (subs[row.col] || []).forEach(s => s.put(row.id, p.new.data)); }
      else refreshOne(row.col, row.id);
  }
  const snapOf = (id, d) => ({ id, exists: d !== undefined, data: () => d });
  function listen(col, onChange, onErr) {
    const map = new Map();
    const s = { put(id, d) { if (col === 'ref' && !REF_IDS.includes(id)) return; if (d === undefined) map.delete(id); else map.set(id, d); onChange(map); }, reset(m) { map.clear(); m.forEach((v, k) => map.set(k, v)); onChange(map); } };
    (subs[col] ||= []).push(s);
    ensureChannel();
    loadCol(col).then(m => s.reset(m)).catch(e => onErr && onErr(e));
    return () => { subs[col] = (subs[col] || []).filter(x => x !== s); };
  }
  function query(col, order, lim) {
    const q = {
      orderBy(field, dir) { return query(col, { field, dir: dir === 'desc' ? -1 : 1 }, lim); },
      limit(n) { return query(col, order, n); },
      onSnapshot(cb, onErr) {
        return listen(col, map => {
          let docs = [...map].map(([id, d]) => snapOf(id, d));
          if (order) docs.sort((a, b) => { const x = a.data()[order.field], y = b.data()[order.field]; return (x > y ? 1 : x < y ? -1 : 0) * order.dir; });
          if (lim) docs = docs.slice(0, lim);
          cb({ docs, size: docs.length, empty: !docs.length });
        }, onErr);
      },
      async get() { const m = await loadCol(col); return { docs: [...m].map(([id, d]) => snapOf(id, d)) }; }
    };
    return q;
  }
  const db = {
    collection(name) {
      const col = colOf(name);
      return Object.assign(query(col, null, 0), {
        doc(id) {
          id = id || hex(10);
          return {
            id,
            async set(body) { if (col === 'ref' && id !== 'gifts') throw Object.assign(new Error('read only'), { code: 'not_granted' }); const { error } = await sb.from('docs').upsert({ col, id, data: JSON.parse(JSON.stringify(body)) }); if (error) throw err(error); },
            async update(body) { const cur = await this.get(); await this.set({ ...(cur.data() || {}), ...body }); },
            async delete() { const { data, error } = await sb.from('docs').delete().eq('col', col).eq('id', id).select('id'); if (error) throw err(error); if (!data || !data.length) throw err({ message: 'ไม่มีสิทธิ์ลบรายการนี้' }, 'not_granted'); },
            async get() { const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw err(error); return snapOf(id, data ? data.data : undefined); },
            onSnapshot(cb, onErr) { return listen(col, map => cb(snapOf(id, map.get(id))), onErr); }
          };
        },
        async add(body) { const r = this.doc(); await r.set(body); return r; }
      });
    }
  };

  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return { status: 'saved' };
    }
  };

  // Google Sheet through the Edge Function "gsheet" (company service account), same call shape as the claude.ai connector
  const mcp = {
    async callTool(server, tool, input) {
      const { data, error } = await sb.functions.invoke('gsheet', { body: { tool, ...input } });
      if (error) {
        let info = {}; try { info = (error.context && typeof error.context.json === 'function') ? await error.context.json() : {}; } catch (e) { info = {}; }
        throw Object.assign(new Error(info.message || 'ชีตตอบกลับผิดพลาด'), { code: 'tool_error', status: info.status || null });
      }
      return { content: [], payload: data };
    }
  };

  async function toJpeg(blob, max = 1800, q = 0.85) {
    if (!blob || blob.type !== 'image/png') return blob;
    try {
      const bm = await createImageBitmap(blob), s = Math.min(1, max / Math.max(bm.width, bm.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * s); cv.height = Math.round(bm.height * s);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0, cv.width, cv.height);
      const out = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
      return out && out.size < blob.size ? out : blob;
    } catch (e) { return blob; }
  }
  async function start(session, m) {
    gate.hidden = true; gate.innerHTML = '';
    UID = session.user.id;
    const email = session.user.email.toLowerCase(), isExec = m.role === 'exec';
    const me = { id: session.user.id, name: m.name || email, email, isOwner: isExec, canEdit: isExec };
    window.__QWEB = { email, role: m.role, branch: m.branch || '', salesName: m.sales_name || '', name: m.name || '', logout: async () => { await idb.clear(); try { await caches.delete('at-honda-assets-v1'); } catch (e) { /* no cache api */ } await sb.auth.signOut(); location.reload(); },
      // ใบจอง → เว็บ AT stock: รูปใบจองเก็บใน Storage เดียวกัน · สถานะใบจองที่ลงจากใบเสนอราคา (เลขที่ / ยกเลิก)
      // 25/12: ลด Storage egress: รูปใบจอง PNG (เฉลี่ย ~770 KB) แปลงเป็น JPEG ก่อนเก็บ (ใช้ไฟล์เดิมถ้าแปลงไม่ได้หรือไม่เล็กลง)
      uploadImage: async blob => { const id = hex(16), b = await toJpeg(blob); const { error } = await sb.storage.from('assets').upload(id, b, { contentType: b.type || 'image/png', upsert: false, cacheControl: '31536000' }); if (error) throw err(error); return id; },
      bookingsFor: async ids => {
        const { data, error } = await sb.from('docs').select('id,q:data->>quote_id,no:data->>booking_no,rc:data->>receipt_no,st:data->>status').eq('col', 'bookings').in('data->>quote_id', ids);
        if (error) throw err(error);
        const out = {}; (data || []).forEach(r => { if (r.q && (!out[r.q] || r.st !== 'cancelled')) out[r.q] = { id: r.id, no: r.no || '', receipt: r.rc || '', cancelled: r.st === 'cancelled' }; }); return out;
      },
      // สรุปยอด (ผู้ดูแล): ใบจองในเว็บ AT stock ตั้งแต่วันที่ + ชื่อลูกค้า เงื่อนไข ทางเลือก Margin FOC สำหรับรายการใบจอง (ไม่ดึงเบอร์โทร)
      bookingsSince: async from => {
        const { data, error } = await sb.from('docs').select('id,sales:data->>sales,br:data->>br,model:data->>model,grade:data->>grade,color:data->>color,bd:data->>booking_date,at:data->>created_at,st:data->>status,q:data->>quote_id,no:data->>booking_no,cust:data->>customer,buy:data->>purchase,fin:data->>finance,disc:data->>discount,foc:data->>foc_total,camp:data->deal->>campaign,mg:data->deal->>margin,rate:data->deal->>rate,term:data->deal->>term').eq('col', 'bookings').gte('data->>created_at', from).limit(5000);
        if (error) throw err(error); return data || [];
      },
      // 14/12 คำนวณ Margin / FOC ย้อนหลัง (ผู้ดูแล): ใบที่ยังไม่มี marginTotal · บันทึกเฉพาะช่อง Margin/FOC ลงใบเดิม
      quotesNeedMargin: async () => {
        const out = [];
        for (let from = 0; ; from += 500) {
          const { data, error } = await sb.from('docs').select('id,data').eq('col', 'quotes').in('data->>kind', ['image', 'saved', 'booking']).is('data->>marginTotal', null).is('data->>marginErr', null).not('data->data', 'is', null).order('id').range(from, from + 499);
          if (error) throw err(error); out.push(...(data || [])); if (!data || data.length < 500) break;
        }
        return out.map(r => ({ id: r.id, ...r.data }));
      },
      quoteMarginSave: async (id, fields) => {
        const { data, error } = await sb.from('docs').select('data').eq('col', 'quotes').eq('id', id).maybeSingle();
        if (error) throw err(error); if (!data || !data.data) return false;
        const { error: e2 } = await sb.from('docs').update({ data: { ...data.data, ...fields } }).eq('col', 'quotes').eq('id', id);
        if (e2) throw err(e2); return true;
      },
      members: async () => { const { data, error } = await sb.from('members').select('email,name,role,branch,sales_name,active'); if (error) throw err(error); return data || []; } };
    const user = { async me() { return me; }, async id() { return me.id; }, isOwner: () => isExec, canEdit: () => isExec };
    const caps = { db, user, downloads, mcp };
    window.claude = { use: async n => caps[n] || null };
    window.__startApp();
  }

  // ---- 10/12: แท็บที่เปิดค้างไว้ไม่รู้ว่ามีโค้ดใหม่ (โค้ดเก่าโหลดข้อมูลทั้งก้อนซ้ำจน egress เกิน) — เช็ก version.json
  // ทุก 5 นาที / ตอนกลับมาที่แท็บ / 15 วินาทีหลังเปิด ถ้าไม่ตรงขึ้นแถบ "มีเว็บเวอร์ชันใหม่" + ปุ่มอัปเดตเลย (เหมือนเว็บ AT stock)
  // ไม่รีเฟรชเองโดยไม่ถาม เพราะใบเสนอราคาที่กรอกค้างอยู่จะหาย
  function updCheck() {
    if (!window.__QBUILD || typeof fetch !== 'function' || document.getElementById('upd-bar')) return;
    fetch('version.json?ts=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.v || j.v === window.__QBUILD || document.getElementById('upd-bar')) return;
      const d = document.createElement('div'); d.id = 'upd-bar';
      d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9999;background:#17181c;color:#fff;border-radius:12px;padding:12px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:520px;margin:0 auto;font-size:15px';
      d.innerHTML = '<span style="flex:1">มีเว็บเวอร์ชันใหม่</span><button type="button" style="background:#c8102e;color:#fff;border:0;border-radius:8px;padding:10px 14px;font:inherit;font-weight:600;cursor:pointer">อัปเดตเลย</button>';
      // 15/12: โหลดหน้าใหม่จากเซิร์ฟเวอร์ ไม่ใช้สำเนาในเครื่อง (GitHub เก็บหน้าไว้ ~10 นาที กดแล้วเคยได้ตัวเก่า)
      d.querySelector('button').onclick = (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'กำลังอัปเดต…';
        const go = () => { try { location.reload(); } catch (e) { /* ignore */ } };
        Promise.all(['./', 'index.html', 'gate.js', 'version.json'].map(u => fetch(u, { cache: 'reload' }).catch(() => null))).then(go, go);
        setTimeout(go, 4000);
      };
      document.body.appendChild(d);
    }).catch(() => null);
  }
  if (window.__QBUILD) {
    setInterval(updCheck, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(); });
    setTimeout(updCheck, 15000);
  }

  async function boot() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const q = new URLSearchParams(location.hash.slice(1) || location.search.slice(1)), e = q.get('error_description') || q.get('error');
      if (e || q.get('code')) history.replaceState(null, '', location.pathname);
      showLogin(e ? `ลิงก์เข้าระบบใช้ไม่ได้ (${esc(e)}) ลิงก์ใช้ได้ครั้งเดียวและหมดอายุใน 1 ชั่วโมง กดส่งลิงก์ใหม่ หรือเข้าด้วยรหัสผ่าน` : q.get('code') ? 'ลิงก์นี้ต้องเปิดในเบราว์เซอร์เดียวกับที่กดส่งลิงก์ กดส่งลิงก์ใหม่อีกครั้ง' : '');
      return;
    }
    // ยิงพร้อมกัน (เน็ตช้าจะไม่ต้องรอทีละรอบ)
    const [, mr, rr] = await Promise.all([
      sb.rpc('claim_member').then(x => x, () => null),
      sb.from('members').select('*').eq('email', session.user.email.toLowerCase()).maybeSingle(),
      sb.from('docs').select('list:data->list').eq('col', 'ref').eq('id', 'sales').maybeSingle().then(x => x, () => null)]);
    const m = mr && mr.data;
    if (!m || !m.active) { showWaiting(session.user.email); return; }
    // เซลล์: ต้องมีชื่อในรายชื่อเซลล์ของเว็บ AT stock และยังไม่ลาออก (รายชื่อเซลล์เป็นตัวกำหนดว่าใช้งานได้ไหม)
    if (m.role === 'sales') {
      let roster = null;
      const r = rr && rr.data; roster = r && Array.isArray(r.list) ? r.list : null;
      const me = roster ? roster.find(x => x && x.name === m.sales_name) : null;
      if (roster && (!me || me.left)) { showSalesOff(session.user.email, m.sales_name, !!(me && me.left)); return; }
    }
    const em = session.user.email.toLowerCase(), meta = session.user.user_metadata || {};
    if (!meta.pw_set && (session.user.app_metadata || {}).provider !== 'google' && localStorage.getItem('ath-pw-skip') !== em) { showSetPass(em, () => start(session, m)); return; }
    start(session, m);
  }
  let started = false;
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && window.__QWEB) idb.clear().then(() => location.reload()); });
  if (!started) { started = true; boot(); }
})();
