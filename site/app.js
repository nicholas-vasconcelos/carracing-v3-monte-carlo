// Watch the agent drive: plays back pre-simulated CarRacing-v3 runs of six tabular agents (one at a time, or a ghost race).
// Nothing agent-related is computed here: states, road centres, actions and scores come from the run JSON.
// The JS only draws, and looks Q-values up in the agent JSON for display.
import { STR, T, getLang, setLang, num, pct } from './i18n.js';

// Where data comes from. A future live server only needs to serve the same JSON at these URLs.
const DATA = {
  agents: () => 'agents/agents.json',
  agent: id => `agents/${id}.json`,
  index: id => `runs/${id}/index.json`,
  run: (id, seed) => `runs/${id}/${seed}.json`,
  sprite: (id, seed, run) => `runs/${id}/${run.sprite.file}`,
  thumbs: () => 'runs/thumbs.json',     // optional: small track outlines for the test-tracks menu
};

const FPS = 50;                 // simulation frames per game-second
const FIRST_SEEDS = [1006, 1007, 1009];  // shown on a first visit with no hash
const FAIR_FRAMES = 950;        // the game's 1000-frame limit minus the 50 zoom-in frames
const ACT_COL = ['#C9C8C2', '#EB6834', '#2A78D6', '#1BAF7A', '#6250D6'];
const ACT_ROT = [0, 90, -90, 0, 180];   // arrow rotation: right, left, gas (up), brake (down)
const GRASS_DIM = 333.3333333 / 20;
const OUTCOME_COL = { lap: '#1BAF7A', almost_lap: '#F2B705', off_map: '#E12323', stuck: '#6250D6', time_limit: '#5D6470' };
// race: one fixed colour per model (not the action colours, which stay for arrows, bars and the focused trail)
const CAR_COL = { mc_2rows_speed: '#F2B705', mc_3rows_speed: '#1C2127', q_2rows_speed: '#D6457A',
  mc_2rows_speed_fv: '#0F8B8D', mc_3rows: '#A0612B', mc_2rows: '#8E8E8E' };
const CAR_INK = { mc_2rows_speed: '#1C2127', mc_2rows: '#1C2127' };   // label text on light car colours
const RACE_DEFAULT = ['mc_2rows_speed', 'mc_3rows_speed', 'q_2rows_speed', 'mc_2rows_speed_fv'];
// car geometry (gymnasium car_dynamics.py), local units x SIZE, +y is the front
const SIZE = 0.02;
const HULL = [
  [[-60, 130], [60, 130], [60, 110], [-60, 110]],
  [[-15, 120], [15, 120], [20, 20], [-20, 20]],
  [[25, 20], [50, -10], [50, -40], [20, -90], [-20, -90], [-50, -40], [-50, -10], [-25, 20]],
  [[-50, -120], [50, -120], [50, -90], [-50, -90]],
];
const WHEELPOS = [[-55, 80], [55, 80], [-55, -82], [55, -82]];

const $ = s => document.querySelector(s);
const cv = $('#track'), ctx = cv.getContext('2d');
const eye = $('#eye'), ectx = eye.getContext('2d');

let AGENTS = [], DEFAULT_ID = 'mc_2rows_speed';
const AG = {};                            // id -> { meta, file, Q, nmax, cfg, index } once loaded
let mode = 'single';                      // 'single' | 'race'
let modelId = null;                       // selected model (single mode)
let raceIds = null;                       // chosen models (race mode)
let cars = [];                            // [{ id, run, img, frameAct, visitFrames, decF }]
let focus = 0;                            // index into cars: the car the panel shows
let seed = null, tEnd = 0, TR = null;     // TR = track drawing data shared by all cars
let t = 0, playing = true, speedMul = 1, follow = false;
let curDec = -1, curKey = null, lastTs = null, resultShown = false;
let pinnedTab = null;                     // speed tab pinned by a click (3 rows + speed)
const cache = new Map();                  // "id:seed" -> Promise<{run, img}>
let nextSeed = null;

const fcar = () => cars[focus];
const frun = () => cars[focus].run;
const fag = () => AG[cars[focus].id];
const meta = id => AGENTS.find(a => a.id === id);
const short = id => meta(id).short[getLang()];
const label = id => meta(id).label[getLang()];

// ---------------- helpers ----------------
function arrowSVG(a, cls = '') {
  if (a === 0) return `<svg class="${cls}" viewBox="0 0 16 16"><use href="#dot"/></svg>`;
  return `<svg class="${cls}" viewBox="0 0 16 16" style="color:${ACT_COL[a]};transform:rotate(${ACT_ROT[a]}deg)"><use href="#arrow"/></svg>`;
}
function argmax(arr) { let b = 0; for (let i = 1; i < arr.length; i++) if (arr[i] > arr[b]) b = i; return b; }
function rgb(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }
function mix(c1, c2, w) { return c1.map((v, i) => Math.round(v * w + c2[i] * (1 - w))); }
function hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
function fmtG(v) { return num(v, 2); }
let toastTimer = null;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 4500);
}

// ---------------- data loading ----------------
function loadAgent(id) {
  if (AG[id] && AG[id].ready) return AG[id].ready;
  const ready = Promise.all([fetch(DATA.agent(id)).then(r => r.json()), fetch(DATA.index(id)).then(r => r.json())])
    .then(([file, index]) => {
      const Q = file.states;
      const nmax = Math.max(...Object.values(Q).map(e => e.n.reduce((a, b) => a + b, 0)));
      Object.assign(AG[id], { file, index, Q, nmax, cfg: file.config });
      return AG[id];
    });
  AG[id] = { meta: meta(id), ready };
  ready.catch(() => { delete AG[id]; });
  return ready;
}
function loadRun(id, sd) {
  const key = `${id}:${sd}`;
  if (cache.has(key)) return cache.get(key);
  const p = fetch(DATA.run(id, sd)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(run => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res({ run, img });
      img.onerror = rej;
      img.src = DATA.sprite(id, sd, run);
    }));
  p.catch(() => cache.delete(key));
  cache.set(key, p);
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  return p;
}
const seedsOf = id => AG[id].index.runs.map(r => r.seed);
const hasSeed = (id, sd) => AG[id].index.runs.some(r => r.seed === sd);
function commonSeeds(ids) { return seedsOf(ids[0]).filter(s => ids.every(id => hasSeed(id, s))); }
function pickRandom(list, exclude = []) {
  let pool = list.filter(s => !exclude.includes(s));
  if (!pool.length) pool = list;
  return pool[Math.floor(Math.random() * pool.length)];
}
// single mode prefers tracks never seen in training; a race picks from the tracks all its cars have
function candidateSeeds() {
  if (mode === 'race') return commonSeeds(raceIds);
  const runs = AG[modelId].index.runs, pool = runs.filter(r => !r.test_track).map(r => r.seed);
  return pool.length ? pool : runs.map(r => r.seed);
}
function preloadNext() {
  nextSeed = pickRandom(candidateSeeds(), [seed]);
  if (mode === 'single') loadRun(modelId, nextSeed).catch(() => {});
}

// ---------------- starting a run (one car) or a race (several) ----------------
async function start(ids, sd, { focusId = null, updateHash = true, newMode = 'single' } = {}) {
  $('#loading').classList.remove('hidden');
  $('#loading').textContent = T('loading');
  let loaded;
  try {
    await Promise.all(ids.map(loadAgent));
    loaded = await Promise.all(ids.map(id => loadRun(id, sd)));
  } catch (e) {
    $('#loading').textContent = T('load_error');
    return;
  }
  $('#loading').classList.add('hidden');
  const prevMode = cars.length ? mode : null;
  mode = newMode; modelId = newMode === 'single' ? ids[0] : modelId; raceIds = newMode === 'race' ? ids : null; syncRaceBtn();
  cars = loaded.map(({ run, img }, i) => prepareCar(ids[i], run, img));
  seed = sd;
  focus = Math.max(0, ids.indexOf(focusId ?? (ids.includes(DEFAULT_ID) ? DEFAULT_ID : ids[0])));
  prepareTrack();
  tEnd = Math.max(...cars.map(c => c.run.sim_frames));
  if (updateHash) writeHash();
  t = 0; curDec = -1; curKey = null; resultShown = false; playing = true; pinnedTab = null;
  if (mode === 'race' && prevMode !== 'race') follow = true;      // a race starts on the leader
  if (mode === 'single' && prevMode === 'race') follow = false;   // back to one model: whole track
  resetView(); $('#btn-follow').setAttribute('aria-pressed', String(follow)); followLabel();
  hideResult();
  setupTimeline();
  updatePlayBtn();
  buildGrids(); modelBox(); poolLine(); subtitle(); buildBoard();
  if (THUMBS) renderTests();
  preloadNext();
  render(true);
}
function showSingle(id, sd, opts = {}) { return start([id], sd, { ...opts, newMode: 'single' }); }
function showRace(ids, sd, opts = {}) { return start(ids, sd, { ...opts, newMode: 'race' }); }

