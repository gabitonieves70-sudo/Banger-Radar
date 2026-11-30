// Banger Radar storage - one JSON file, no database, no outside services.
// On Railway, attach a Volume mounted at /data so finds survive redeploys.
// (Without a volume, everything still works but resets on each deploy.)

const fs = require('fs');
const path = require('path');

const DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || (fs.existsSync('/data') ? '/data' : path.join(__dirname, 'data'));
const FILE = path.join(DIR, 'banger-radar.json');
const MAX_FINDS = 1500;

let db = { finds: {}, hunts: [] };

function load() {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    if (fs.existsSync(FILE)) db = { finds: {}, hunts: [], ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
    console.log(`[store] ${Object.keys(db.finds).length} finds loaded from ${FILE}`);
  } catch (e) {
    console.error('[store] could not load, starting empty:', e.message);
  }
}

function flush() {
  clearTimeout(timer); timer = null;
  try {
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, FILE);
  } catch (e) { console.error('[store] flush failed:', e.message); }
}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      const tmp = FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db));
      fs.renameSync(tmp, FILE);
    } catch (e) { console.error('[store] save failed:', e.message); }
  }, 200);
}

const THUMBS = path.join(DIR, 'thumbs');

// Keep at most MAX_FINDS non-favorite finds (oldest found go first). Favorites are never trimmed.
function trim() {
  const ids = Object.keys(db.finds).filter(id => !db.finds[id].fav);
  if (ids.length <= MAX_FINDS) return;
  ids.sort((a, b) => new Date(db.finds[a].foundAt) - new Date(db.finds[b].foundAt));
  for (const id of ids.slice(0, ids.length - MAX_FINDS)) {
    const t = db.finds[id].thumb;
    if (t && t.startsWith('/thumbs/')) { try { fs.unlinkSync(path.join(THUMBS, t.split('?')[0].slice(8))); } catch {} }
    delete db.finds[id];
  }
}

module.exports = {
  load, save, flush, trim, FILE, DIR, THUMBS,
  onVolume: () => DIR === '/data' || !!process.env.DATA_DIR || !!process.env.RAILWAY_VOLUME_MOUNT_PATH,
  get db() { return db; }
};
