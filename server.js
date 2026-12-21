// Banger Radar v3 - no Apify, no API keys to pay for.
// Claude hunts Instagram on the burner laptop and sends finds here.
// Zero dependencies: runs on Railway with `npm start`.

const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { demoFinds } = require('./demo');

const PORT = process.env.PORT || 3000;
const HUNT_KEY = process.env.HUNT_KEY || '';
const INDEX = path.join(__dirname, 'index.html');

// Hunt schedule (Eastern time). 30 minutes each, every day.
const SCHEDULE = {
  timezone: 'America/New_York',
  minutes: 30,
  weekday: ['07:00', '11:00', '15:00', '19:00', '23:00'],
  weekend: ['09:00', '13:00', '16:00', '19:00', '23:00']
};

const LABELS = ['super', 'banger', 'potential', 'rising', 'cooled'];
// potential = a product nobody else is running yet (only 1-2 videos of it on Instagram) with good likes and comments
const RANK = { cooled: 0, rising: 1, potential: 2, banger: 3, super: 4 };
const BURNERS = ['burner 1', 'burner 2', 'burner 3'];
const HOUR = 36e5, DAY = 24 * HOUR;
const ARCHIVE_DAYS = 7;   // finds move to the Archive after 7 days on the site (favorites never do)

store.load();
try { fs.mkdirSync(store.THUMBS, { recursive: true }); } catch {}

// ---------- helpers ----------
const num = v => { const n = Number(String(v ?? '').replace(/[, ]/g, '')); return isFinite(n) && n >= 0 ? Math.round(n) : 0; };
const str = (v, max = 500) => (v == null ? '' : String(v)).trim().slice(0, max);
const list = (v, max = 6) => (Array.isArray(v) ? v : v ? String(v).split(/\n|;/) : []).map(x => str(x, 200)).filter(Boolean).slice(0, max);
const iso = v => { const t = new Date(v).getTime(); return isFinite(t) ? new Date(t).toISOString() : null; };
const shortcode = u => (String(u || '').match(/\/(?:p|reel|reels|tv)\/([\w-]+)/) || [])[1] || null;

function idFor(f) {
  if (f.id) return str(f.id, 80);
  const code = shortcode(f.url);
  if (code) return 'ig_' + code;
  return 'x_' + Buffer.from(str(f.url, 300)).toString('base64url').slice(0, 40);
}