function writeHash() {
  const en = getLang() === 'en';
  let h = `#${en ? 'track' : 'pista'}=${seed}`;
  if (mode === 'race') h += `&${en ? 'race' : 'corrida'}=${raceIds.join(',')}`;
  else if (modelId !== DEFAULT_ID) h += `&${en ? 'model' : 'modelo'}=${modelId}`;
  history.replaceState(null, '', h);
}
function parseHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const sd = +(p.get('pista') || p.get('track')) || null;
  const m = p.get('modelo') || p.get('model');
  const r = p.get('corrida') || p.get('race');
  const valid = id => AGENTS.some(a => a.id === id);
  const race = r ? [...new Set(r.split(',').filter(valid))].slice(0, 6) : null;
  return { seed: sd, model: valid(m) ? m : DEFAULT_ID, race: race && race.length >= 2 ? race : null };
}
async function applyHash(h, { updateHash = true } = {}) {
  if (h.race) {
    await Promise.all(h.race.map(loadAgent));
    const common = commonSeeds(h.race);
    let sd = h.seed;
    if (!sd || !common.includes(sd)) {
      const b = pickRandom(common);
      if (sd) toast(T('race_track_missing')(sd, b));
      sd = b;
    }
    return showRace(h.race, sd, { updateHash });
  }
  await loadAgent(h.model);
  let sd = h.seed;
  if (!sd || !hasSeed(h.model, sd)) {
    const b = pickRandom(AG[h.model].index.runs.filter(r => !r.test_track).map(r => r.seed));
    if (sd) toast(T('track_missing')(sd, label(h.model), b));
    sd = b;
  }
  return showSingle(h.model, sd, { updateHash });
}

// ---------------- per-run precompute ----------------
function prepareCar(id, run, img) {
  if (!run.scan_rows) run.scan_rows = AG[id].cfg.rows;            // old runs lack these: fall back to the agent's config
  if (run.speed_in_state === undefined) run.speed_in_state = !!AG[id].cfg.speed;
  return { id, run, img, frameAct: run.frames.map(f => run.decisions[f[7]].a),
    visitFrames: run.visit_order.map(v => v[1]), decF: run.decisions.map(d => d.f) };
}
// The exporter split CarRacing's road_poly as "first n_tiles = road, rest = kerbs", but the game interleaves each
// tile with its kerb. Rebuild the real lists in road_poly order: kerbs are ~1.3 wide, road tiles ~13.3. A kerb's
// colour follows the tile it belongs to (even tile: white, odd: red), as in the game.
function splitTrack(tr) {
  if (tr._split) return tr;
  const all = tr.tiles.map(poly => ({ poly, color: null })).concat(tr.kerbs);
  const tiles = [], kerbs = [];
  for (const e of all) {
    const [a, b] = e.poly;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 5) tiles.push(e.poly);
    else kerbs.push({ poly: e.poly, color: e.color || ((tiles.length - 1) % 2 === 0 ? [255, 255, 255] : [255, 0, 0]) });
  }
  tr.tiles = tiles; tr.kerbs = kerbs; tr._split = true;
  return tr;
}
function prepareTrack() {
  const tr = splitTrack(cars[0].run.track);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const tilePaths = tr.tiles.map(poly => {
    const p = new Path2D();
    poly.forEach(([x, y], i) => { (i ? p.lineTo(x, y) : p.moveTo(x, y)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    p.closePath();
    return p;
  });
  const road = new Path2D(); tilePaths.forEach(p => road.addPath(p));
  const kerbs = {};
  tr.kerbs.forEach(k => {
    const key = rgb(k.color);
    const p = kerbs[key] || (kerbs[key] = new Path2D());
    k.poly.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath();
  });
  const grass = new Path2D();
  for (let x = -20; x < 20; x += 2) for (let y = -20; y < 20; y += 2) grass.rect(GRASS_DIM * x, GRASS_DIM * y, GRASS_DIM, GRASS_DIM);
  // keep every car in view when it leaves the road
  cars.forEach(c => c.run.frames.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  TR = { track: tr, tilePaths, road, kerbs, grass, bbox: [x0, y0, x1, y1], visitedPath: null, visitedKey: null };
}

// ---------------- time lookups (per car) ----------------
// frames[k] is the pose after sim frame 2(k+1)
function frameIdx(c, tt) { const r = c.run; return Math.max(0, Math.min(r.frames.length - 1, Math.floor(tt / r.frame_every) - 1)); }
function poseAt(c, tt) {
  const F = c.run.frames, k = tt / c.run.frame_every - 1;
  if (k <= 0) return F[0];
  if (k >= F.length - 1) return F[F.length - 1];
  const i = Math.floor(k), u = k - i, a = F[i], b = F[i + 1];
  let da = b[2] - a[2];
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + da * u, a[3] + (b[3] - a[3]) * u];
}
function decisionAt(c, tt) {
  const d = c.decF; let lo = 0, hi = d.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d[m] <= tt) lo = m; else hi = m - 1; }
  return lo;
}
function visitedCount(c, tt) {
  const v = c.visitFrames; let lo = 0, hi = v.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (v[m] <= tt) lo = m + 1; else hi = m; }
  return lo;
}
// live numbers of a car at time tt (frozen at its last frame once its run has ended)
function liveOf(c, tt) {
  const r = c.run, f = r.frames[frameIdx(c, tt)], early = tt < r.frame_every;
  // poses are sampled every 2 sim frames: a run that ends on an odd frame has its final score only in run.score
  if (tt >= r.sim_frames) return { score: r.score, tiles: r.visit_order.length, speed: f[4], done: true };
  return { score: early ? 0 : f[6], tiles: early ? 0 : f[5], speed: early ? 0 : f[4], done: false };
}
const timelineCar = () => cars.reduce((a, b) => (b.run.sim_frames > a.run.sim_frames ? b : a));

