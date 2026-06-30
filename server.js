/* ============================================================================
   JANA/1 ISB archive — protected backend (ABAC: LAVO + DIR/section + person)
   ----------------------------------------------------------------------------
   Secrets never leave the building. data/ holds lore + users + override keys.
   /api/data returns only what the session may see:
     - article level: LAVO clearance (lavo >= clearance, or unlocked stratum)
     - inside an article: body segments with their own {req} grant list
       (LAVO / DIR / DIR+section / DIR+service). Unsatisfied segments are
       redacted to a placeholder before sending; their text never reaches the
       browser. Segments may also carry an okey (countersign) to unlock.
   Every session is logged under its user in logs/<user>.log.
   Run:  npm install && npm start      (default http://localhost:3000)
   ========================================================================== */
'use strict';
const express = require('express');
const session = require('express-session');
const fs   = require('fs');
const path = require('path');

const DATA_DIR   = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const LOG_DIR    = path.join(__dirname, 'logs');
const MEDIA_DIR  = path.join(DATA_DIR, 'media');   // image files, served only via /api/media
const PORT       = process.env.PORT || 3000;
const LOG_PASSWORDS = process.env.LOG_PASSWORDS === '1';
fs.mkdirSync(LOG_DIR, { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const norm = s => String(s == null ? '' : s)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().trim();

// tolerant JSON read: strip stray NUL bytes (OneDrive/sync can null-pad files)
function loadJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/\u0000/g, '').trim()); }

// ---- load lore + config + users into memory (private) --------------------
const core = loadJSON(path.join(DATA_DIR, 'jana_data.json'));
const ENTRIES = {};
for (const f of (core.entryFiles || [])) {
  const part = loadJSON(path.join(DATA_DIR, f));
  Object.assign(ENTRIES, part.entries || part);
}
const USERS = (loadJSON(path.join(DATA_DIR, 'users.json')).users) || [];

const OVERRIDE = core.override || {};                 // LAVO-stratum override keys (SECRET)
const OVERRIDE_CITIES = {};
for (const k in OVERRIDE) OVERRIDE_CITIES[k] = String(OVERRIDE[k]).split('-')[0] || '';
const CONTENT_FIELDS = ['body', 'aux', 'imgs', 'img', 'gfx'];
const SECRET_FIELDS = ['okey'];   // per-article override key — NEVER sent to client

const USER_BY_IDENT = {}, USER_BY_ID = {}, ALL_IDENTS = [];
USERS.forEach(u => {
  USER_BY_ID[u.id] = u;
  (u.idents || []).forEach(i => { USER_BY_IDENT[norm(i)] = u; ALL_IDENTS.push(i); });
});

console.log('[JANA] loaded ' + Object.keys(ENTRIES).length + ' entries, ' +
            USERS.length + ' users, ' + Object.keys(OVERRIDE).length + ' override strata');

// ---- logging --------------------------------------------------------------
function tstamp(d) {
  d = d || new Date(); const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
         p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '...' : s; }
function sanitizeUser(s) {
  return String(s || '_anon').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 48) || '_anon';
}
function resolveUser(typed) { const u = USER_BY_IDENT[norm(typed)]; return u ? u.id : ('neznamy-' + (String(typed || '').trim() || '?')); }
function logLine(user, sid, label, detail) {
  const line = '[' + tstamp() + '] ' + String(label).padEnd(8) + ' ' + (detail || '') +
               (sid ? ('   #' + String(sid).slice(0, 8)) : '');
  fs.appendFile(path.join(LOG_DIR, sanitizeUser(user) + '.log'), line + '\n', () => {});
  if (process.env.NODE_ENV !== 'production') console.log('[LOG] ' + sanitizeUser(user) + '  ' + line);
}

// ---- access model ---------------------------------------------------------
function canRead(lavo, sess) {                         // article-level LAVO gate
  const cl = (sess && sess.clearance) || 99;
  const unl = (sess && sess.unlocked) || [];
  return (lavo >= cl) || unl.includes(Number(lavo));
}
// one grant: AND across its present fields; lavo means "clearance <= n (deeper/equal)"
function userMatches(g, u) {
  if (g.lavo != null && !(u.clearance <= g.lavo)) return false;
  if (g.dir != null && Number(u.dir) !== Number(g.dir)) return false;
  if (g.section != null && String(u.section) !== String(g.section)) return false;
  if (g.service != null && String(u.service) !== String(g.service)) return false;
  return (g.lavo != null || g.dir != null || g.section != null || g.service != null);
}
function satisfies(req, u) { if (!req || !req.length) return true; return req.some(g => userMatches(g, u)); }
function describeReq(req) {
  return (req || []).map(g => {
    const a = [];
    if (g.lavo != null) a.push('LAVO-' + g.lavo + ' a hlubší');
    if (g.dir != null) { let s = 'DIR-' + g.dir; if (g.section != null) s += ' / Sekce ' + g.section; if (g.service != null) s += ' / sl.č. ' + g.service; a.push(s); }
    return a.join(' & ');
  }).filter(Boolean).join('  NEBO  ');
}
function publicUser(u) {
  return { ident: u.id, display: u.display, post: u.post, rank: u.rank,
           clearance: u.clearance, dir: u.dir, section: u.section, service: String(u.service), vocative: u.vocative };
}