// Clean one find coming from a hunt, and merge it with what we already have.
function upsert(raw, now) {
  if (!raw || !raw.url) return null;
  const id = idFor(raw);
  const old = store.db.finds[id];
  const label = LABELS.includes(String(raw.label).toLowerCase()) ? String(raw.label).toLowerCase() : (old?.label || 'rising');
  const burner = BURNERS.includes(String(raw.burner).toLowerCase()) ? String(raw.burner).toLowerCase() : str(raw.burner, 30);

  const f = {
    ...(old || {}),
    id,
    platform: ['instagram', 'facebook', 'tiktok'].includes(String(raw.platform).toLowerCase()) ? String(raw.platform).toLowerCase() : (old?.platform || 'instagram'),
    url: str(raw.url, 400),
    thumb: old?.thumb && old.thumb.startsWith('/thumbs/') ? old.thumb : '',
    thumbSrc: (/^https?:\/\//.test(str(raw.thumb, 2000)) ? str(raw.thumb, 2000) : '') || old?.thumbSrc || '',
    product: str(raw.product, 120) || old?.product || 'Unnamed product',
    caption: str(raw.caption, 600) || old?.caption || '',
    handle: str(raw.handle, 60).replace(/^@/, '') || old?.handle || '',
    postedAt: iso(raw.postedAt) || old?.postedAt || null,
    views: num(raw.views) || old?.views || 0,
    likes: num(raw.likes) || old?.likes || 0,
    comments: num(raw.comments) || old?.comments || 0,
    shares: num(raw.shares) || old?.shares || 0,
    label,
    score: Math.min(100, num(raw.score)) || old?.score || 0,
    niche: str(raw.niche, 60) || old?.niche || '',
    audience: str(raw.audience, 200) || old?.audience || '',
    hook: str(raw.hook, 200) || old?.hook || '',
    why: str(raw.why, 800) || old?.why || '',
    variants: raw.variants ? list(raw.variants) : (old?.variants || []),
    saturation: str(raw.saturation, 200) || old?.saturation || '',
    us: str(raw.us, 200) || old?.us || '',
    query: str(raw.query, 120) || old?.query || '',
    productKey: str(raw.productKey, 80).toLowerCase() || old?.productKey || '',     // same product from different pages shares this
    productType: str(raw.productType, 60).toLowerCase() || old?.productType || '',  // e.g. "projector", "costume"
    intent: raw.intent != null && raw.intent !== '' ? Math.min(100, num(raw.intent)) : (old?.intent ?? null),  // % of comments asking to buy
    intentNote: str(raw.intentNote, 200) || old?.intentNote || '',
    // How many videos of this product the bot could find on Instagram (1 = this is the only one). Shows as "🆕 only 1 video".
    videosSeen: raw.videosSeen != null && raw.videosSeen !== '' ? Math.min(999, num(raw.videosSeen)) : (old?.videosSeen ?? null),
    uniqueNote: str(raw.uniqueNote, 200) || old?.uniqueNote || '',
    burner: old?.burner || burner,
    lastBurner: burner || old?.lastBurner || '',
    foundAt: old?.foundAt || new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
  };
  f.history = [...(old?.history || []), { t: new Date(now).toISOString(), views: f.views, likes: f.likes, comments: f.comments, label }].slice(-12);
  if (old && RANK[label] > RANK[old.label] && label !== 'cooled' && old.label !== 'cooled') { f.upgradedAt = new Date(now).toISOString(); f.upgradedFrom = old.label; }
  store.db.finds[id] = f;
  // Product picture: a picture sent directly (thumbData) is saved now; a picture link is downloaded in the background.
  const data = String(raw.thumbData || '').match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (data && data[2].length < 2.8e6) saveThumb(id, Buffer.from(data[2], 'base64'), data[1]);
  else if (!f.thumb || (raw.thumb && f.thumbSrc !== old?.thumbSrc)) queueThumb(id);
  return { id, isNew: !old, upgraded: !!f.upgradedAt && f.upgradedAt === f.updatedAt };
}

// ---------- product pictures ----------
// Instagram picture links expire after a few hours, so the site keeps its own copy in /data/thumbs.
function saveThumb(id, buf, type) {
  const ext = type === 'png' ? 'png' : type === 'webp' ? 'webp' : 'jpg';
  const file = `${id}.${ext}`;
  try {
    fs.writeFileSync(path.join(store.THUMBS, file), buf);
    const f = store.db.finds[id];
    if (f) { f.thumb = `/thumbs/${file}?v=${Date.now().toString(36)}`; store.save(); }
    return true;
  } catch (e) { console.error('[thumb] save failed', id, e.message); return false; }
}

async function getImage(src) {
  const r = await fetch(src, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } });
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (!r.ok || !type.startsWith('image/')) throw new Error(`not an image (${r.status} ${type})`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500 || buf.length > 4e6) throw new Error('bad size ' + buf.length);
  return { buf, type: type.split('/')[1].split(';')[0] };
}