// ---------------- the track (canvas 2D) ----------------
function freeRect() {
  const W = cv.clientWidth, H = cv.clientHeight, top = cv.getBoundingClientRect().top;
  const board = mode === 'race' ? $('#board').getBoundingClientRect() : null;
  if (window.innerWidth < 900) {
    const hb = $('#hdr').getBoundingClientRect().bottom - top;
    const bot = board && board.height ? board.top - top - 6 : H - 8;     // standings card sits at the bottom of the stage
    return { x: 8, y: hb + 6, w: W - 16, h: bot - hb - 6 };
  }
  const hdr = $('#hdr').getBoundingClientRect(), pan = $('#panel').getBoundingClientRect(), bar = $('#bar').getBoundingClientRect();
  const x = 16, y = hdr.bottom + 8, right = pan.left - 16, bottom = bar.top - 8;
  if (!board || !board.height) return { x, y, w: right - x, h: bottom - y };
  // with the standings card: whichever free area is larger, below it or to its right
  const below = { x, y: board.bottom + 8, w: right - x, h: bottom - board.bottom - 8 };
  const beside = { x: board.right + 8, y, w: right - board.right - 8, h: bottom - y };
  const [bx0, by0, bx1, by1] = TR.bbox, sc = r => Math.min(r.w / (bx1 - bx0), r.h / (by1 - by0));
  return sc(below) >= sc(beside) ? below : beside;
}
// view: scroll-wheel zoom (both views) and drag-to-pan (whole-track view only, once zoomed in)
let zoom = 1, pan = null, camC = null, lastCam = null;
const ZOOM_MIN = 0.4, ZOOM_MAX = 12;
function resetView() { zoom = 1; pan = null; camC = null; }
// race: the camera rides with the leader (best placed car that is still running)
function leaderIdx(tt) { const st = standings(tt), live = st.find(r => !r.done); return (live || st[0]).i; }
function camTarget(poses, tt) { return mode === 'race' ? poses[leaderIdx(tt)] : poses[focus]; }
function camera(poses, tt) {
  const fr = freeRect(), race = mode === 'race';
  let s, cx, cy;
  if (follow) {
    // single car: close-up (75 units across); race: wider (170 units) so the cars behind the leader stay in view
    s = Math.min(fr.w, fr.h) / (race ? 170 : 75) * zoom;
    const p = camTarget(poses, tt);
    // glide to a new leader instead of jumping (snap when paused, scrubbing, or far away)
    if (!camC || !playing || Math.hypot(p[0] - camC[0], p[1] - camC[1]) > 200) camC = [p[0], p[1]];
    else { camC[0] += (p[0] - camC[0]) * 0.12; camC[1] += (p[1] - camC[1]) * 0.12; }
    cx = camC[0]; cy = camC[1];
  } else {
    const [x0, y0, x1, y1] = TR.bbox, m = 10;
    s = Math.min(fr.w / (x1 - x0 + 2 * m), fr.h / (y1 - y0 + 2 * m)) * zoom;
    [cx, cy] = pan || [(x0 + x1) / 2, (y0 + y1) / 2];
    camC = null;
  }
  return lastCam = { s, fr, cx, cy, ox: fr.x + fr.w / 2 - cx * s, oy: fr.y + fr.h / 2 + cy * s };   // screen = (ox + s x, oy − s y)
}
function setupZoom() {
  const rel = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('wheel', e => {
    if (!cars.length || !lastCam) return;
    e.preventDefault();
    const nz = Math.max(follow ? ZOOM_MIN : 1, Math.min(ZOOM_MAX, zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015))));
    if (nz === zoom) return;
    if (!follow) {
      if (nz <= 1) pan = null;
      else {   // keep the point under the cursor where it is
        const { s, fr, ox, oy } = lastCam, [mx, my] = rel(e), wx = (mx - ox) / s, wy = (oy - my) / s, s2 = s * nz / zoom;
        pan = [wx - (mx - fr.x - fr.w / 2) / s2, wy + (my - fr.y - fr.h / 2) / s2];
      }
    }
    zoom = nz; render();
  }, { passive: false });
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (follow || zoom <= 1 || !lastCam) return;
    drag = { p: rel(e), c: [lastCam.cx, lastCam.cy] }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) { cv.style.cursor = !follow && zoom > 1 ? 'grab' : ''; return; }
    const [mx, my] = rel(e), s = lastCam.s;
    pan = [drag.c[0] - (mx - drag.p[0]) / s, drag.c[1] + (my - drag.p[1]) / s]; render();
  });
  const end = () => { drag = null; cv.style.cursor = !follow && zoom > 1 ? 'grab' : ''; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', () => { resetView(); render(); });
}

function drawCarBody(pose) {
  ctx.save();
  ctx.translate(pose[0], pose[1]); ctx.rotate(pose[2]); ctx.scale(SIZE, SIZE);
  ctx.fillStyle = '#000';
  WHEELPOS.forEach(([wx, wy], i) => {
    ctx.save(); ctx.translate(wx, wy); if (i < 2) ctx.rotate(pose[3]); ctx.fillRect(-14, -27, 28, 54); ctx.restore();
  });
  ctx.fillStyle = 'rgb(204,0,0)';
  HULL.forEach(poly => { ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); });
  ctx.restore();
}
// ring + heading arrow around a car, in screen space
function drawMarker(sx, sy, ang, col, r, withArrow) {
  const hx = -Math.sin(ang), hy = -Math.cos(ang);          // heading on screen
  ctx.lineWidth = r > 14 ? 5 : 4; ctx.strokeStyle = 'rgba(255,255,253,.9)';
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 2 * Math.PI); ctx.stroke();
  ctx.lineWidth = r > 14 ? 3 : 2.4; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 2 * Math.PI); ctx.stroke();
  if (!withArrow) return;
  const px = sx + hx * (r + 9), py = sy + hy * (r + 9), nx = -hy, ny = hx;
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(255,255,253,.9)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(sx + hx * (r + 1) + nx * 7, sy + hy * (r + 1) + ny * 7);
  ctx.lineTo(sx + hx * (r + 1) - nx * 7, sy + hy * (r + 1) - ny * 7);
  ctx.closePath(); ctx.stroke(); ctx.fill();
}
// outcome badge for a car whose run has ended: flag (lap / almost), cross (off map), pause (stuck / time)
function drawBadge(x, y, outcome) {
  const r = 9;
  ctx.fillStyle = OUTCOME_COL[outcome]; ctx.strokeStyle = '#FFFFFD'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  const ink = outcome === 'almost_lap' ? '#1C2127' : '#FFFFFD';
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath();
  if (outcome === 'lap' || outcome === 'almost_lap') {
    ctx.moveTo(x - 3, y + 5); ctx.lineTo(x - 3, y - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3, y - 5); ctx.lineTo(x + 4.5, y - 2.5); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill();
  } else if (outcome === 'off_map') {
    ctx.moveTo(x - 3.5, y - 3.5); ctx.lineTo(x + 3.5, y + 3.5); ctx.moveTo(x + 3.5, y - 3.5); ctx.lineTo(x - 3.5, y + 3.5); ctx.stroke();
  } else {
    ctx.fillRect(x - 3.5, y - 4, 2.4, 8); ctx.fillRect(x + 1.1, y - 4, 2.4, 8);
  }
}

