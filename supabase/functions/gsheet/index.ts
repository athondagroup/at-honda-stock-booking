// Reads Google Sheets for the AT Honda website: the Google Form response sheet ("ดึงใบจองจาก Google Form")
// and the IDS stock sheet (backup for "อัปเดตข้อมูล IDS"). { spreadsheetId, range } → values;
// { spreadsheetId, fields } → the sheet's tab names (spreadsheets.get).
// Writes (26/10, only the campaign table sheet): { tool: 'update_values' | 'append_values', spreadsheetId, range, values } for admin / manager / executive members;
// the sheet has to be shared with the service account as Editor. Reads keep the read-only scope.
// Set secret GOOGLE_SERVICE_ACCOUNT (the JSON key of a Google service account) and share the sheet
// with that account's e-mail as Viewer. Returns { range, values } like the Sheets API.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { cellPlan, cellQuotaTabs } from "./cellplan.js";

const SA = Deno.env.get("GOOGLE_SERVICE_ACCOUNT") || "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; bytes.forEach((x) => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const WRITE_SHEETS = ["17pqWhpWAcj_rqg5jkzqCIVCGj3Awno__aqpIUZ_sSI8"];
const WRITE_ROLES = ["exec", "aum", "nuch", "admin"];
// the IDS stock sheet: only the booking-no cell of a VIN row, by managers / the executive (stock_cell below)
const CELL_SHEET = "1pFTMyWnJLJdoeRsNEzENhguOePiYaX8_BsYIypHMMIY";
const CELL_TABS = ["PSC", "ATE", "SPH", "KPA"];
const CELL_ROLES = ["exec", "aum", "nuch"];
async function token(sa: any, write = false) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: write ? "https://www.googleapis.com/auth/spreadsheets" : "https://www.googleapis.com/auth/spreadsheets.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${head}.${claim}.${b64url(sig)}` });
  const j = await r.json(); if (!j.access_token) throw new Error("google token"); return j.access_token;
}
// 4/12: Google allows 60 reads a minute for the service account; a burst (several locks written at once + the page reading
// the four tabs) went over and every read failed (429). Reads are batched (values:batchGet, one read for many tabs) and a 429
// waits and tries again (up to 3 times, about 25 s in all).
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function gfetch(url: string, init: RequestInit): Promise<Response> {
  let r = await fetch(url, init);
  for (const ms of [4000, 8000, 13000]) { if (r.status !== 429) break; console.error("sheets 429, retry in", ms); await sleep(ms); r = await fetch(url, init); }
  return r;
}
async function batchGet(base: string, tw: string, ranges: string[]): Promise<(string[][] | null)[]> {
  if (!ranges.length) return [];
  const q = ranges.map((x) => "ranges=" + encodeURIComponent(x)).join("&");
  const r = await gfetch(`${base}/values:batchGet?${q}`, { headers: { Authorization: `Bearer ${tw}` } });
  if (!r.ok) { const g = await r.json().catch(() => ({})); console.error("batchGet", r.status, g && g.error && g.error.message); return ranges.map(() => null); }
  const j = await r.json(); return ranges.map((_, i) => ((j.valueRanges || [])[i] || {}).values || []);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let body: any; try { body = await req.json(); } catch { return out({ code: "bad_request" }, 400); }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return out({ code: "not_granted" }, 401);
  const { data: m } = await sb.from("members").select("active, role").eq("email", (user.email || "").toLowerCase()).maybeSingle();
  if (!m || !m.active) return out({ code: "not_granted" }, 403);
  if (body.ping) return out({ ready: !!SA });
  if (!SA) return out({ code: "unavailable" }, 503);
  try {
    // the lock typed on the stock page (10/11): write ONE cell, the booking-no column of the VIN's row in a branch tab of the IDS
    // stock sheet. Managers / the executive only. The page sends what it believes the cell holds (expect); a cell changed in the sheet
    // meanwhile is not overwritten (conflict + what it holds now) unless force.
    // 24/11 "lock_cell": the stock tab first (all four read, one row), the quota row as the fallback or the companion ("VIN text"),
    // read errors / duplicates never fall through to the quota. dry: the plan only, nothing written. Rule: cellplan.js
    if (body.tool === "lock_cell") {
      if (!CELL_ROLES.includes(String(m.role || ""))) return out({ code: "not_granted" }, 403);
      const vin = String(body.vin || "").toUpperCase().trim(), ref = String(body.ref || "").toUpperCase().trim();
      if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return out({ code: "bad_request" }, 400);
      if (!vin && !/^[A-Z0-9]{6,20}$/.test(ref)) return out({ code: "bad_request" }, 400);
      // 11/12: never clear the cell of a car IDS already allocated to its lock's booking (status "done" with an IDS booking no.):
      // on 10/12 a browser cleared four such cells (SPH K38 …). Holds whatever version of the page sends the request.
      if (vin && !String(body.value ?? "").trim()) {
        const { data: dl } = await sb.from("docs").select("id").eq("col", "locks").eq("data->>vin", vin).eq("data->>status", "done").not("data->ids_done->>no", "is", null).limit(1);
        if (dl && dl.length) return out({ code: "ids_done", lock: dl[0].id });
      }
      const tw = await token(JSON.parse(SA), !body.dry);
      const base = `https://sheets.googleapis.com/v4/spreadsheets/${CELL_SHEET}`;
      const stock: Record<string, any> = {};
      let quota: Record<string, any> | null = {}, qTabs: string[] = [];
      if (!body.stock_only) try {
        const meta = await gfetch(`${base}?fields=sheets.properties.title`, { headers: { Authorization: `Bearer ${tw}` } });
        if (!meta.ok) quota = null; else qTabs = cellQuotaTabs(((await meta.json()).sheets || []).map((x: any) => x.properties.title));
      } catch { quota = null; }
      // one read for the four stock tabs and the quota tabs
      const vals = await batchGet(base, tw, [...CELL_TABS.map((t) => `'${t}'!A1:AD800`), ...qTabs.map((t) => `'${t}'!A1:Z600`)]);
      CELL_TABS.forEach((t, i) => stock[t] = vals[i]);
      if (quota) qTabs.forEach((t, i) => quota![t] = vals[CELL_TABS.length + i]);
      const plan: any = cellPlan({ vin, ref, value: body.value, expect: body.expect, expect_quota: body.expect_quota, force: body.force, stock_only: !!body.stock_only }, { stock, quota });
      if (body.dry || plan.code !== "ok") return out({ ...plan, dry: !!body.dry });
      const done: any[] = [];
      for (const w of plan.writes) {
        const r = await fetch(`${base}/values/${encodeURIComponent(w.range)}?valueInputOption=RAW`, { method: "PUT", headers: { Authorization: `Bearer ${tw}`, "Content-Type": "application/json" }, body: JSON.stringify({ range: w.range, majorDimension: "ROWS", values: [[w.value]] }) });
        if (!r.ok) { const g = await r.json().catch(() => ({})); console.error("lock_cell", r.status, g && g.error && g.error.message); return out({ code: done.length ? "partial" : "tool_error", status: r.status, done, failed: w.range }, done.length ? 200 : 502); }
        done.push(w);
      }
      return out({ ok: true, range: done[0].range, tab: done[0].tab, kind: done[0].kind, prev: done[0].prev, writes: done, quota: plan.quota || null });
    }
    if (body.tool === "stock_cell") {
      if (!CELL_ROLES.includes(String(m.role || ""))) return out({ code: "not_granted" }, 403);
      const vin = String(body.vin || "").toUpperCase().trim(), value = String(body.value ?? "").slice(0, 120);
      const ref = String(body.ref || "").toUpperCase().trim();
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin) && !(body.target === "quota" && !vin && /^[A-Z0-9]{6,20}$/.test(ref))) return out({ code: "bad_request" }, 400);
      const tabs = [String(body.br || ""), ...CELL_TABS].filter((x, i, a) => CELL_TABS.includes(x) && a.indexOf(x) === i);
      const tw = await token(JSON.parse(SA), true);
      const base = `https://sheets.googleapis.com/v4/spreadsheets/${CELL_SHEET}`;
      const col = (i: number) => { let s = "", n = i + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
      // the quota tabs ("11.2026 PSC"): the "Vin Number" cell holds the frame number and the typed name ("VIN name"); the frame number stays
      if (body.target === "quota") {
        const meta = await fetch(`${base}?fields=sheets.properties.title`, { headers: { Authorization: `Bearer ${tw}` } });
        const titles: string[] = ((await meta.json()).sheets || []).map((x: any) => x.properties.title).filter((t: string) => /^\d{1,2}\.\d{4}\s+(PSC|ATE|SPH|KPA)$/.test(t.trim()));
        for (const tab of titles) {
          const r = await fetch(`${base}/values/${encodeURIComponent(`'${tab}'!A1:Z600`)}`, { headers: { Authorization: `Bearer ${tw}` } });
          if (!r.ok) continue;
          const rows: string[][] = (await r.json()).values || [];
          const h = rows.findIndex((x) => x.some((v) => /vin\s*number/i.test(String(v)))); if (h < 0) continue;
          const vi = rows[h].findIndex((v) => /vin\s*number/i.test(String(v))), fi = rows[h].findIndex((v) => /ref\.?\s*number/i.test(String(v)));
          // the row with the frame number; a slot with no car yet (11/11): the row of its Ref. Number
          let ri = vin ? rows.findIndex((x, i) => i > h && String(x[vi] || "").toUpperCase().includes(vin)) : -1;
          if (ri < 0 && ref && fi >= 0) ri = rows.findIndex((x, i) => i > h && String(x[fi] || "").toUpperCase().trim() === ref);
          if (ri < 0) continue;
          const cur = String(rows[ri][vi] ?? "").trim(), curText = cur.toUpperCase().replace(vin, "").replace(/^[\s/\-]+|[\s/\-]+$/g, "");
          const nrm = (x: unknown) => String(x ?? "").replace(/\s+/g, "");
          const hasVin = !!vin && cur.toUpperCase().includes(vin);
          const curT = hasVin ? cur.replace(new RegExp(vin, "i"), "").replace(/^[\s/\-]+|[\s/\-]+$/g, "") : cur;
          if (!body.force && body.expect !== undefined && nrm(curT) !== nrm(body.expect) && nrm(curT) !== nrm(value)) return out({ code: "conflict", current: curT, tab });
          const range = `'${tab}'!${col(vi)}${ri + 1}`, nv = hasVin ? (value ? `${vin} ${value}` : vin) : value;
          const w = await fetch(`${base}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: "PUT", headers: { Authorization: `Bearer ${tw}`, "Content-Type": "application/json" }, body: JSON.stringify({ range, majorDimension: "ROWS", values: [[nv]] }) });
          if (!w.ok) return out({ code: "tool_error", status: w.status }, 502);
          return out({ ok: true, range, tab, prev: cur, value: nv, unused: curText ? null : null });
        }
        return out({ code: "not_found" });
      }
      const tv = await batchGet(base, tw, tabs.map((t) => `'${t}'!A1:AD800`));
      for (const [ti, tab] of tabs.entries()) {
        const rows: string[][] | null = tv[ti];
        if (!rows) continue;
        const h = rows.findIndex((x) => x.some((v) => String(v).includes("หมายเลขตัวถัง")) && x.some((v) => String(v).includes("เลขที่ใบสั่งจอง")));
        if (h < 0) continue;
        const vi = rows[h].findIndex((v) => String(v).includes("หมายเลขตัวถัง")), bi = rows[h].findIndex((v) => String(v).includes("เลขที่ใบสั่งจอง"));
        const ri = rows.findIndex((x, i) => i > h && String(x[vi] || "").toUpperCase().trim() === vin);
        if (ri < 0) continue;
        const cur = String(rows[ri][bi] ?? "").trim(), range = `'${tab}'!${col(bi)}${ri + 1}`;
        const nrm = (x: unknown) => String(x ?? "").replace(/\s+/g, "");
        if (!body.force && body.expect !== undefined && nrm(cur) !== nrm(body.expect) && nrm(cur) !== nrm(value)) return out({ code: "conflict", current: cur, range, tab });
        const w = await fetch(`${base}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: "PUT", headers: { Authorization: `Bearer ${tw}`, "Content-Type": "application/json" }, body: JSON.stringify({ range, majorDimension: "ROWS", values: [[value]] }) });
        if (!w.ok) { const g = await w.json().catch(() => ({})); console.error("stock_cell", w.status, g && g.error && g.error.message); return out({ code: "tool_error", status: w.status, message: (g && g.error && g.error.message) || "" }, 502); }
        return out({ ok: true, range, tab, prev: cur, value });
      }
      return out({ code: "not_found" });
    }
    if (body.tool === "update_values" || body.tool === "append_values") {
      if (!WRITE_ROLES.includes(String(m.role || "")) || !WRITE_SHEETS.includes(body.spreadsheetId) || !Array.isArray(body.values) || !body.range) return out({ code: "not_granted" }, 403);
      const tw = await token(JSON.parse(SA), true);
      const b = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(body.spreadsheetId)}/values/${encodeURIComponent(body.range)}`;
      const rw = body.tool === "update_values"
        ? await fetch(`${b}?valueInputOption=USER_ENTERED`, { method: "PUT", headers: { Authorization: `Bearer ${tw}`, "Content-Type": "application/json" }, body: JSON.stringify({ range: body.range, majorDimension: "ROWS", values: body.values }) })
        : await fetch(`${b}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { method: "POST", headers: { Authorization: `Bearer ${tw}`, "Content-Type": "application/json" }, body: JSON.stringify({ majorDimension: "ROWS", values: body.values }) });
      if (!rw.ok) { const g = await rw.json().catch(() => ({})); console.error("sheets write", rw.status, g && g.error && g.error.message); return out({ code: "tool_error", status: rw.status, message: (g && g.error && g.error.message) || "" }, 502); }
      return out(await rw.json());
    }
    const t = await token(JSON.parse(SA));
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(body.spreadsheetId)}`;
    // 4/12: several ranges in one read (the stock page reads the four branch tabs at once)
    if (body.tool === "batch_get") {
      const ranges = (Array.isArray(body.ranges) ? body.ranges : []).map(String).slice(0, 20);
      if (!ranges.length) return out({ code: "bad_request" }, 400);
      const q = ranges.map((x: string) => "ranges=" + encodeURIComponent(x)).join("&");
      const rb = await gfetch(`${base}/values:batchGet?${q}`, { headers: { Authorization: `Bearer ${t}` } });
      if (!rb.ok) { const g = await rb.json().catch(() => ({})); console.error("sheets batch", rb.status, g && g.error && g.error.message); return out({ code: "tool_error", status: rb.status, message: (g && g.error && g.error.message) || "" }, 502); }
      return out(await rb.json());
    }
    const url = body.range ? `${base}/values/${encodeURIComponent(body.range)}` : `${base}?fields=${encodeURIComponent((body.fields && body.fields.length ? body.fields : ["sheets.properties.title"]).join(","))}`;
    const r = await gfetch(url, { headers: { Authorization: `Bearer ${t}` } });
    // say why: 403 = the sheet is not shared with the service account (its e-mail goes back so the page can show it), 404 = wrong link
    if (!r.ok) { const g = await r.json().catch(() => ({})); console.error("sheets", r.status, g && g.error && g.error.message); return out({ code: "tool_error", status: r.status, message: (g && g.error && g.error.message) || "", share_with: JSON.parse(SA).client_email || "" }, 502); }
    return out(await r.json());
  } catch (e) { console.error(e); return out({ code: "tool_error" }, 502); }
});