// build the body a session may see; redact locked segments, list unlockable ones
function renderEntryForSession(entry, sess, entryId) {
  const u = (sess && sess.u) || {};
  const segUnlocked = (sess && sess.segUnlocked) || [];
  const out = {};
  for (const k in entry) if (k !== 'body' && !SECRET_FIELDS.includes(k)) out[k] = entry[k];
  // images live as files in data/media; expose as auth URLs, never raw filenames
  const rawImgs = entry.imgs || (entry.img ? [entry.img] : []);
  delete out.img;
  if (rawImgs.length) out.imgs = rawImgs.map((_, i) => '/api/media/' + encodeURIComponent(entryId) + '/' + i);
  else delete out.imgs;
  if (!Array.isArray(entry.body)) return out;
  const body = [], locks = []; let segIdx = 0;
  for (const el of entry.body) {
    if (typeof el === 'string') { body.push(el); continue; }
    if (el && Array.isArray(el.body)) {
      segIdx++;
      const segId = el.id || (entryId + '#' + segIdx);
      const ref = 'U' + segIdx;
      const visible = satisfies(el.req, u) || segUnlocked.includes(segId);
      if (visible) {
        if (el.req && el.req.length) {                 // authorized but restricted -> privileged reveal
          body.push('@@PRIV@@' + segId + '@@' + (el.label || ''));
          for (const ln of el.body) body.push(ln);
          body.push('@@/PRIV@@');
        } else {
          if (el.label) body.push('{dim}┌─ ' + el.label + ' ─┐{/}');
          for (const ln of el.body) body.push(ln);
          if (el.label) body.push('{dim}└──────┐{/}');
        }
      } else {
        body.push('{alert}▆▆ ÚSEK UTAJEN' + (el.label ? ' — ' + el.label : '') + ' ▆▆{/}');
        body.push('{dim}Vyžaduje: ' + describeReq(el.req) + '.{/}');
        if (el.okey) {
          const city = String(el.okey).split('-')[0] || '';
          body.push('{dim}Countersign' + (city ? ' z města ' + city : '') + ' — napiš: ODEMKNOUT ' + ref + '{/}');
          locks.push({ ref: ref, id: segId, label: el.label || '', city: city });
        }
      }
    }
  }
  out.body = body;
  if (locks.length) out.locks = locks;
  return out;
}
function findSeg(entryId, segId) {
  const e = ENTRIES[entryId]; if (!e || !Array.isArray(e.body)) return null;
  let segIdx = 0;
  for (const el of e.body) {
    if (el && typeof el === 'object' && Array.isArray(el.body)) {
      segIdx++;
      if ((el.id || (entryId + '#' + segIdx)) === segId) return el;
    }
  }
  return null;
}
function entriesFor(sess) {
  const out = {};
  const artUnlocked = (sess && sess.artUnlocked) || [];
  for (const id in ENTRIES) {
    const e = ENTRIES[id];
    if (canRead(e.lavo, sess) || artUnlocked.includes(id)) {
      out[id] = renderEntryForSession(e, sess, id);
    } else {
      const card = {};
      for (const k in e) if (!CONTENT_FIELDS.includes(k) && !SECRET_FIELDS.includes(k)) card[k] = e[k];
      if (e.okey) card.artlock = { city: String(e.okey).split('-')[0] || '' };   // hint only, not the key
      out[id] = card;
    }
  }
  return out;
}

// ---- app ------------------------------------------------------------------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '256kb' }));
app.use(session({
  name: 'jana.sid',
  secret: process.env.SESSION_SECRET || 'change-me-' + Math.random().toString(36).slice(2),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 28800000 }
}));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
function requireAuth(req, res, next) {
  if (req.session && req.session.auth) return next();
  res.status(401).json({ ok: false, error: 'unauthorized' });
}

app.get('/api/bootstrap', (req, res) => {
  res.json({ session: core.session, lavo: core.lavo, sections: core.sections, idents: ALL_IDENTS });
});