function drawTrack(tt) {
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const tr = TR.track, fc = fcar(), poses = cars.map(c => poseAt(c, tt)), cam = camera(poses, tt), s = cam.s;
  const race = mode === 'race';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = rgb(tr.bg_color); ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * cam.ox, dpr * cam.oy);   // world coords, y up

  ctx.fillStyle = rgb(tr.grass_color); ctx.fill(TR.grass);
  ctx.fillStyle = rgb(tr.road_color); ctx.fill(TR.road);
  ctx.strokeStyle = rgb(tr.road_color); ctx.lineWidth = 0.6 / s; ctx.stroke(TR.road);   // hide hairline seams
  // visited tiles of the focused car
  const nv = visitedCount(fc, tt), vkey = focus + ':' + nv;
  if (vkey !== TR.visitedKey) {
    const p = new Path2D();
    for (let i = 0; i < nv; i++) p.addPath(TR.tilePaths[fc.run.visit_order[i][0]]);
    TR.visitedPath = p; TR.visitedKey = vkey;
  }
  ctx.fillStyle = 'rgba(249, 239, 201, 0.6)'; ctx.fill(TR.visitedPath);
  for (const [col, p] of Object.entries(TR.kerbs)) { ctx.fillStyle = col; ctx.fill(p); }
  // start / finish line on tile 0 (its first edge)
  const t0 = tr.tiles[0], [ax, ay] = t0[0], [bx, by] = t0[1], nSeg = 8;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < nSeg; i++) {
    ctx.strokeStyle = i % 2 ? '#1C2127' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(ax + (bx - ax) * i / nSeg, ay + (by - ay) * i / nSeg);
    ctx.lineTo(ax + (bx - ax) * (i + 1) / nSeg, ay + (by - ay) * (i + 1) / nSeg);
    ctx.stroke();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const order = cars.map((_, i) => i).filter(i => i !== focus).concat([focus]);   // focused car on top
  // race trails: one solid line per car in its model's colour (the same as its dot in the standings), on a light halo so
  // dark and grey colours still read on the asphalt; the focused car's trail is thicker, ended cars are faded
  order.forEach(ci => {
    const c = cars[ci], F = c.run.frames, kEnd = Math.min(F.length - 1, Math.floor(tt / c.run.frame_every) - 1);
    if (kEnd < 1) return;
    if (!race) {   // a single model: the trail is coloured by the action taken (as before)
      ctx.lineWidth = (follow ? 4 : 2.6) / s;
      let k = 0;
      while (k < kEnd) {
        const a = c.frameAct[k + 1];
        ctx.strokeStyle = ACT_COL[a] === '#C9C8C2' ? '#8E8C85' : ACT_COL[a];
        ctx.beginPath(); ctx.moveTo(F[k][0], F[k][1]);
        while (k < kEnd && c.frameAct[k + 1] === a) { k++; ctx.lineTo(F[k][0], F[k][1]); }
        ctx.stroke();
      }
      return;
    }
    const w = (ci === focus ? (follow ? 4 : 2.6) : (follow ? 2.4 : 1.6)) / s;
    ctx.globalAlpha = race && liveOf(c, tt).done ? 0.5 : 1;
    ctx.beginPath(); ctx.moveTo(F[0][0], F[0][1]);
    for (let k = 1; k <= kEnd; k++) ctx.lineTo(F[k][0], F[k][1]);
    ctx.strokeStyle = 'rgba(255,255,253,.7)'; ctx.lineWidth = w + 2 / s; ctx.stroke();
    ctx.strokeStyle = CAR_COL[c.id] || '#F2B705'; ctx.lineWidth = w; ctx.stroke();
    ctx.globalAlpha = 1;
  });
  // the cars, real geometry (ended cars faded)
  order.forEach(ci => { ctx.globalAlpha = race && liveOf(cars[ci], tt).done ? 0.5 : 1; drawCarBody(poses[ci]); });
  ctx.globalAlpha = 1;
  // markers in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tiny = s * 5 < 24;
  if (!race) {
    if (tiny) drawMarker(cam.ox + s * poses[0][0], cam.oy - s * poses[0][1], poses[0][2], '#F2B705', 17, true);
    return;
  }
  const labels = [];
  ctx.font = '700 12px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
  order.forEach(ci => {
    const c = cars[ci], p = poses[ci], sx = cam.ox + s * p[0], sy = cam.oy - s * p[1], done = liveOf(c, tt).done;
    const r = tiny ? (ci === focus ? 17 : 12) : 0;
    ctx.globalAlpha = done ? 0.5 : 1;
    if (tiny) drawMarker(sx, sy, p[2], CAR_COL[c.id], r, ci === focus && !done);
    ctx.globalAlpha = 1;
    if (done) drawBadge(sx - (r || 14) * 0.75, sy - (r || 14) * 0.75, c.run.outcome);
    labels.push({ ci, sx, sy, r: r || 16, done });
  });
  // short-name pills, nudged down when they would overlap (all cars start on the same spot)
  const placed = [];
  labels.sort((a, b) => a.sy - b.sy).forEach(L => {
    const c = cars[L.ci], text = short(c.id), w = ctx.measureText(text).width + 12, h = 18;
    let x = L.sx + L.r + 5, y = L.sy - h / 2;
    for (let n = 0; n < 8 && placed.some(q => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y); n++) y += h + 2;
    placed.push({ x, y, w, h });
    ctx.globalAlpha = L.done ? 0.6 : 1;
    ctx.fillStyle = CAR_COL[c.id]; ctx.strokeStyle = 'rgba(255,255,253,.95)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAR_INK[c.id] || '#FFFFFD'; ctx.fillText(text, x + 6, y + h / 2 + 0.5);
    if (L.ci === focus) { ctx.strokeStyle = '#1C2127'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 10); ctx.stroke(); }
    ctx.globalAlpha = 1;
  });
}

// ---------------- the agent's view ----------------
function rowLabels(rows) {
  const L = getLang() === 'en';
  if (rows.length === 2) return L ? ['near (row 60)', 'far (row 40)'] : ['perto (linha 60)', 'longe (linha 40)'];
  return rows.map((r, j) => `${[T('near_s'), T('mid'), T('far_s')][j]} (${r})`);
}
function drawEye(i) {
  const run = frun(), d = run.decisions[i], cols = run.sprite.cols, sz = run.sprite.size;
  const dpr = window.devicePixelRatio || 1, W = eye.clientWidth || 384;
  if (eye.width !== Math.round(W * dpr)) { eye.width = eye.height = Math.round(W * dpr); }
  const k = eye.width / 96;                     // device px per image px
  ectx.setTransform(1, 0, 0, 1, 0, 0);
  ectx.imageSmoothingEnabled = false;
  ectx.drawImage(fcar().img, (i % cols) * sz, Math.floor(i / cols) * sz, sz, sz, 0, 0, eye.width, eye.height);
  const X = c => (c + 0.5) * k, Y = r => (r + 0.5) * k, u = dpr * Math.min(1, Math.max(0.8, W / 260));
  // car column
  ectx.strokeStyle = '#286EE6'; ectx.lineWidth = 2.5 * u;
  ectx.beginPath(); ectx.moveTo(X(48), Y(63)); ectx.lineTo(X(48), Y(80)); ectx.stroke();
  const rows = run.scan_rows, lbls = rowLabels(rows);
  rows.forEach((row, j) => {
    ectx.strokeStyle = '#F2B705'; ectx.lineWidth = 2.5 * u;
    ectx.beginPath(); ectx.moveTo(0, Y(row)); ectx.lineTo(eye.width, Y(row)); ectx.stroke();
    ectx.lineWidth = 2 * u;
    [36, 44, 52, 60].forEach(c => { ectx.beginPath(); ectx.moveTo(X(c), Y(row) - 6 * u); ectx.lineTo(X(c), Y(row) + 6 * u); ectx.stroke(); });
    const c = d.c[j];
    if (c !== null) {
      ectx.strokeStyle = '#E12323'; ectx.lineWidth = 2.6 * u;
      ectx.beginPath(); ectx.arc(X(c), Y(row), 7.5 * u, 0, 2 * Math.PI); ectx.stroke();
    }
    // label pill on the left edge, above its line (moved to the right edge if the red circle is under it)
    ectx.font = `600 ${12 * u}px Inter, system-ui, sans-serif`;
    const text = lbls[j], tw = ectx.measureText(text).width, pw = tw + 14 * u, ph = 19 * u, py = Y(row) - ph - 5 * u;
    let px = 6 * u;
    if (c !== null && X(c) - 9 * u < px + pw) px = eye.width - pw - 6 * u;
    ectx.fillStyle = 'rgba(28,33,39,.88)';
    ectx.beginPath(); ectx.roundRect(px, py, pw, ph, 4 * u); ectx.fill();
    ectx.fillStyle = '#F2B705'; ectx.textBaseline = 'middle'; ectx.fillText(text, px + 7 * u, py + ph / 2 + 0.5 * u);
  });
}