// Ask Instagram for the reel's cover picture, the same way link previews do.
async function coverFromPage(url) {
  const code = shortcode(url); if (!code) return '';
  const r = await fetch(`https://www.instagram.com/reel/${code}/`, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' } });
  const html = await r.text();
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || html.match(/content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  return m ? m[1].replace(/&amp;/g, '&') : '';
}

// ---------- in-site video playback ----------
// The site asks Instagram for the reel's video file (the way link previews do) and streams it, so videos play
// right on Banger Radar. Instagram's video links expire, so they're cached for 25 minutes only.
// If Instagram says the reel is gone, the find is marked removed ("Video was taken down").
const VCACHE = new Map();   // id -> { url, state: 'ok'|'removed'|'none', at }
const UA_FB = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const UA_WEB = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const unesc = u => u.replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&');
// Different ways to ask Instagram for the reel's video file. Link-preview bots (Facebook, WhatsApp, Twitter…)
// often get a direct .mp4 link; the embed page sometimes has it too.
const UAS = {
  fb: UA_FB, wa: 'WhatsApp/2.24.6.77 A', tw: 'Twitterbot/1.0', tg: 'TelegramBot (like TwitterBot)', gb: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', web: UA_WEB
};
function findVideo(html) {
  const pats = [
    /<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url|:url)?["']/i,
    /<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/i,
    /"video_url"\s*:\s*"([^"]+)"/, /"contentUrl"\s*:\s*"([^"]+\.mp4[^"]*)"/, /"video_versions"\s*:\s*\[\s*\{[^\]]*?"url"\s*:\s*"([^"]+)"/,
    /<video[^>]+src=["']([^"']+)["']/i
  ];
  for (const re of pats) { const m = html.match(re); if (m && /^https?:/.test(unesc(m[1]))) return unesc(m[1]); }
  return '';
}
const ATTEMPTS = code => [
  ['reel', 'fb', `https://www.instagram.com/reel/${code}/`], ['reel', 'wa', `https://www.instagram.com/reel/${code}/`],
  ['embed', 'web', `https://www.instagram.com/reel/${code}/embed/captioned/`], ['embed', 'ios', `https://www.instagram.com/p/${code}/embed/`],
  ['reel', 'tw', `https://www.instagram.com/reel/${code}/`], ['p', 'fb', `https://www.instagram.com/p/${code}/`],
  ['reel', 'tg', `https://www.instagram.com/reel/${code}/`], ['reel', 'gb', `https://www.instagram.com/reel/${code}/`]
];
let BEST = null;   // the attempt that worked last time is tried first
async function reelInfo(f, debug) {
  const hit = VCACHE.get(f.id);
  if (!debug && hit && Date.now() - hit.at < (hit.state === 'ok' ? 25 : 10) * 60e3) return hit;
  const code = shortcode(f.url), log = [];
  let out = { state: 'none', url: '', at: Date.now() }, goneVotes = 0, tries = 0;
  if (code) {
    let list = ATTEMPTS(code); if (BEST) list = [list.find(a => a[0] + a[1] === BEST), ...list.filter(a => a[0] + a[1] !== BEST)].filter(Boolean);
    for (const [kind, ua, u] of list) {
      tries++;
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': UAS[ua], 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html,application/xhtml+xml' } });
        const html = await r.text(), v = findVideo(html);
        const gone = r.status === 404 || (/Page Not Found|isn.t available|link you followed may be broken|content isn.t available/i.test(html) && !/og:image|EmbeddedMedia/i.test(html));
        if (debug) log.push({ kind, ua, status: r.status, len: html.length, video: !!v, ogImage: /og:image/i.test(html), login: /accounts\/login|loginForm/i.test(html), gone });
        if (v) { out = { state: 'ok', url: v, at: Date.now() }; BEST = kind + ua; if (!debug) break; }
        if (gone) goneVotes++;
      } catch (e) { if (debug) log.push({ kind, ua, error: e.message }); }
      if (!debug && tries >= 3 && out.state !== 'ok') break;
    }
    if (out.state !== 'ok' && goneVotes >= 2) out = { state: 'removed', url: '', at: Date.now() };
  }
  VCACHE.set(f.id, out);
  const was = !!f.removed;
  if (out.state === 'removed') { f.removeHits = (f.removeHits || 0) + 1; if (f.removeHits >= 2 && !f.removed) { f.removed = true; f.removedAt = new Date().toISOString(); } }
  else if (out.state === 'ok') { f.removeHits = 0; if (f.removed) { delete f.removed; delete f.removedAt; } }
  if (was !== !!f.removed) store.save();
  return debug ? { ...out, log } : out;
}
async function streamVideo(req, res, f) {
  const info = await reelInfo(f);
  if (info.state === 'removed' && f.removed) return sendJson(res, { ok: false, removed: true }, 410);
  if (info.state !== 'ok') return sendJson(res, { ok: false, removed: false, message: 'Instagram didn’t give a video file for this reel.' }, 404);
  try {
    const headers = { 'User-Agent': UA_WEB, Referer: 'https://www.instagram.com/' };
    if (req.headers.range) headers.Range = req.headers.range;
    const r = await fetch(info.url, { headers, signal: AbortSignal.timeout(30000) });
    if (!r.ok && r.status !== 206) { VCACHE.delete(f.id); return sendJson(res, { ok: false, message: 'Video link expired, try again.' }, 502); }
    const out = { 'Content-Type': r.headers.get('content-type') || 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=600' };
    for (const h of ['content-length', 'content-range']) if (r.headers.get(h)) out[h.replace(/(^|-)\w/g, c => c.toUpperCase())] = r.headers.get(h);
    res.writeHead(r.status, out);
    const reader = r.body.getReader();
    req.on('close', () => reader.cancel().catch(() => {}));
    for (;;) { const { done, value } = await reader.read(); if (done) break; if (!res.write(value)) await new Promise(ok => res.once('drain', ok)); }
    res.end();
  } catch (e) { if (!res.headersSent) sendJson(res, { ok: false, message: 'Couldn’t load the video.' }, 502); else res.end(); }
}
// Every 3 hours, check which recent finds were taken down (slowly, one every 4 seconds).
async function checkRemoved() {
  // Gentle: only the 60 newest finds, one every 15 seconds, so Instagram doesn't start limiting the site.
  const now = Date.now();
  const list = Object.values(store.db.finds).filter(f => !f.removed && (f.fav || now - new Date(f.foundAt).getTime() < ARCHIVE_DAYS * DAY))
    .sort((a, b) => new Date(b.foundAt) - new Date(a.foundAt)).slice(0, 60);
  for (const f of list) { if (VCACHE.get(f.id)?.state !== 'ok') { VCACHE.delete(f.id); await reelInfo(f); } await new Promise(r => setTimeout(r, 15000)); }
}

const thumbQueue = [];
let thumbBusy = false;
function queueThumb(id) { if (!thumbQueue.includes(id)) thumbQueue.push(id); runThumbs(); }
async function runThumbs() {
  if (thumbBusy) return; thumbBusy = true;
  while (thumbQueue.length) {
    const id = thumbQueue.shift(), f = store.db.finds[id];
    if (!f || (f.thumbTries || 0) >= 4) continue;
    f.thumbTries = (f.thumbTries || 0) + 1; f.thumbTriedAt = new Date().toISOString();
    let ok = false;
    for (const src of [f.thumbSrc, 'PAGE']) {
      if (!src) continue;
      try {
        const link = src === 'PAGE' ? await coverFromPage(f.url) : src;
        if (!link) continue;
        const { buf, type } = await getImage(link);
        ok = saveThumb(id, buf, type);
        if (ok) { f.thumbTries = 0; break; }
      } catch (e) { console.log('[thumb]', id, src === 'PAGE' ? 'page' : 'link', e.message); }
    }
    store.save();
    await new Promise(r => setTimeout(r, 2500));   // go slow, be polite
  }
  thumbBusy = false;
}

// Fill in pictures for finds that don't have one yet (newest first), shortly after start and every 6 hours.
function backfillThumbs() {
  const now = Date.now();
  Object.values(store.db.finds)
    .filter(f => !f.thumb && (f.thumbTries || 0) < 4 && (f.fav || !isArchived(f, now)))
    .sort((a, b) => new Date(b.foundAt) - new Date(a.foundAt))
    .slice(0, 300).forEach(f => queueThumb(f.id));
}
setTimeout(backfillThumbs, 15000);
setInterval(backfillThumbs, 6 * HOUR).unref();
setTimeout(checkRemoved, 90000);
setInterval(checkRemoved, 6 * HOUR).unref();

// ---------- archive ----------
const isArchived = (f, now) => !f.fav && now - new Date(f.foundAt).getTime() > ARCHIVE_DAYS * DAY;

// A rising video that hasn't been updated in 24h and is over a day old has "cooled off".
function withLiveLabel(f, now) {
  const posted = new Date(f.postedAt || f.foundAt).getTime();
  if (f.label === 'rising' && now - new Date(f.updatedAt).getTime() > DAY && now - posted > DAY) return { ...f, label: 'cooled', autoCooled: true };
  if (f.label === 'potential' && now - new Date(f.updatedAt).getTime() > DAY && now - posted > 3 * DAY) return { ...f, label: 'cooled', autoCooled: true };
  return f;
}

function payload(demo) {
  const now = Date.now();
  const all = demo ? demoFinds(now) : Object.values(store.db.finds).map(f => withLiveLabel(f, now));
  const finds = all.filter(f => f.fav || !isArchived(f, now)).map(f => ({ ...f, archived: !!(f.fav && now - new Date(f.foundAt).getTime() > ARCHIVE_DAYS * DAY), history: (f.history || []).slice(-6) }));
  const hunts = demo ? [] : store.db.hunts.slice(-150);   // demo hunts are made in the browser
  return {
    finds,
    hunts,
    schedule: SCHEDULE,
    demo: !!demo,
    archiveDays: ARCHIVE_DAYS,
    server: { writesEnabled: !!HUNT_KEY, onVolume: store.onVolume(), total: all.length,
      archived: all.filter(f => isArchived(f, now)).length, favorites: all.filter(f => f.fav).length }
  };
}

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req, max = 2e6) {
  return new Promise(resolve => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > max) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve(null); } });
  });
}
function authed(req, res) {
  if (!HUNT_KEY) { sendJson(res, { ok: false, message: 'HUNT_KEY is not set on the server yet.' }, 503); return false; }
  if (req.headers['x-hunt-key'] !== HUNT_KEY) { sendJson(res, { ok: false, message: 'Wrong hunt key.' }, 403); return false; }
  return true;
}