app.post('/api/login', (req, res) => {
  const rawIdent = req.body && req.body.ident;
  const pass = norm(req.body && req.body.pass);
  const user = USER_BY_IDENT[norm(rawIdent)];
  const ok = !!(user && norm(user.pass) === pass);
  logLine(user ? user.id : resolveUser(rawIdent), req.sessionID, 'LOGIN',
    'ident="' + clip(rawIdent, 40) + '" ' + (ok ? 'OK' : 'ODMITNUTO') +
    (LOG_PASSWORDS ? (' pass="' + clip(req.body && req.body.pass, 40) + '"') : ''));
  if (!ok) return res.json({ ok: false });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ ok: false, error: 'session' });
    req.session.auth = true;
    req.session.clearance = user.clearance;
    req.session.unlocked = [];
    req.session.segUnlocked = [];
    req.session.artUnlocked = [];
    req.session.u = { id: user.id, clearance: user.clearance, dir: user.dir, section: user.section, service: String(user.service) };
    req.session.loggedIdent = user.id;
    logLine(user.id, req.sessionID, 'RELACE', 'zahajena -- ' + user.display);
    res.json({ ok: true, agent: publicUser(user) });
  });
});

const LOG_TYPES = new Set(['ident', 'command', 'article']);
app.post('/api/log', (req, res) => {
  const b = req.body || {}; const type = String(b.type || '');
  if (!LOG_TYPES.has(type)) return res.json({ ok: false });
  let user = req.session.loggedIdent, label, detail;
  if (type === 'ident') { user = resolveUser(b.ident); req.session.loggedIdent = user; label = 'IDENT'; detail = 'zadan ident "' + clip(b.ident, 40) + '"'; }
  else if (type === 'command') { label = 'PRIKAZ'; detail = clip(b.cmd, 200); }
  else { label = 'CLANEK'; detail = clip(b.id, 60) + (b.title ? ' -- ' + clip(b.title, 120) : ''); }
  logLine(user || '_anon', req.sessionID, label, detail);
  res.json({ ok: true });
});

app.get('/api/data', requireAuth, (req, res) => {
  const u = req.session.u && USER_BY_ID[req.session.u.id];
  res.json({ agent: u ? publicUser(u) : null, entries: entriesFor(req.session) });
});

// image files — served only if the session may read the owning entry (clearance check)
const MIME = { '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.gif':'image/gif', '.webp':'image/webp', '.svg':'image/svg+xml' };
app.get('/api/media/:id/:idx', requireAuth, (req, res) => {
  const e = ENTRIES[String(req.params.id)];
  if (!e) return res.status(404).end();
  const open = canRead(e.lavo, req.session) || (req.session.artUnlocked || []).includes(String(req.params.id));
  if (!open) return res.status(403).end();
  const imgs = e.imgs || (e.img ? [e.img] : []);
  const fname = imgs[parseInt(req.params.idx, 10)];
  if (!fname) return res.status(404).end();
  const safe = path.basename(String(fname));                 // block path traversal
  const fp = path.join(MEDIA_DIR, safe);
  if (path.dirname(fp) !== MEDIA_DIR || !fs.existsSync(fp)) return res.status(404).end();
  res.set('Cache-Control', 'no-store');
  res.type(MIME[path.extname(safe).toLowerCase()] || 'application/octet-stream');
  fs.createReadStream(fp).pipe(res);
});

app.post('/api/artkey', requireAuth, (req, res) => {        // per-article override: one key unlocks one spis
  const entryId = String(req.body && req.body.entryId || '');
  const key = norm(req.body && req.body.key);
  const e = ENTRIES[entryId];
  const ok = !!(e && e.okey && key === norm(e.okey));
  logLine(req.session.loggedIdent || '_anon', req.sessionID, 'SPISKLIC', entryId + ' ' + (ok ? 'PRIJAT' : 'ODMITNUT'));
  if (ok) {
    if (!req.session.artUnlocked) req.session.artUnlocked = [];
    if (!req.session.artUnlocked.includes(entryId)) req.session.artUnlocked.push(entryId);
    return res.json({ ok: true });
  }
  res.json({ ok: false });
});

app.post('/api/segkey', requireAuth, (req, res) => {         // in-article segment override
  const entryId = String(req.body && req.body.entryId || '');
  const segId = String(req.body && req.body.segId || '');
  const key = norm(req.body && req.body.key);
  const seg = findSeg(entryId, segId);
  const ok = !!(seg && seg.okey && key === norm(seg.okey));
  logLine(req.session.loggedIdent || '_anon', req.sessionID, 'USEK', entryId + '/' + segId + ' ' + (ok ? 'PRIJAT' : 'ODMITNUT'));
  if (ok) { if (!req.session.segUnlocked.includes(segId)) req.session.segUnlocked.push(segId); return res.json({ ok: true }); }
  res.json({ ok: false });
});

app.post('/api/logout', (req, res) => {
  logLine(req.session.loggedIdent || '_anon', req.sessionID, 'RELACE', 'ukoncena (odhlaseni)');
  req.session.destroy(() => res.json({ ok: true }));
});

app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
app.listen(PORT, () => {
  console.log('[JANA] archive terminal on http://localhost:' + PORT);
  if (process.env.NODE_ENV !== 'production')
    console.log('[JANA] dev mode -- set NODE_ENV=production and SESSION_SECRET when hosting over HTTPS');
});