// ---------------- Q-table grids, per model ----------------
// rows = near bucket (row 60), columns = the next row's bucket (row 40), one grid per remaining state component
function gridSpec(ag) {
  const rows = ag.cfg.rows.length, sp = !!ag.cfg.speed, B = T('buckets'), S = T('speeds');
  const frames = [];
  if (rows === 2 && !sp) frames.push({ id: '0', group: 0, title: '', key: (n, c) => `${n},${c}` });
  else if (rows === 2) for (let v = 0; v < 3; v++) frames.push({ id: `${v}`, group: 0, title: T('speed_title')(S[v]), key: (n, c) => `${n},${c},${v}` });
  else for (let v = 0; v < (sp ? 3 : 1); v++) for (let g = 0; g < 6; g++)
    frames.push({ id: sp ? `${g},${v}` : `${g}`, group: v, title: T('far20_short')(B[g]), tip: T('far20_title')(B[g]), key: (n, c) => (sp ? `${n},${c},${g},${v}` : `${n},${c},${g}`) });
  const layout = rows === 2 ? (sp ? 'three' : 'one') : 'six';
  const frameOf = s => (rows === 2 ? (sp ? `${s[2]}` : '0') : (sp ? `${s[2]},${s[3]}` : `${s[2]}`));
  const axes = T('axes')[rows === 2 ? (sp ? 'r2s' : 'r2') : (sp ? 'r3s' : 'r3')];
  return { frames, layout, tabs: rows === 3 && sp, frameOf, groupOf: s => (rows === 3 && sp ? s[3] : 0), axes };
}
let cells = {}, frameEls = {}, groupEls = [], SPEC = null;
function buildGrids() {
  const ag = fag(), wrap = $('#qgrids'); wrap.innerHTML = ''; cells = {}; frameEls = {}; groupEls = [];
  SPEC = gridSpec(ag);
  const B = T('buckets'), Q = ag.Q, nmax = ag.nmax, card = hex('#FFFFFD'), shade = hex('#CDC8BC');
  const nTxt = T({ mc_every: 'n_every', mc_first: 'n_first', q_learning: 'n_q' }[ag.file.method]);
  wrap.className = 'qg-' + SPEC.layout;
  const groups = {};
  SPEC.frames.forEach(fr => {
    let gEl = groups[fr.group];
    if (!gEl) { gEl = groups[fr.group] = document.createElement('div'); gEl.className = 'qgroup'; wrap.appendChild(gEl); groupEls[fr.group] = gEl; }
    const g = document.createElement('div'); g.className = 'qg';
    let html = fr.title ? `<div class="gt" title="${fr.tip || fr.title}">${fr.title}</div>` : '';
    html += '<div class="grid">';
    for (let n = 0; n < 6; n++) {
      html += `<div class="rl">${B[n]}</div>`;
      for (let c = 0; c < 6; c++) {
        const key = fr.key(n, c), e = Q[key];
        if (!e) { html += `<div class="cell never" data-k="${key}" title="${key} · ${T('never')}"></div>`; continue; }
        const tot = e.n.reduce((a, b) => a + b, 0), w = 0.25 + 0.75 * Math.log1p(tot) / Math.log1p(nmax);
        const a = argmax(e.q);
        html += `<div class="cell" data-k="${key}" title="${key} · ${T('actions')[a]} · n = ${tot}" style="background:${rgb(mix(shade, card, w))}">${arrowSVG(a)}</div>`;
      }
    }
    html += '<div></div>' + B.map(b => `<div class="cl">${b}</div>`).join('') + '</div>';
    g.innerHTML = html; gEl.appendChild(g); frameEls[fr.id] = g;
  });
  wrap.querySelectorAll('.cell').forEach(c => { cells[c.dataset.k] = c; });
  $('#qhead').textContent = T('qhead')(ag.file.n_states, ag.file.visited);
  // speed tabs (3 rows + speed): follow the current state's speed, a click pins a tab
  const tabs = $('#qtabs');
  tabs.classList.toggle('hidden', !SPEC.tabs);
  if (SPEC.tabs) {
    tabs.innerHTML = '<div class="seg">' + T('speeds').map((s, v) => `<button data-tab="${v}">${s}</button>`).join('') + '</div>' +
      `<button class="linkish" data-act="follow-state">${T('follow_state')}</button>`;
  }
  $('#legend-actions').innerHTML = T('legend_simple')(arrowSVG(3)).replace(/<span>[^<]*= [^<]*<\/span>$/, '') +
    `<span>${SPEC.axes}</span><span class="muted">${T('shade')} · ${nTxt}</span>`;
  curKey = null;
}
function showGroup(v) {
  groupEls.forEach((g, i) => g.classList.toggle('hidden', i !== v));
  document.querySelectorAll('#qtabs [data-tab]').forEach(b => b.classList.toggle('on', +b.dataset.tab === v));
  const fs = document.querySelector('#qtabs [data-act="follow-state"]');
  if (fs) fs.classList.toggle('hidden', pinnedTab === null);
}

function updatePanel(i) {
  const run = frun(), ag = fag(), d = run.decisions[i], key = d.s.join(','), e = ag.Q[key];
  drawEye(i);
  const pos = T('road_pos'), sp = T('speeds'), nr = run.scan_rows.length;
  const words = nr === 2 ? [T('near_w'), T('far_w')] : [T('near_s'), T('mid'), T('far_s')];
  let html = '';
  for (let j = 0; j < nr; j++) html += `<dt>${words[j]} <span class="rowno">(${run.scan_rows[j]})</span></dt><dd>${pos[d.s[j]]}</dd>`;
  html += run.speed_in_state
    ? `<dt>${T('speed_w')}</dt><dd>${sp[d.s[nr]]} <span class="muted">(${num(d.v)})</span></dd>`
    : `<dt>${T('speed_w')}</dt><dd class="info">${num(d.v)} <span class="muted">(${T('not_in_state')})</span></dd>`;
  $('#state-line').innerHTML = html;
  // current state: cell outline + accent border on its grid; the speed tab follows the state unless pinned
  document.querySelectorAll('.cell.cur').forEach(c => c.classList.remove('cur'));
  document.querySelectorAll('.qg.curg').forEach(c => c.classList.remove('curg'));
  if (cells[key]) cells[key].classList.add('cur');
  const fe = frameEls[SPEC.frameOf(d.s)]; if (fe) fe.classList.add('curg');
  showGroup(pinnedTab ?? SPEC.groupOf(d.s));
  curKey = key;
  const A = T('actions'); html = '';
  if (!e) {
    html = `<div class="unseen-msg">${T('unseen_bars')}</div>`;
  } else {
    const lo = Math.min(0, ...e.q), hi = Math.max(0, ...e.q), span = hi - lo || 1;   // normalised per state
    for (let j = 0; j < 5; j++) {
      const ch = j === d.a ? ' chosen' : '';
      const w = Math.max(2, 100 * (e.q[j] - lo) / span);
      html += `<span class="mk">${j === d.a ? '▶' : ''}</span>${arrowSVG(j)}<span class="${ch.trim()}">${A[j]}</span>`;
      if (e.n[j] === 0) html += `<span class="nt">${T('not_tried')}</span><span class="val nt">–</span>`;
      else html += `<div title="n = ${e.n[j]}"><div class="bar${ch}" style="width:${w}%;background:${ACT_COL[j]}"></div></div><span class="val${ch}">${num(e.q[j])}</span>`;
    }
  }
  $('#qbars').innerHTML = html;
  $('#action-line').innerHTML = `<b>${T('action')}: ${arrowSVG(d.a)} ${A[d.a]}</b> <span class="muted">${d.seen ? T('greedy') : T('unseen')}</span>`;
}

// ---------------- model box, subtitle, pool line ----------------
function modelBox() {
  const id = fcar().id, m = meta(id), race = mode === 'race';
  $('#pm-k').textContent = race ? T('focus_car') : T('model');
  $('#model-btn').querySelector('.dot').style.background = CAR_COL[id];
  $('#model-btn').classList.toggle('race', race);
  $('#model-name').textContent = `${m.short[getLang()]} · ${m.label[getLang()]}`;
  $('#model-line').innerHTML = `${T('states_n')(m.n_states)} · ` + T('model_line')(num(m.fair_test_mean, 0), m.six_seed_mean, m.six_seed_std) +
    ` · <span class="tag">${T('best_of_six')}</span>`;
  buildModelMenu();
}
function buildModelMenu() {
  const cur = mode === 'race' ? fcar().id : modelId, ids = mode === 'race' ? raceIds : AGENTS.map(a => a.id);
  $('#model-menu').innerHTML = ids.map(id => {
    const m = meta(id);
    return `<button role="option" data-model="${id}" aria-selected="${id === cur}" class="${id === cur ? 'on' : ''}">` +
      `<i class="dot" style="background:${CAR_COL[id]}"></i><span class="mm-t"><b>${m.short[getLang()]}</b> ${m.label[getLang()]}</span>` +
      `<span class="mm-s">${T('states_n')(m.n_states)} · ${T('test_short')(num(m.fair_test_mean, 0))} · ${T('mean_short')(m.six_seed_mean)}</span></button>`;
  }).join('') + `<button class="linkish mm-about" data-act="about-models">${T('about_models')}</button>`;
}
function toggleModelMenu(open) {
  const menu = $('#model-menu'), o = open ?? menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !o); $('#model-btn').setAttribute('aria-expanded', String(o));
}
function subtitle() {
  const el = $('#hdr .sub');
  if (mode === 'race') { el.textContent = T('race_sub')(cars.length, seed) + ' · ' + T('race_note'); return; }
  const f = AG[modelId].file, c = f.config;
  let s = `${T('method_name')[f.method]} · ${T('states_n')(f.n_states)} · γ = ${fmtG(c.gamma)}`;
  if (f.method === 'q_learning') s += ` · α = ${num(c.alpha, 1)}`;
  el.textContent = s;
}
function poolLine() {
  if (mode === 'race') { $('#pool-line').textContent = T('race_note'); return; }
  const idx = AG[modelId].index, pool = idx.runs.filter(r => !r.test_track), n = pool.length;
  if (!n) { $('#pool-line').textContent = ''; return; }
  const laps = pool.filter(r => r.outcome === 'lap').length, almost = pool.filter(r => r.lap >= 0.95).length;
  $('#pool-line').textContent = modelId === DEFAULT_ID ? T('pool_line')(n, pct(laps / n), pct(almost / n)) : T('pool_counts')(n, laps, almost);
}