// ---------- routes ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/finds' && req.method === 'GET') return sendJson(res, payload(url.searchParams.has('demo')));

    // Claude sends finds here after (or during) a hunt. Body: { finds: [ {...}, ... ] } or one find.
    if (url.pathname === '/api/finds' && req.method === 'POST') {
      if (!authed(req, res)) return;
      const body = await readBody(req, 8e6);
      if (!body) return sendJson(res, { ok: false, message: 'Body must be JSON.' }, 400);
      const items = Array.isArray(body.finds) ? body.finds : Array.isArray(body) ? body : [body];
      const now = Date.now();
      const out = { ok: true, added: 0, updated: 0, upgraded: 0, skipped: 0 };
      for (const raw of items.slice(0, 200)) {
        const r = upsert(raw, now);
        if (!r) out.skipped++; else if (r.isNew) out.added++; else { out.updated++; if (r.upgraded) out.upgraded++; }
      }
      store.trim(); store.save();
      return sendJson(res, out);
    }

    // Remove a find (e.g. a mistake). Needs the hunt key.
    const del = url.pathname.match(/^\/api\/finds\/([\w-]+)$/);
    if (del && req.method === 'DELETE') {
      if (!authed(req, res)) return;
      const existed = !!store.db.finds[del[1]];
      delete store.db.finds[del[1]]; store.save();
      return sendJson(res, { ok: true, removed: existed });
    }

    // Hunt log: Claude reports each hunt (and can report again to update the same slot).
    // Body: { slot:"2026-11-28 07:00", status:"done"|"failed"|"running", reason, startedAt, endedAt,
    //         looked, products, notProducts, skipped, liked, bangers, rising, upgraded, switches, burners:[], notes }
    if (url.pathname === '/api/hunt' && req.method === 'POST') {
      if (!authed(req, res)) return;
      const b = await readBody(req);
      if (!b) return sendJson(res, { ok: false, message: 'Body must be JSON.' }, 400);
      const slot = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(b.slot || '')) ? b.slot : '';
      const hunt = {
        slot,
        status: ['done', 'failed', 'running'].includes(b.status) ? b.status : 'done',
        reason: str(b.reason, 300),
        startedAt: iso(b.startedAt) || new Date().toISOString(),
        endedAt: iso(b.endedAt),
        looked: num(b.looked ?? b.checked), products: num(b.products), notProducts: num(b.notProducts), skipped: num(b.skipped),
        liked: num(b.liked), supers: num(b.supers), bangers: num(b.bangers), potential: num(b.potential), rising: num(b.rising), upgraded: num(b.upgraded), switches: num(b.switches),
        burners: list(b.burners, 6),
        notes: str(b.notes, 600),
        // optional extra detail (shown on the Hunts page when sent)
        searches: list(b.searches, 20),
        perBurner: (Array.isArray(b.perBurner) ? b.perBurner : []).slice(0, 6).map(x => ({
          burner: str(x && x.burner, 30), minutes: num(x && x.minutes), looked: num(x && x.looked), products: num(x && x.products),
          liked: num(x && x.liked), found: num(x && x.found) })),
        log: (Array.isArray(b.log) ? b.log : []).slice(0, 40).map(x => typeof x === 'string' ? { t: '', text: str(x, 200) } : { t: str(x && x.t, 10), text: str(x && x.text, 200) })
      };
      const i = slot ? store.db.hunts.findIndex(h => h.slot === slot) : -1;
      if (i >= 0) store.db.hunts[i] = { ...store.db.hunts[i], ...hunt, startedAt: store.db.hunts[i].startedAt || hunt.startedAt };
      else store.db.hunts.push(hunt);
      store.db.hunts = store.db.hunts.slice(-150);
      store.save();
      return sendJson(res, { ok: true });
    }

    // Archive: finds older than 7 days on the site (not favorites). ?q= search, ?niche=, ?limit=
    // In-site video: /api/video/<id> streams the reel; /api/video/<id>?status=1 just says if it plays or was removed.
    const vm = url.pathname.match(/^\/api\/video\/([A-Za-z0-9_-]{1,80})$/);
    if (vm && req.method === 'GET') {
      const f = store.db.finds[vm[1]];
      if (!f) return sendJson(res, { ok: false, message: 'Find not found.' }, 404);
      if (url.searchParams.get('debug')) { const i = await reelInfo(f, true); return sendJson(res, { ok: true, state: i.state, hasUrl: !!i.url, log: i.log }); }
      if (url.searchParams.get('status')) { const i = await reelInfo(f); return sendJson(res, { ok: true, state: i.state, removed: !!f.removed }); }
      return streamVideo(req, res, f);
    }

    if (url.pathname === '/api/archive' && req.method === 'GET') {
      const now = Date.now(), q = str(url.searchParams.get('q'), 80).toLowerCase(), niche = str(url.searchParams.get('niche'), 60);
      const limit = Math.min(500, num(url.searchParams.get('limit')) || 120);
      const all = url.searchParams.has('demo') ? demoFinds(now) : Object.values(store.db.finds);
      let list2 = all.filter(f => isArchived(f, now))
        .filter(f => (!niche || niche === 'all' || f.niche === niche) && (!q || [f.product, f.niche, f.audience, f.hook, f.handle, f.caption].join(' ').toLowerCase().includes(q)))
        .sort((a, b) => new Date(b.foundAt) - new Date(a.foundAt));
      const total = list2.length;
      return sendJson(res, { total, finds: list2.slice(0, limit).map(f => ({ ...f, history: (f.history || []).slice(-6) })), niches: [...new Set(all.filter(f => isArchived(f, now)).map(f => f.niche).filter(Boolean))].sort() });
    }

    // Favorites: { id, fav:true|false } or { ids:[...], fav:true }. Favorites never get archived.
    if (url.pathname === '/api/fav' && req.method === 'POST') {
      const b = await readBody(req);
      if (!b) return sendJson(res, { ok: false, message: 'Body must be JSON.' }, 400);
      const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(x => str(x, 80)).filter(Boolean).slice(0, 500);
      let changed = 0;
      for (const id of ids) { const f = store.db.finds[id]; if (!f) continue; f.fav = !!b.fav; f.favAt = b.fav ? new Date().toISOString() : undefined; changed++; if (b.fav && !f.thumb) queueThumb(id); }
      if (changed) store.save();
      return sendJson(res, { ok: true, changed });
    }

    // Wrong label: { id, type, note } (type null clears it). The bot reads GET /api/feedback before each hunt.
    const FB_TYPES = ['not-banger', 'not-super', 'not-dropshipping', 'too-old', 'saturated', 'not-us', 'other'];
    if (url.pathname === '/api/feedback' && req.method === 'POST') {
      const b = await readBody(req);
      const f = b && store.db.finds[str(b.id, 80)];
      if (!f) return sendJson(res, { ok: false, message: 'Find not found.' }, 404);
      if (!b.type) delete f.feedback;
      else f.feedback = { type: FB_TYPES.includes(b.type) ? b.type : 'other', note: str(b.note, 300), at: new Date().toISOString() };
      store.save();
      return sendJson(res, { ok: true });
    }
    if (url.pathname === '/api/feedback' && req.method === 'GET') {
      const list2 = Object.values(store.db.finds).filter(f => f.feedback)
        .sort((a, b) => new Date(b.feedback.at) - new Date(a.feedback.at)).slice(0, Math.min(100, num(url.searchParams.get('limit')) || 40))
        .map(f => ({ id: f.id, url: f.url, product: f.product, label: f.label, niche: f.niche, likes: f.likes, comments: f.comments, postedAt: f.postedAt, hook: f.hook, mistake: f.feedback.type, note: f.feedback.note, at: f.feedback.at }));
      return sendJson(res, { ok: true, count: list2.length, feedback: list2 });
    }

    // Product notes: { id, notes }
    if (url.pathname === '/api/note' && req.method === 'POST') {
      const b = await readBody(req);
      const f = b && store.db.finds[str(b.id, 80)];
      if (!f) return sendJson(res, { ok: false, message: 'Find not found.' }, 404);
      f.notes = str(b.notes, 2000); f.notesAt = new Date().toISOString();
      store.save();
      return sendJson(res, { ok: true });
    }

    // Product pictures the site saved
    const tm = url.pathname.match(/^\/thumbs\/([\w-]+\.(jpg|png|webp))$/);
    if (tm && req.method === 'GET') {
      return fs.readFile(path.join(store.THUMBS, tm[1]), (err, data) => {
        if (err) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': tm[2] === 'jpg' ? 'image/jpeg' : 'image/' + tm[2], 'Cache-Control': 'public, max-age=604800' });
        res.end(data);
      });
    }

    if (url.pathname === '/health') return sendJson(res, { ok: true });

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return fs.readFile(INDEX, (err, data) => {
        if (err) { res.writeHead(500); return res.end('Missing index.html'); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(data);
      });
    }
    res.writeHead(404); res.end('Not found');
  } catch (e) {
    console.error(e);
    sendJson(res, { ok: false, message: e.message }, 500);
  }
});

// Railway stops the old copy with SIGTERM on every deploy. Save and exit cleanly
// so it isn't reported as a crash and no finds are lost.
function shutdown(sig) {
  console.log(`[server] ${sig} received, saving and shutting down`);
  store.flush();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, () => console.log(`Banger Radar running on port ${PORT}${HUNT_KEY ? '' : ' (HUNT_KEY not set: hunts cannot post yet)'}`));