// ---------------- race: standings card ----------------
let boardOpen = false;
function standings(tt) {
  return cars.map((c, i) => ({ i, c, ...liveOf(c, tt) }))
    .sort((a, b) => b.tiles - a.tiles || b.score - a.score);
}
function buildBoard() {
  const board = $('#board');
  board.classList.toggle('hidden', mode !== 'race');
  if (mode !== 'race') return;
  $('#board-rows').innerHTML = cars.map((c, i) =>
    `<button class="brow" data-focus="${i}"><span class="bp"></span><i class="dot" style="background:${CAR_COL[c.id]}"></i>` +
    `<b class="bn">${short(c.id)}</b><span class="bs"></span><span class="bl"></span><span class="bo"></span></button>`).join('');
  board.classList.toggle('open', boardOpen);
}
// desktop: the standings card sits a constant 10 px under the title card, whatever the title's height
function placeBoard() {
  const b = $('#board');
  if (mode !== 'race' || window.innerWidth < 900) { b.style.top = ''; return; }
  const top = Math.round($('#hdr').getBoundingClientRect().bottom - $('#stage').getBoundingClientRect().top + 10) + 'px';
  if (b.style.top !== top) b.style.top = top;
}
function updateBoard(tt) {
  if (mode !== 'race') return;
  placeBoard();
  const rows = $('#board-rows').children, st = standings(tt), out = T('outcome_short');
  st.forEach((r, rank) => {
    const el = rows[r.i];
    el.style.order = rank; el.classList.toggle('on', r.i === focus); el.classList.toggle('done', r.done);
    el.querySelector('.bp').textContent = T('pos')(rank + 1);
    el.querySelector('.bs').textContent = num(r.score, 0);
    el.querySelector('.bl').textContent = pct(r.tiles / r.c.run.n_tiles);
  });
  $('#board-line').innerHTML = st.map((r, k) => `<span><b>${T('pos')(k + 1)}</b> <i class="dot" style="background:${CAR_COL[r.c.id]}"></i>${short(r.c.id)}</span>`).join(' · ') +
    '<svg class="ic caret"><use href="#i-caret"/></svg>';
}
function setFocus(i) {
  if (i === focus || i < 0 || i >= cars.length) return;
  focus = i; pinnedTab = null;
  buildGrids(); modelBox(); setupTimeline(); render(true);
}

// ---------------- stats, timeline, result ----------------
function updateStats(i) {
  const run = frun(), lv = liveOf(fcar(), t);
  $('#st-score').textContent = num(lv.score);
  $('#st-fair').textContent = (run.sim_frames > FAIR_FRAMES && t >= FAIR_FRAMES) ? T('at_limit')(num(run.score_fair)) : '';
  $('#st-lap').textContent = pct(lv.tiles / run.n_tiles);
  $('#st-dec').textContent = `${i + 1}/${run.n_decisions}`;
  $('#st-speed').textContent = num(lv.speed);
  $('#st-track').textContent = seed;
  $('#st-track-kind').textContent = run.test_track ? T('test_track_lbl') : T('unseen_track');
  const sc = $('#scrub'); if (!sc.matches(':active')) sc.value = decisionAt(timelineCar(), t);
}
function setupTimeline() {
  const tc = timelineCar(), n = tc.run.n_decisions;
  const sc = $('#scrub'); sc.max = n - 1; sc.value = decisionAt(tc, t);
  const lm = $('#limit-mark');
  if (tEnd > FAIR_FRAMES) {
    const frac = (FAIR_FRAMES / 4) / (n - 1);     // 237.5 decisions
    lm.style.left = `calc(${frac * 100}% + ${(0.5 - frac) * 16}px)`;  // match the thumb travel
    lm.classList.remove('hidden');
  } else lm.classList.add('hidden');
}
function showResult() {
  const box = $('#result'), run = frun();
  box.classList.toggle('race', mode === 'race');
  if (mode === 'race') {
    $('#res-title').textContent = T('standings');
    box.style.setProperty('--oc', CAR_COL[standings(tEnd)[0].c.id]);
    $('#res-scores').textContent = ''; $('#res-meta').textContent = T('race_note');
    const lead = cars.reduce((a, b) => (b.run.score_fair > a.run.score_fair ? b : a));
    const out = T('outcome_short');
    let h = `<table><thead><tr><th></th><th>${T('col_car')}</th><th class="n">${T('col_score')}</th><th class="n">${T('col_fair')}</th>` +
      `<th class="n">${T('col_lap')}</th><th class="n hide-s">${T('col_dec')}</th><th>${T('col_out')}</th></tr></thead><tbody>`;
    standings(tEnd).forEach((r, k) => {
      const R = r.c.run, isLead = r.c === lead;
      h += `<tr><td>${T('pos')(k + 1)}</td><td><i class="dot" style="background:${CAR_COL[r.c.id]}"></i><b>${short(r.c.id)}</b> <span class="muted hide-s lbl">${label(r.c.id)}</span></td>` +
        `<td class="n">${num(R.score)}</td><td class="n${isLead ? ' lead' : ''}">${num(R.score_fair)}${isLead ? ` <span class="star" title="${T('at_limit_lead')}">★</span>` : ''}</td>` +
        `<td class="n">${pct(R.lap)}</td><td class="n hide-s">${R.n_decisions}</td><td><i class="oc" style="background:${OUTCOME_COL[R.outcome]}"></i>${out[R.outcome]}</td></tr>`;
    });
    h += `</tbody></table><p class="small muted">★ ${T('at_limit_lead')}: ${short(lead.id)} (${num(lead.run.score_fair)})</p>`;
    $('#res-table').innerHTML = h;
  } else {
    $('#res-title').textContent = T('outcome')[run.outcome];
    box.style.setProperty('--oc', OUTCOME_COL[run.outcome]);
    $('#res-scores').textContent = run.sim_frames > FAIR_FRAMES
      ? T('result_scores')(num(run.score), num(run.score_fair)) : T('result_scores_early')(num(run.score));
    $('#res-meta').textContent = T('result_meta')(pct(run.lap, 0), run.n_decisions);
    $('#res-table').innerHTML = '';
  }
  box.classList.remove('hidden');
  $('#app').classList.toggle('race-done', mode === 'race');
  $('#res-race span').textContent = mode === 'race' ? T('change_cars_btn') : T('race');
  $('.res-x').title = T('result_close'); $('.res-x').setAttribute('aria-label', T('result_close'));
  syncShowResult();
}

// ---------------- test-tracks menu ----------------
let THUMBS = null;
async function openTests() {
  $('#tests').classList.remove('hidden');
  if (THUMBS === null) {
    THUMBS = {};
    try { const r = await fetch(DATA.thumbs()); if (r.ok) THUMBS = await r.json(); } catch (e) { /* optional */ }
  }
  renderTests();
}
function thumbSVG(sd) {
  const pts = THUMBS[sd];
  if (!pts || !pts.length) return '<svg viewBox="0 0 10 10"></svg>';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const m = 22, size = Math.max(x1 - x0, y1 - y0) + 2 * m, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(x - cx).toFixed(1)} ${(-(y - cy)).toFixed(1)}`).join('') + 'Z';
  const [sx, sy] = pts[0];
  return `<svg viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true">` +
    `<path d="${d}" fill="none" stroke="#666666" stroke-width="${size / 18}" stroke-linejoin="round"/>` +
    `<circle cx="${(sx - cx).toFixed(1)}" cy="${(-(sy - cy)).toFixed(1)}" r="${size / 28}" fill="#F2B705" stroke="#1C2127" stroke-width="${size / 110}"/></svg>`;
}
function renderTests() {
  if (!cars.length) return;
  const out = T('outcome_short'), id = fcar().id;
  // the selected (or focused) model's fair-test scores, best first
  const tests = AG[id].index.runs.filter(r => r.test_track).sort((a, b) => b.score_fair - a.score_fair);
  $('#tests-sub-model').textContent = T('tests_model')(`${short(id)} · ${label(id)}`);
  $('#tests-grid').innerHTML = tests.map(r =>
    `<button class="tcard${seed === r.seed ? ' cur' : ''}" data-seed="${r.seed}">${thumbSVG(r.seed)}` +
    `<span class="ts"><b>${num(r.score_fair)}</b> ${T('fair_unit')}</span><span class="tn">${T('track')} ${r.seed}</span>` +
    `<span class="to"><i style="background:${OUTCOME_COL[r.outcome]}"></i>${out[r.outcome]} · ${pct(r.lap)}</span></button>`).join('');
}

// ---------------- race chooser ----------------
let chosen = null;
function openRacePick() {
  // race: the current cars; one model: that model plus the first of the default line-up, 4 cars in all
  chosen = new Set(mode === 'race' && raceIds ? raceIds : [modelId, ...RACE_DEFAULT.filter(id => id !== modelId)].filter(Boolean).slice(0, 4));
  renderChips();
  $('#race-exit').classList.toggle('hidden', mode !== 'race');
  $('#racepick').classList.remove('hidden');
}
function renderChips() {
  $('#race-chips').innerHTML = AGENTS.map(m => {
    const on = chosen.has(m.id);
    return `<button class="chip${on ? ' on' : ''}" data-chip="${m.id}" aria-pressed="${on}"><i class="dot" style="background:${CAR_COL[m.id]}"></i>` +
      `<span><b>${m.short[getLang()]}</b> ${m.label[getLang()]}<small>${T('states_n')(m.n_states)} · ${T('test_short')(num(m.fair_test_mean, 0))} · ${T('mean_short')(m.six_seed_mean)}</small></span></button>`;
  }).join('');
  $('#race-go').disabled = chosen.size < 2;
}
async function startRaceFromPick() {
  const ids = AGENTS.map(a => a.id).filter(id => chosen.has(id));
  if (ids.length < 2) return;
  closeModals();
  await Promise.all(ids.map(loadAgent));
  const common = commonSeeds(ids);
  const sd = common.includes(seed) ? seed : pickRandom(common);
  const keep = cars.length ? fcar().id : null;
  showRace(ids, sd, { focusId: ids.includes(keep) ? keep : null });
}
function exitRace() {
  closeModals();
  if (mode !== 'race') return;
  showSingle(fcar().id, seed);
}
function syncRaceBtn() { $('#btn-race').setAttribute('aria-pressed', String(mode === 'race')); }

// ---------------- model switching ----------------
async function setModel(id) {
  toggleModelMenu(false);
  if (mode === 'race') { const i = cars.findIndex(c => c.id === id); if (i >= 0) setFocus(i); return; }
  if (id === modelId) return;
  await loadAgent(id);
  let sd = seed;
  if (!hasSeed(id, sd)) {
    sd = pickRandom(AG[id].index.runs.filter(r => !r.test_track).map(r => r.seed));
    toast(T('track_missing')(seed, label(id), sd));
  }
  showSingle(id, sd);
}
function cycleModel() {
  if (mode === 'race') { setFocus((focus + 1) % cars.length); return; }
  const ids = AGENTS.map(a => a.id);
  setModel(ids[(ids.indexOf(modelId) + 1) % ids.length]);
}

// ---------------- render loop ----------------
function render(force = false) {
  if (!cars.length) return;
  drawTrack(t);
  const i = decisionAt(fcar(), t);
  if (i !== curDec || force) { curDec = i; updatePanel(i); }
  updateStats(i);
  updateBoard(t);
  if (t >= tEnd && !resultShown) { resultShown = true; showResult(); }
}
function tick(ts) {
  if (lastTs !== null && playing && cars.length) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    t = Math.min(tEnd, t + dt * FPS * speedMul);
    if (t >= tEnd) { playing = false; updatePlayBtn(); }
    render();
  }
  else if (cars.length) placeBoard();   // paused: still keep the standings card under the title (resize, fonts)
  lastTs = ts;
  requestAnimationFrame(tick);
}

// ---------------- controls ----------------
function updatePlayBtn() {
  $('#btn-play use').setAttribute('href', playing ? '#i-pause' : '#i-play');
  $('#btn-play').title = (playing ? T('pause') : T('play')) + ' (espaço / space)';
  $('#btn-play').setAttribute('aria-label', playing ? T('pause') : T('play'));
}
// close the result card but keep the race finished (so it does not pop up again); the standings card returns
function dismissResult() { $('#result').classList.add('hidden'); $('#app').classList.remove('race-done'); syncShowResult(); }
function syncShowResult() { $('#btn-show-result').classList.toggle('hidden', !(resultShown && mode === 'race' && $('#result').classList.contains('hidden'))); }
function hideResult() { resultShown = false; $('#result').classList.add('hidden'); $('#app').classList.remove('race-done'); syncShowResult(); }
function togglePlay() {
  if (!cars.length) return;
  if (!playing && t >= tEnd) { t = 0; hideResult(); }
  playing = !playing; updatePlayBtn(); render();
}
function seekDecision(i) {
  const tc = timelineCar();
  i = Math.max(0, Math.min(tc.run.n_decisions - 1, i));
  t = tc.decF[i];
  if (resultShown) hideResult();
  render();
}
function setSpeed(v) {
  speedMul = v;
  document.querySelectorAll('#speeds button').forEach(b => b.classList.toggle('on', +b.dataset.speed === v));
}
function setFollow(v) {
  follow = v; resetView(); $('#btn-follow').setAttribute('aria-pressed', String(v)); render();
}
function followLabel() {   // race: the button follows the leader
  const k = mode === 'race' ? 'follow_leader' : 'follow';
  $('#btn-follow span').textContent = T(k); $('#btn-follow').title = T(k) + ' (F)';
}
function newTrack() {
  const list = candidateSeeds();
  const s = nextSeed && nextSeed !== seed && list.includes(nextSeed) ? nextSeed : pickRandom(list, [seed]);
  if (mode === 'race') showRace(raceIds, s, { focusId: fcar().id }); else showSingle(modelId, s);
}
function closeModals() { document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')); }
function aboutModelsHTML() {
  return `<h2 id="about-models">${T('models_h')}</h2><p>${T('models_intro')}</p><div class="mcards">` + AGENTS.map(m => {
    const f = AG[m.id]?.file, c = f?.config || {};
    const rows = rowLabels(m.rows).join(' · ');
    const gl = c.grass_limit ?? null;
    return `<div class="mcard" id="mcard-${m.id}"><h3><i class="dot" style="background:${CAR_COL[m.id]}"></i>${m.short[getLang()]} · ${m.label[getLang()]}${m.default ? ' ★' : ''}</h3>` +
      `<dl><dt>${T('card_state')}</dt><dd>${T('card_rows')(rows, m.speed)} = ${T('states_n')(m.n_states)}, ${m.visited} ${getLang() === 'en' ? 'visited' : 'visitados'}</dd>` +
      `<dt>${T('card_method')}</dt><dd>${T('method_long')[m.method]}</dd>` +
      `<dt>${T('card_train')}</dt><dd>${T('train_line')(fmtG(m.gamma), m.episodes, f ? T('early_stop')(gl) : '…', m.seed)}${m.method === 'q_learning' ? ` · α = ${num(c.alpha ?? 0.1, 1)}` : ''}</dd>` +
      `<dt>${T('card_scores')}</dt><dd><b>${num(m.fair_test_mean)}</b> ${T('this_seed')} · ${T('six_mean')}: <b>${m.six_seed_mean} ± ${m.six_seed_std}</b><br><span class="muted">${T('best_of_six')}</span></dd></dl>` +
      `<p class="take">${T('takeaway')[m.id] || ''}</p></div>`;
  }).join('') + '</div>';
}
async function openAbout(scrollTo = null) {
  $('#about-body').innerHTML = T('about_html') + aboutModelsHTML();
  $('#about').classList.remove('hidden');
  await Promise.all(AGENTS.map(a => loadAgent(a.id).catch(() => {})));      // fills the early-stop text
  $('#about-body').innerHTML = T('about_html') + aboutModelsHTML();
  if (scrollTo) { const el = document.getElementById(scrollTo); if (el) el.scrollIntoView({ block: 'start' }); }
}
function applyLang() {
  const L = getLang();
  document.documentElement.lang = STR[L].locale;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.dataset.i18n); });
  document.querySelectorAll('#lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === L));
  document.querySelectorAll('#speeds button').forEach(b => { b.textContent = num(+b.dataset.speed, b.dataset.speed === '0.5' ? 1 : 0) + '×'; });
  followLabel();
  $('#btn-tests').title = T('test_tracks');
  $('#btn-race').title = T('race');
  document.title = L === 'en' ? 'Car Monte Carlo' : 'Carro Monte Carlo';
  updatePlayBtn();
  if (!$('#about').classList.contains('hidden')) $('#about-body').innerHTML = T('about_html') + aboutModelsHTML();
  if (!$('#racepick').classList.contains('hidden')) renderChips();
  if (cars.length) {
    buildGrids(); modelBox(); poolLine(); subtitle(); buildBoard();
    if (THUMBS) renderTests();
    if (resultShown && !$('#result').classList.contains('hidden')) showResult(); else syncShowResult();
    writeHash(); render(true);
  }
}
function toggleLang() { setLang(getLang() === 'pt' ? 'en' : 'pt'); applyLang(); }

function wire() {
  document.addEventListener('click', e => {
    // a click outside the result card (on the track, not on a control) closes it so the map can be seen
    if (resultShown && !$('#result').classList.contains('hidden') && !e.target.closest('#result, button, input, select, a, .modal')) dismissResult();
    const tc = e.target.closest('.tcard');
    if (tc) { closeModals(); const sd = +tc.dataset.seed; if (mode === 'race') showRace(raceIds, sd, { focusId: fcar().id }); else showSingle(modelId, sd); return; }
    const mo = e.target.closest('[data-model]'); if (mo) { setModel(mo.dataset.model); return; }
    const bf = e.target.closest('[data-focus]'); if (bf) { setFocus(+bf.dataset.focus); return; }
    const ch = e.target.closest('[data-chip]');
    if (ch) { const id = ch.dataset.chip; if (chosen.has(id)) chosen.delete(id); else chosen.add(id); renderChips(); return; }
    const tb = e.target.closest('[data-tab]');
    if (tb) { pinnedTab = +tb.dataset.tab; showGroup(pinnedTab); return; }
    if (!e.target.closest('.pm-pick')) toggleModelMenu(false);
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'new') newTrack();
    else if (act === 'close-result') dismissResult();
    else if (act === 'race-pick') { dismissResult(); openRacePick(); }
    else if (act === 'pick-all') { chosen = new Set(AGENTS.map(a => a.id)); renderChips(); }
    else if (act === 'pick-none') { chosen = new Set(); renderChips(); }
    else if (act === 'show-result') showResult();
    else if (act === 'replay') { t = 0; hideResult(); playing = true; updatePlayBtn(); render(); }
    else if (act === 'close-modal') closeModals();
    else if (act === 'follow-state') { pinnedTab = null; render(true); }
    else if (act === 'change-cars') openRacePick();
    else if (act === 'about-models') { toggleModelMenu(false); openAbout('about-models'); }
  });
  $('#model-btn').onclick = () => toggleModelMenu();
  $('#model-info').onclick = () => openAbout(`mcard-${fcar().id}`);
  $('#btn-race').onclick = () => (mode === 'race' ? exitRace() : openRacePick());
  $('#race-go').onclick = startRaceFromPick;
  $('#race-exit').onclick = exitRace;
  $('#board-line').onclick = () => { boardOpen = !boardOpen; $('#board').classList.toggle('open', boardOpen); $('#board-line').setAttribute('aria-expanded', String(boardOpen)); render(true); };
  $('#btn-play').onclick = togglePlay;
  $('#speeds').onclick = e => { const b = e.target.closest('button'); if (b) setSpeed(+b.dataset.speed); };
  $('#lang').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.lang !== getLang()) toggleLang(); };
  $('#btn-about').onclick = () => openAbout();
  $('#btn-tests').onclick = openTests;
  document.querySelectorAll('.modal').forEach(m => { m.onclick = e => { if (e.target === m) closeModals(); }; });
  $('#btn-follow').onclick = () => setFollow(!follow);
  const sc = $('#scrub');
  sc.addEventListener('input', () => { playing = false; updatePlayBtn(); seekDecision(+sc.value); });
  window.addEventListener('resize', () => render(true));
  setupZoom();
  new ResizeObserver(() => placeBoard()).observe($('#hdr'));   // title height changes (language, width) move the standings card
  window.addEventListener('hashchange', () => {
    const h = parseHash();
    const same = h.seed === seed && (h.race ? mode === 'race' && h.race.join() === raceIds.join() : mode === 'single' && h.model === modelId);
    if (!same) applyHash(h, { updateHash: false });
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input[type=range]') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'Escape') { closeModals(); toggleModelMenu(false); if (resultShown) dismissResult(); return; }
    if (document.querySelector('.modal:not(.hidden)')) return;
    if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k === 'n' || k === 'N') newTrack();
    else if (k === 'm' || k === 'M') cycleModel();
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); playing = false; updatePlayBtn(); seekDecision(decisionAt(timelineCar(), t) + (k === 'ArrowRight' ? 1 : -1)); }
    else if (k >= '1' && k <= '4') setSpeed([0.5, 1, 2, 4][+k - 1]);
    else if (k === 'l' || k === 'L') toggleLang();
    else if (k === 'f' || k === 'F') setFollow(!follow);
  });
  // the panel ends above the bottom bar, whatever height the bar wraps to
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--bar-h', $('#bar').offsetHeight + 'px');
    render(true);
  }).observe($('#bar'));
}

// On phones the secondary tools and the pool line move out of the sticky bottom bar into a card above the panel.
const MOVABLE = ['#speeds', '#btn-race', '#btn-tests', '#lang', '#btn-about', '#pool-line'];
const homes = new Map();
function placeTools() {
  const mobile = window.matchMedia('(max-width: 899px)').matches;
  const box = $('#mobile-tools');
  if (mobile) {
    if (box.childElementCount) return;
    const row = document.createElement('div'); row.className = 'mrow';
    MOVABLE.forEach(sel => {
      const el = $(sel); homes.set(sel, { parent: el.parentElement, next: el.nextSibling });
      (sel === '#pool-line' ? box : row).appendChild(el);
    });
    box.prepend(row);
  } else if (box.childElementCount) {
    [...MOVABLE].reverse().forEach(sel => { const h = homes.get(sel); h.parent.insertBefore($(sel), h.next); });
    box.innerHTML = '';
  }
}

async function main() {
  placeTools();
  window.matchMedia('(max-width: 899px)').addEventListener('change', () => { placeTools(); render(true); });
  AGENTS = (await fetch(DATA.agents()).then(r => r.json())).agents;
  DEFAULT_ID = (AGENTS.find(a => a.default) || AGENTS[0]).id;
  modelId = DEFAULT_ID;
  wire(); applyLang();
  requestAnimationFrame(tick);
  // first visit: one of the three best-looking test tracks with the default model; a hash still wins
  const h = parseHash();
  if (!location.hash.match(/(pista|track|corrida|race|modelo|model)=/)) h.seed = FIRST_SEEDS[Math.floor(Math.random() * FIRST_SEEDS.length)];
  await applyHash(h);
}
main();

// small hook for automated checks (screenshots, tests)
window.carApp = {
  seek: i => { playing = false; updatePlayBtn(); seekDecision(i); },
  show: (s, id) => showSingle(id || modelId || DEFAULT_ID, s),
  race: (ids, s) => showRace(ids, s),
  focus: i => setFocus(i),
  model: id => setModel(id),
  state: () => ({ seed, t, decision: curDec, playing, mode, model: modelId, focus: cars[focus]?.id, tEnd,
    stateKey: curKey, tab: pinnedTab, visibleTab: groupEls.findIndex(g => g && !g.classList.contains('hidden')) }),
  setT: tt => { playing = false; updatePlayBtn(); t = Math.min(tEnd, tt); hideResult(); render(true); },
  openTests,
};
