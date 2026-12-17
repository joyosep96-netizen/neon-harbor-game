"use strict";
// ============ NEON HARBOR — 오리지널 탑뷰 오픈월드 드라이빙 게임 ============
const cv = document.getElementById("c"), g = cv.getContext("2d");
const dark = document.createElement("canvas"), dg = dark.getContext("2d");
let W = innerWidth, H = innerHeight, DPR = 1;
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; dark.width = W; dark.height = H; }
addEventListener("resize", resize); resize();

// ---------- 월드 상수 ----------
const P = 400, R = 120, N = 8, SW = 20, WORLD = N * P + R;     // 격자 간격, 도로폭, 블록 수, 인도폭, 월드 크기
const cx = i => i * P + R / 2;                                  // i번째 도로 중심선
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];                   // 0동 1남 2서 3북
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => ((a - b + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 도시 생성 ----------
const PAL = ["#c0392b", "#8e44ad", "#2980b9", "#16a085", "#d35400", "#7f8c8d", "#2c3e50", "#e1a100", "#27ae60", "#4a5d78"];
const rnd = mulberry(20261217);
const blocks = [];
for (let i = 0; i < N; i++) {
  blocks[i] = [];
  for (let j = 0; j < N; j++) {
    const x = i * P + R, y = j * P + R, w = P - R, h = P - R;
    const plaza = (i === 3 && j === 3), park = plaza || rnd() < .13;
    const b = { x, y, w, h, park, plaza, bl: [], trees: [], solid: null };
    if (park) {
      for (let k = 0; k < 16; k++) b.trees.push({ x: x + SW + rnd() * (w - 2 * SW), y: y + SW + rnd() * (h - 2 * SW), r: 9 + rnd() * 8 });
    } else {
      const s = b.solid = { x: x + SW, y: y + SW, w: w - 2 * SW, h: h - 2 * SW };
      const cols = rnd() < .6 ? 2 : 1, rows = rnd() < .6 ? 2 : 1, gap = 12;
      const cw = (s.w - gap * (cols - 1)) / cols, ch = (s.h - gap * (rows - 1)) / rows;
      for (let a = 0; a < cols; a++) for (let c = 0; c < rows; c++) {
        const bx = s.x + a * (cw + gap), by = s.y + c * (ch + gap);
        const bld = { x: bx, y: by, w: cw, h: ch, color: PAL[(rnd() * PAL.length) | 0], ht: 10 + rnd() * 34, units: [] };
        for (let k = (rnd() * 4) | 0; k > 0; k--) bld.units.push({ x: bx + 10 + rnd() * Math.max(1, cw - 40), y: by + 10 + rnd() * Math.max(1, ch - 40), w: 14 + rnd() * 10, h: 10 + rnd() * 8 });
        b.bl.push(bld);
      }
    }
    blocks[i][j] = b;
  }
}
function inSolid(x, y) {
  const i = Math.floor(x / P), j = Math.floor(y / P);
  if (i < 0 || j < 0 || i >= N || j >= N) return x < 0 || y < 0 || x > WORLD || y > WORLD;
  const s = blocks[i][j].solid;
  return !!s && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
}
function onGrass(x, y) {
  const i = Math.floor(x / P), j = Math.floor(y / P);
  if (i < 0 || j < 0 || i >= N || j >= N) return false;
  const b = blocks[i][j]; return b.park && x > b.x + SW && y > b.y + SW;
}
function pushOut(e, rad) {   // 원(e,rad)을 건물/월드 경계 밖으로 밀어냄. 충돌 법선 반환
  let hit = null;
  const ci = Math.floor(e.x / P), cj = Math.floor(e.y / P);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const s = blocks[i][j].solid; if (!s) continue;
    const px = clamp(e.x, s.x, s.x + s.w), py = clamp(e.y, s.y, s.y + s.h);
    const dx = e.x - px, dy = e.y - py, d2 = dx * dx + dy * dy;
    if (d2 >= rad * rad) continue;
    let nx, ny, pen;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = rad - d; }
    else {
      const l = e.x - s.x, r = s.x + s.w - e.x, t = e.y - s.y, b = s.y + s.h - e.y, m = Math.min(l, r, t, b);
      if (m === l) { nx = -1; ny = 0; } else if (m === r) { nx = 1; ny = 0; } else if (m === t) { nx = 0; ny = -1; } else { nx = 0; ny = 1; }
      pen = m + rad;
    }
    e.x += nx * pen; e.y += ny * pen; hit = { nx, ny };
  }
  if (e.x < rad) { e.x = rad; hit = { nx: 1, ny: 0 }; }
  if (e.x > WORLD - rad) { e.x = WORLD - rad; hit = { nx: -1, ny: 0 }; }
  if (e.y < rad) { e.y = rad; hit = { nx: 0, ny: 1 }; }
  if (e.y > WORLD - rad) { e.y = WORLD - rad; hit = { nx: 0, ny: -1 }; }
  return hit;
}

// ---------- 오디오 (효과음 + 라디오) ----------
let ac = null, master = null, musicBus = null, delayN = null, bassF = null, noiseBuf = null, engine = null, siren = null;
let musicOn = localStorage.getItem("nhMusic") !== "off", musicTimer = null, mStep = 0, mNext = 0;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function initAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = .7; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const eo = ac.createOscillator(), ef = ac.createBiquadFilter(), ev = ac.createGain();
    eo.type = "sawtooth"; ef.type = "lowpass"; ef.frequency.value = 360; ev.gain.value = 0;
    eo.connect(ef); ef.connect(ev); ev.connect(master); eo.start(); engine = { o: eo, v: ev };
    const so = ac.createOscillator(), sv = ac.createGain(); so.type = "square"; sv.gain.value = 0;
    so.connect(sv); sv.connect(master); so.start(); siren = { o: so, v: sv };
    musicBus = ac.createGain(); musicBus.gain.value = musicOn ? 1 : 0; musicBus.connect(master);
    delayN = ac.createDelay(); delayN.delayTime.value = .29;
    const fb = ac.createGain(); fb.gain.value = .32; delayN.connect(fb); fb.connect(delayN);
    const dm = ac.createGain(); dm.gain.value = .45; delayN.connect(dm); dm.connect(musicBus);
    bassF = ac.createBiquadFilter(); bassF.type = "lowpass"; bassF.frequency.value = 520; bassF.connect(musicBus);
    mNext = ac.currentTime + .1; musicTimer = setInterval(musicTick, 50);
  } catch (e) {}
}
function tone(f, t, d, type, vol, dest) {
  const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = f;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(v); v.connect(dest || musicBus); o.start(t); o.stop(t + d + .02);
}
function noiseHit(t, d, vol, freq, type, dest) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = noiseBuf; f.type = type || "highpass"; f.frequency.value = freq;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f); f.connect(v); v.connect(dest || musicBus); s.start(t); s.stop(t + d + .02);
}
// 네온FM: Am - F - C - G, 104BPM 신스웨이브풍 (오리지널)
const BASS = [33, 29, 36, 31], PAD = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]];
const ARP = [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 2, 1, 0, 1];
function musicTick() {
  if (!ac || !musicOn) { if (ac) mNext = Math.max(mNext, ac.currentTime); return; }
  const STEP = 60 / 104 / 4;
  while (mNext < ac.currentTime + .2) {
    const s = mStep & 15, bar = (mStep >> 4) & 3, pass = (mStep >> 6) & 1, t = mNext;
    if (s % 2 === 0) { const f = hz(BASS[bar] + (s === 6 || s === 14 ? 12 : 0)); const o = ac.createOscillator(), v = ac.createGain(); o.type = "sawtooth"; o.frequency.value = f; v.gain.setValueAtTime(.2, t); v.gain.exponentialRampToValueAtTime(.0001, t + STEP * 1.8); o.connect(v); v.connect(bassF); o.start(t); o.stop(t + STEP * 2); }
    if (s === 0) PAD[bar].forEach(n => tone(hz(n), t, STEP * 15, "triangle", .05));
    if (s % 2 === 0) { const n = PAD[bar][ARP[s]] + 12 + (pass ? 12 : 0); const o = ac.createOscillator(), v = ac.createGain(); o.type = "square"; o.frequency.value = hz(n); v.gain.setValueAtTime(.035, t); v.gain.exponentialRampToValueAtTime(.0001, t + STEP * 1.6); o.connect(v); v.connect(musicBus); v.connect(delayN); o.start(t); o.stop(t + STEP * 1.7); }
    if (s === 0 || s === 8 || (s === 10 && bar % 2)) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); v.gain.setValueAtTime(.4, t); v.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(v); v.connect(musicBus); o.start(t); o.stop(t + .18); }
    if (s === 4 || s === 12) noiseHit(t, .13, .16, 1500);
    if (s % 2 === 0) noiseHit(t, s === 14 ? .12 : .03, .05, 7000);
    mStep++; mNext += STEP;
  }
}
function setMusic(on) { musicOn = on; localStorage.setItem("nhMusic", on ? "on" : "off"); if (musicBus) musicBus.gain.value = on ? 1 : 0; }
const sfx = {
  honk: () => { if (!ac) return; const t = ac.currentTime; tone(311, t, .35, "square", .08, master); tone(392, t, .35, "square", .08, master); },
  crash: v => { if (!ac) return; const t = ac.currentTime; noiseHit(t, .25, clamp(v, .05, .35), 600, "lowpass", master); tone(90, t, .2, "sine", clamp(v, .05, .3), master); },
  thud: () => { if (!ac) return; tone(120, ac.currentTime, .12, "sine", .15, master); },
  win: () => { if (!ac) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, ac.currentTime + i * .09, .2, "square", .07, master)); },
  fail: () => { if (!ac) return; [392, 330, 262].forEach((f, i) => tone(f, ac.currentTime + i * .15, .25, "triangle", .1, master)); },
  ping: () => { if (!ac) return; tone(880, ac.currentTime, .15, "sine", .1, master); },
};

// ---------- 차량 ----------
const CAR_TYPES = {
  sedan: { len: 62, wid: 32, acc: 340, max: 215, mass: 1 },
  sport: { len: 60, wid: 30, acc: 540, max: 335, mass: .9 },
  van: { len: 78, wid: 36, acc: 280, max: 170, mass: 1.6 },
  taxi: { len: 62, wid: 32, acc: 360, max: 220, mass: 1 },
  police: { len: 62, wid: 32, acc: 480, max: 290, mass: 1.05 },
  jeep: { len: 66, wid: 34, acc: 450, max: 270, mass: 1.5 },      // 3~5성: 군인 지프
  tank: { len: 98, wid: 50, acc: 300, max: 185, mass: 5 },        // 4~5성: 탱크 (포탄 발사)
};
const isCop = c => c.type === "police";
const isEnemy = c => c.ai === "police" || c.ai === "block";
const COLORS = ["#e74c3c", "#3498db", "#2ecc71", "#9b59b6", "#ecf0f1", "#e67e22", "#1abc9c", "#34495e", "#fd79a8"];
let cars = [], peds = [], parts = [], runners = [];
function makeCar(type, x, y, a, ai) {
  const T = CAR_TYPES[type];
  return { type, x, y, a, vx: 0, vy: 0, len: T.len, wid: T.wid, cr: T.len * .38, mass: T.mass, color: type === "taxi" ? "#f4c20d" : type === "police" ? "#f5f6fa" : type === "jeep" ? "#5b6b3a" : type === "tank" ? "#4a5632" : COLORS[(Math.random() * COLORS.length) | 0], born: time, mine: false,
    ai, hp: 100, steer: 0, throttle: 0, brake: 0, hb: 0, dir: 0, lastIdx: null, lastSide: 1, tspeed: rand(135, 185), stuck: 0, revT: 0, cd: 0, driver: ai === "traffic", grass: false };
}
function carSpeed(c) { return Math.hypot(c.vx, c.vy); }
function carStep(c, dt) {
  const T0 = CAR_TYPES[c.type], k = c.ai === "police" ? 1 + stars() * .04 : 1, T = { acc: T0.acc * k, max: T0.max * k };   // 별이 높을수록 경찰차가 빨라짐
  const hx = Math.cos(c.a), hy = Math.sin(c.a);
  let f = c.vx * hx + c.vy * hy, l = -c.vx * hy + c.vy * hx;
  const sp = Math.abs(f), ok = c.hp > 0;
  if (ok && c.throttle > 0) f += c.throttle * T.acc * (1 - clamp(f / T.max, 0, 1)) * dt;
  else if (ok && c.throttle < 0) f += c.throttle * T.acc * .5 * (1 - clamp(-f / (T.max * .35), 0, 1)) * dt;
  f -= f * (.35 + (c.grass ? 2.2 : 0)) * dt;
  if (c.brake > 0) f -= Math.sign(f) * Math.min(Math.abs(f), 650 * c.brake * dt);
  if (c.throttle === 0 && c.brake === 0) f -= Math.sign(f) * Math.min(Math.abs(f), 110 * dt);
  if (c.hb) f -= f * 1.1 * dt;
  l -= l * Math.min(1, (c.hb ? 1.3 : 9) * dt);
  const rate = 2.5 * Math.min(1, sp / 110) / (1 + sp / T.max * .9);
  const na = c.a + c.steer * rate * dt * (f >= 0 ? 1 : -1);
  c.vx = hx * f - hy * l; c.vy = hy * f + hx * l;      // 이전 방향으로 합성 → 자연스러운 슬라이드
  c.a = na;
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.grass = onGrass(c.x, c.y);
  // 건물 충돌 (앞/뒤 두 원)
  let impact = 0;
  for (const s of [-1, 1]) {
    const ox = Math.cos(c.a) * s * (c.len / 2 - c.wid / 2), oy = Math.sin(c.a) * s * (c.len / 2 - c.wid / 2);
    const tmp = { x: c.x + ox, y: c.y + oy }, h = pushOut(tmp, c.wid / 2);
    if (h) {
      c.x += tmp.x - (c.x + ox); c.y += tmp.y - (c.y + oy);
      const vn = c.vx * h.nx + c.vy * h.ny;
      if (vn < 0) { c.vx -= 1.3 * vn * h.nx; c.vy -= 1.3 * vn * h.ny; impact = Math.max(impact, -vn); }
    }
  }
  if (impact > 40) {
    if (impact > 130) { c.hp = Math.max(0, c.hp - (impact - 130) * .1); spawnSparks(c.x, c.y, 6); if (c === P1.car) crime(impact > 260 ? .5 : .3, "건물 충돌", "bld", 2); }
    if (c === P1.car) { cam.shake = Math.max(cam.shake, Math.min(10, impact * .04)); sfx.crash(impact / 900); }
    else if (dist(c, P1) < 600) sfx.crash(impact / 1800);
  }
  if (c.cd > 0) c.cd -= dt;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function spawnSparks(x, y, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: rand(-90, 90), vy: rand(-90, 90), life: .35, max: .35, r: 2, col: "#ffd166" }); }

// ---------- AI ----------
function laneTarget(c) {
  const horiz = c.dir === 0 || c.dir === 2;
  if (horiz) { const j = clamp(Math.round((c.y - R / 2) / P), 0, N); return { lx: 0, ly: cx(j) + (c.dir === 0 ? 30 : -30) - c.y }; }
  const i = clamp(Math.round((c.x - R / 2) / P), 0, N); return { lx: cx(i) + (c.dir === 1 ? -30 : 30) - c.x, ly: 0 };
}
function trafficAI(c, dt) {
  const horiz = c.dir === 0 || c.dir === 2, pos = horiz ? c.x : c.y;
  const idx = clamp(Math.round((pos - R / 2) / P), 0, N), side = Math.sign(pos - cx(idx)) || 1;
  if (c.lastIdx !== idx) { c.lastIdx = idx; c.lastSide = side; }
  else if (side !== c.lastSide) {   // 교차로 중심 통과 → 방향 결정
    c.lastSide = side;
    const oth = horiz ? c.y : c.x, oi = clamp(Math.round((oth - R / 2) / P), 0, N);
    const ix = horiz ? idx : oi, iy = horiz ? oi : idx;
    const opts = [[c.dir, .55], [(c.dir + 1) % 4, .225], [(c.dir + 3) % 4, .225]].filter(o => { const nx = ix + DX[o[0]], ny = iy + DY[o[0]]; return nx >= 0 && ny >= 0 && nx <= N && ny <= N; });
    if (!opts.length) opts.push([(c.dir + 2) % 4, 1]);
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0), nd = opts[0][0];
    for (const o of opts) { r -= o[1]; if (r <= 0) { nd = o[0]; break; } }
    if (nd !== c.dir) { c.dir = nd; c.lastIdx = null; }
  }
  const lt = laneTarget(c), dxv = DX[c.dir] + clamp(lt.lx * .03, -.9, .9), dyv = DY[c.dir] + clamp(lt.ly * .03, -.9, .9);
  c.steer = clamp(angDiff(Math.atan2(dyv, dxv), c.a) * 2.6, -1, 1);
  // 앞차/플레이어 감지
  const hx = Math.cos(c.a), hy = Math.sin(c.a); let gap = 999;
  for (const o of cars) {
    if (o === c) continue;
    const ddx = o.x - c.x, ddy = o.y - c.y, ahead = ddx * hx + ddy * hy, lat = Math.abs(-ddx * hy + ddy * hx);
    if (ahead > 0 && ahead < gap && lat < 30) gap = ahead;
  }
  const sp = carSpeed(c);
  if (c.revT > 0) { c.revT -= dt; c.throttle = -.8; c.brake = 0; c.steer = -c.steer; return; }
  if (gap < 75) { c.throttle = 0; c.brake = 1; } else if (gap < 140) { c.throttle = sp < 60 ? .3 : 0; c.brake = sp > 70 ? .5 : 0; }
  else { c.throttle = sp < c.tspeed ? 1 : 0; c.brake = 0; }
  if (sp < 8 && gap > 90) { c.stuck += dt; if (c.stuck > 2.5) { c.stuck = 0; c.revT = 1; } } else c.stuck = 0;
}
function policeAI(c, dt) {
  const tx = P1.x + (P1.car ? P1.car.vx * .4 : 0), ty = P1.y + (P1.car ? P1.car.vy * .4 : 0);
  const want = Math.atan2(ty - c.y, tx - c.x), probe = (a, d) => inSolid(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
  let best = want;
  if (probe(want, 95) || probe(want, 48)) for (const o of [.5, -.5, 1, -1, 1.6, -1.6, 2.4]) { const a = want + o; if (!probe(a, 95) && !probe(a, 48)) { best = a; break; } }
  const diff = angDiff(best, c.a);
  if (c.revT > 0) { c.revT -= dt; c.throttle = -1; c.steer = -clamp(diff * 2, -1, 1); c.brake = 0; return; }
  c.steer = clamp(diff * 2.4, -1, 1);
  c.throttle = Math.abs(diff) > 1.7 ? .25 : 1; c.brake = 0;
  const d = Math.hypot(tx - c.x, ty - c.y);
  if (d < 90 && carSpeed(c) > 150) { c.throttle = 0; c.brake = .5; }
  if (carSpeed(c) < 15 && d > 90) { c.stuck += dt; if (c.stuck > 1.2) { c.stuck = 0; c.revT = 1.1; } } else c.stuck = 0;
}

// ---------- 플레이어 / 상태 ----------
const P1 = { x: cx(2) + 110, y: cx(3) + 48, a: 0, car: null, bust: 0 };
let mode = "title", time = 0, money = 250, heat = 0, best = +localStorage.getItem("nhBest") || 0;
let toastT = 0, toastS = "", hintS = "", mission = null, spawnCd = 0, policeCd = 0, quietT = 0, sprayCd = 0, missions = 0;
const cam = { x: P1.x, y: P1.y, z: 1.1, shake: 0 };
const keys = {};
const stars = () => Math.min(5, Math.floor(heat));
function toast(s, t = 3) { toastS = s; toastT = t; }

function randRoadSpawn(minD, maxD = 1e9) {
  for (let t = 0; t < 140; t++) {
    const horiz = Math.random() < .5, idx = (Math.random() * (N + 1)) | 0, along = rand(60, WORLD - 60), east = Math.random() < .5;
    let x, y, dir;
    if (horiz) { dir = east ? 0 : 2; x = along; y = cx(idx) + (east ? 30 : -30); } else { dir = east ? 1 : 3; y = along; x = cx(idx) + (east ? -30 : 30); }
    const dd = dist({ x, y }, P1); if (dd < minD || dd > maxD) continue;
    if (cars.some(c => dist(c, { x, y }) < 90)) continue;
    // 교차로 한가운데 스폰 방지
    if (Math.abs(((horiz ? x : y) - R / 2) % P) < 75 || Math.abs(((horiz ? x : y) - R / 2) % P) > P - 75) continue;
    return { x, y, dir };
  }
  return null;
}
function spawnTraffic() {
  const sp = randRoadSpawn(650); if (!sp) return;
  const r = Math.random(), type = r < .12 ? "taxi" : r < .24 ? "van" : r < .32 ? "sport" : "sedan";
  const c = makeCar(type, sp.x, sp.y, sp.dir * Math.PI / 2, "traffic"); c.dir = sp.dir;
  const v = c.tspeed * .8; c.vx = Math.cos(c.a) * v; c.vy = Math.sin(c.a) * v; cars.push(c);
}
// 별 단계별 추격 세력: 1~2성 경찰 / 3~4성 군인(지프·탱크) / 5성 헬기
const FORCES = [null, { police: 2 }, { police: 4 }, { police: 2, jeep: 3 }, { police: 1, jeep: 4, tank: 1 }, { police: 1, jeep: 4, tank: 2, heli: 1 }];
const FORCE_NAME = ["", "경찰", "경찰 병력 증원", "군 투입", "군 병력 + 탱크", "헬기 출동"];
let helis = [], shells = [], helT = 0;
function spawnUnit(type) {   // 화면 바로 바깥(520~900)에서 등장 → 금방 따라붙음
  if (type === "heli") { const a = Math.random() * 6.283; helis.push({ x: P1.x + Math.cos(a) * 900, y: P1.y + Math.sin(a) * 900, vx: 0, vy: 0, rot: 0, fire: 0 }); return; }
  const sp = randRoadSpawn(520, 900) || randRoadSpawn(450); if (!sp) return;
  const c = makeCar(type, sp.x, sp.y, sp.dir * Math.PI / 2, "police");
  c.vx = Math.cos(c.a) * 120; c.vy = Math.sin(c.a) * 120; c.tur = c.a; c.fireT = 2 + Math.random() * 2; cars.push(c);
}
function spawnRoadblock() {   // 3성 이상: 달리는 방향 앞쪽 도로를 경찰차 2대로 막음
  const pc = P1.car; if (!pc) return; const sp = carSpeed(pc); if (sp < 90) return;
  const dx = pc.vx / sp, dy = pc.vy / sp, horiz = Math.abs(dx) > Math.abs(dy);
  let x, y;
  if (horiz) { y = cx(clamp(Math.round((P1.y - R / 2) / P), 0, N)); x = clamp(P1.x + dx * 800, 80, WORLD - 80); }
  else { x = cx(clamp(Math.round((P1.x - R / 2) / P), 0, N)); y = clamp(P1.y + dy * 800, 80, WORLD - 80); }
  const pos = horiz ? x : y, m = ((pos - R / 2) % P + P) % P;
  if (m < 90 || m > P - 90) { const sh = (m < 90 ? 130 - m : -(130 - (P - m))); if (horiz) x += sh; else y += sh; }
  const pts = horiz ? [[x, y - 28], [x, y + 28]] : [[x - 28, y], [x + 28, y]];
  if (pts.some(p => cars.some(c => dist(c, { x: p[0], y: p[1] }) < 50) || dist({ x: p[0], y: p[1] }, P1) < 450)) return;
  for (const p of pts) { const c = makeCar(stars() >= 3 ? "jeep" : "police", p[0], p[1], horiz ? Math.PI / 2 : 0, "block"); c.brake = 1; cars.push(c); }
  toast("전방에 바리케이드!", 2);
}
function initWorld() {
  cars = []; peds = []; parts = []; runners = []; helis = []; shells = [];
  const start = makeCar("sport", cx(2) + 175, cx(3) + 30, 0, null); start.color = "#ff4d6d"; start.mine = true; cars.push(start);
  for (let k = 0; k < 16; k++) {   // 길가 주차 차량
    const horiz = Math.random() < .5, idx = (Math.random() * (N + 1)) | 0, side = Math.random() < .5 ? 1 : 0, along = rand(R + 60, WORLD - 120);
    let x, y, a;
    if (horiz) { x = along; y = idx * P + (side ? R + 2 : -2); a = side ? 0 : Math.PI; } else { y = along; x = idx * P + (side ? R + 2 : -2); a = side ? Math.PI / 2 : -Math.PI / 2; }
    if (Math.abs(((horiz ? x : y) - R / 2) % P) < 90 || Math.abs(((horiz ? x : y) - R / 2) % P) > P - 90) continue;
    if (cars.some(c => dist(c, { x, y }) < 80)) continue;
    cars.push(makeCar(Math.random() < .2 ? "van" : "sedan", x, y, a, null));
  }
  for (let k = 0; k < 20; k++) spawnTraffic();
  for (let k = 0; k < 42; k++) {
    const b = blocks[(Math.random() * N) | 0][(Math.random() * N) | 0];
    const L = 2 * ((b.w - 18) + (b.h - 18));
    peds.push({ b, s: Math.random() * L, dir: Math.random() < .5 ? 1 : -1, spd: rand(32, 52), x: 0, y: 0, a: 0, down: 0, col: ["#f5cd79", "#778beb", "#f8a5c2", "#63cdda", "#e77f67", "#cf6a87"][(Math.random() * 6) | 0], hit: false });
  }
}
initWorld();

// ---------- 입력 ----------
const KM = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "space", ShiftLeft: "shift", ShiftRight: "shift" };
addEventListener("keydown", e => {
  if (mode === "over" || (document.activeElement && document.activeElement.tagName === "INPUT")) return;   // 닉네임 입력 중에는 게임 키 무시
  if (KM[e.code]) { keys[KM[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (mode === "play" && e.code === "KeyX") return endRun("자수했습니다");
  if (mode === "title") { if (e.code === "Enter" || e.code === "Space") startGame(); return; }
  if (e.code === "KeyE" || e.code === "KeyF") toggleCar();
  if (e.code === "KeyH") { sfx.honk(); }
  if (e.code === "KeyM") setMusic(!musicOn);
  if (e.code === "KeyP") mode = mode === "play" ? "pause" : "play";
});
addEventListener("keyup", e => { if (KM[e.code]) keys[KM[e.code]] = false; });
cv.addEventListener("pointerdown", () => { if (mode === "title") startGame(); });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
function startGame() { mode = "play"; initAudio(); hintS = ""; toast("빨간 스포츠카 옆에서 E키로 탑승! 노란 M 마커에서 미션 시작", 6); }

function toggleCar() {
  if (P1.car) {
    const c = P1.car; c.throttle = 0; c.steer = 0; c.hb = 0; c.brake = .4;
    const nx = -Math.sin(c.a), ny = Math.cos(c.a);
    P1.x = c.x + nx * (c.wid / 2 + 14); P1.y = c.y + ny * (c.wid / 2 + 14); pushOut(P1, 9); P1.car = null; return;
  }
  let near = null, bd = 64;
  for (const c of cars) { const d = dist(c, P1); if (d < bd) { bd = d; near = c; } }
  if (!near) return;
  if (near.driver) {   // 운전자가 놀라서 도망
    runners.push({ x: near.x, y: near.y, t: 5, a: Math.atan2(near.y - P1.y, near.x - P1.x) });
    near.driver = false; crime(1.1, "차량 탈취", "steal", 0); toast("운전자가 도망쳤다!");
  } else if (!near.mine && near.ai === null) crime(.35, "주차 차량 훔치기", "steal", 0);
  if (isCop(near)) crime(2, "경찰차 탈취", "steal2", 0, true);
  near.ai = null; near.revT = 0; near.mine = true; P1.car = near;
}

// ---------- 미션 ----------
const starters = [
  { i: 1, j: 1, kind: "delivery", cd: 0 }, { i: 6, j: 1, kind: "race", cd: 0 }, { i: 4, j: 4, kind: "getaway", cd: 0 },
  { i: 1, j: 6, kind: "delivery", cd: 0 }, { i: 7, j: 5, kind: "race", cd: 0 },
];
const SPRAY = { x: cx(4), y: cx(1) }, STATION = { x: cx(1) + 60, y: cx(0) + 40 };
const KIND = { delivery: ["D", "#ffd166"], race: ["R", "#2ecc71"], getaway: ["G", "#ff5e7e"] };
function randPoint(minD, maxD, from) {
  for (let t = 0; t < 80; t++) { const x = cx((Math.random() * (N + 1)) | 0), y = cx((Math.random() * (N + 1)) | 0), d = Math.hypot(x - from.x, y - from.y); if (d >= minD && d <= maxD) return { x, y }; }
  return { x: cx(2), y: cx(2) };
}
function startMission(st) {
  const kind = st.kind;
  if (kind === "delivery") {
    const A = randPoint(500, 1400, P1), B = randPoint(900, 2300, A), total = dist(P1, A) + dist(A, B);
    mission = { kind, st, title: "택배 배달", steps: [{ ...A, txt: "소포를 받으러 가세요" }, { ...B, txt: "배달 장소로 이동하세요" }], si: 0, time: total / 120 + 25, reward: Math.round(120 + total / 12) };
  } else if (kind === "race") {
    if (!P1.car) { toast("레이스는 차량이 필요해요!"); st.cd = 3; return; }
    const pts = []; let prev = P1; for (let k = 0; k < 6; k++) { const p = randPoint(380, 950, prev); pts.push({ ...p, txt: `체크포인트 ${k + 1}/6` }); prev = p; }
    let total = 0; prev = P1; pts.forEach(p => { total += dist(prev, p); prev = p; });
    mission = { kind, st, title: "새벽 스트리트 레이스", steps: pts, si: 0, time: total / 150 + 14, reward: 380 };
  } else {
    const A = randPoint(500, 1300, P1), B = randPoint(1300, 2500, A);
    mission = { kind, st, title: "수상한 가방 운반", steps: [{ ...A, txt: "가방을 받으세요 (경찰이 눈치챕니다)" }, { ...B, txt: "경찰을 따돌리고 안전가옥으로!" }], si: 0, time: 170, reward: 650 };
  }
  st.cd = 9999; sfx.ping(); toast(mission.title + " 시작!");
}
function endMission(ok, why) {
  if (!mission) return;
  if (ok) { money += mission.reward; missions++; sfx.win(); toast(`미션 성공! +$${mission.reward}`, 4); if (mission.kind === "getaway") heat = 0; }
  else { sfx.fail(); toast("미션 실패: " + why, 4); }
  mission.st.cd = ok ? 30 : 12; mission = null;
}
function updateMission(dt) {
  for (const st of starters) {
    if (st.cd > 0 && st.cd < 9000) st.cd -= dt;
    const sx = cx(st.i), sy = cx(st.j);
    if (!mission && st.cd <= 0 && Math.hypot(P1.x - sx, P1.y - sy) < 55) startMission(st);
  }
  if (!mission) return;
  mission.time -= dt;
  const s = mission.steps[mission.si];
  if (mission.time <= 0) return endMission(false, "시간 초과");
  if (Math.hypot(P1.x - s.x, P1.y - s.y) < (mission.kind === "race" ? 70 : 52)) {
    mission.si++; sfx.ping();
    if (mission.kind === "getaway" && mission.si === 1) { heat = Math.max(heat, 3.2); toast("경찰이 쫓아온다! 안전가옥으로!"); }
    if (mission.si >= mission.steps.length) endMission(true);
  }
}

// ---------- 업데이트 ----------
function update(dt) {
  time += dt;
  // 입력
  if (P1.car) {
    const c = P1.car, f = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
    c.steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); c.throttle = 0; c.brake = 0;
    if (keys.up) c.throttle = 1;
    if (keys.down) { if (f > 25) c.brake = 1; else c.throttle = -1; }
    c.hb = keys.space ? 1 : 0; P1.x = c.x; P1.y = c.y; P1.a = c.a;
  } else {
    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (mx || my) { const l = Math.hypot(mx, my), sp = keys.shift ? 235 : 150; P1.x += mx / l * sp * dt; P1.y += my / l * sp * dt; P1.a = Math.atan2(my, mx); }
    pushOut(P1, 9);
  }
  for (const c of cars) { if (c.ai === "traffic") trafficAI(c, dt); else if (c.ai === "police") policeAI(c, dt); else if (c !== P1.car) { c.throttle = 0; c.steer = 0; c.brake = c.ai === "block" ? 1 : .3; } }
  for (const c of cars) carStep(c, dt);
  // 차량끼리 충돌
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.cr + b.cr;
    if (d >= m || d < .01) continue;
    const nx = dx / d, ny = dy / d, pen = m - d, ms = a.mass + b.mass;
    a.x -= nx * pen * b.mass / ms; a.y -= ny * pen * b.mass / ms; b.x += nx * pen * a.mass / ms; b.y += ny * pen * a.mass / ms;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel < 0) {
      const jn = -1.4 * rel / (1 / a.mass + 1 / b.mass);
      a.vx -= jn * nx / a.mass; a.vy -= jn * ny / a.mass; b.vx += jn * nx / b.mass; b.vy += jn * ny / b.mass;
      const imp = -rel;
      if (imp > 70) { a.hp = Math.max(0, a.hp - (imp - 70) * .08); b.hp = Math.max(0, b.hp - (imp - 70) * .08); spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, 5); }
      if (a === P1.car || b === P1.car) {
        const o = a === P1.car ? b : a;
        if (imp > 70) { cam.shake = Math.max(cam.shake, Math.min(10, imp * .04)); sfx.crash(imp / 800); }
        const cop = o.ai === "police" || o.ai === "block";
        if (o.cd <= 0 && imp > 60) { o.cd = 2; if (cop) { crime(1, "경찰 공격", "cop", 0); if (heat < 1.05) heat = 1.05; } else crime(.6, "차량 충돌", "hit", 0); }
        if (o.hp <= 0 && !o.wrecked) { o.wrecked = true; crime(.5, "차량 파손", "wreck", 0); }
      }
    }
  }
  // 도망가는 운전자
  runners = runners.filter(r => (r.t -= dt) > 0); for (const r of runners) { r.x += Math.cos(r.a) * 120 * dt; r.y += Math.sin(r.a) * 120 * dt; }
  // 보행자
  for (const p of peds) {
    const b = p.b, x0 = b.x + 9, y0 = b.y + 9, w = b.w - 18, h = b.h - 18, L = 2 * (w + h);
    if (p.down > 0) p.down -= dt;
    else {
      let spd = p.spd;
      for (const c of cars) if (carSpeed(c) > 100 && Math.abs(c.x - p.x) < 130 && Math.abs(c.y - p.y) < 130) { spd *= 2.4; break; }
      p.s = (p.s + p.dir * spd * dt + L) % L;
    }
    const s = p.s; let ang;
    if (s < w) { p.x = x0 + s; p.y = y0; ang = 0; } else if (s < w + h) { p.x = x0 + w; p.y = y0 + s - w; ang = Math.PI / 2; }
    else if (s < 2 * w + h) { p.x = x0 + w - (s - w - h); p.y = y0 + h; ang = Math.PI; } else { p.x = x0; p.y = y0 + h - (s - 2 * w - h); ang = -Math.PI / 2; }
    p.a = p.dir > 0 ? ang : ang + Math.PI;
    if (p.down <= 0) for (const c of cars) if (carSpeed(c) > 70 && Math.hypot(c.x - p.x, c.y - p.y) < c.cr + 8) {
      p.down = 2.8; sfx.thud(); if (c === P1.car) { crime(.9, "보행자 충돌", "ped", 0); cam.shake = Math.max(cam.shake, 3); }
    }
  }
  // 수배/경찰
  const nearPolice = Math.min(cars.filter(c => c.ai === "police").reduce((m, c) => Math.min(m, dist(c, P1)), 9999), helis.reduce((m, h) => Math.min(m, dist(h, P1)), 9999));
  const st = stars();
  heat = Math.max(0, heat - (nearPolice > 700 ? .035 : .004) * dt); if (heat > 5.99) heat = 5.99;
  // 지속 범죄: 인도/공원 주행, 경찰 앞 과속
  if (P1.car) {
    const sp = carSpeed(P1.car);
    if (sp > 130 && onSidewalk(P1.x, P1.y)) { walkT += dt; if (walkT > 1.2) { walkT = 0; crime(.3, "인도 주행", "walk", 0); } }
    if (sp > 110 && onGrass(P1.x, P1.y)) { grassT += dt; if (grassT > 1.5) { grassT = 0; crime(.25, "공원 훼손", "grass", 0); } }
    if (sp > 245 && nearPolice < 520) { speedT += dt; if (speedT > 1.5) { speedT = 0; crime(.3, "경찰 앞 과속", "speed", 0); } }
  }
  if (st > 0) bounty += st * 12 * dt;                       // 수배 상태로 버틸수록 현상금이 조금씩 오름
  feed.forEach(f => f.t -= dt); feed = feed.filter(f => f.t > 0);
  // 별이 오르면 즉시 추가 병력 투입
  if (st > prevStars) { toast(`수배 ★${st} · ${FORCE_NAME[st]}!`, 3.5); sfx.fail(); for (let k = 0; k < 2; k++) spawnUnitFor(st); policeCd = 0; }
  prevStars = st;
  policeCd -= dt;
  if (st > 0 && policeCd <= 0) { spawnUnitFor(st, true); policeCd = .9; }
  blockCd -= dt; if (st >= 3 && blockCd <= 0 && P1.car) { spawnRoadblock(); blockCd = 16; }
  if (st === 0) { cars = cars.filter(c => !(c.ai === "police" && dist(c, P1) > 900)); helis = helis.filter(h => dist(h, P1) < 900); }
  cars = cars.filter(c => !(c.ai === "block" && (st === 0 || time - c.born > 40 || dist(c, P1) > 1400)));
  if (st < 5) helis = helis.filter(h => dist(h, P1) < 1200 && st > 0);
  updateMilitary(dt);
  // 체포 게이지
  let near = false; const psp = P1.car ? carSpeed(P1.car) : 0;
  for (const c of cars) if (c.ai === "police" && dist(c, P1) < (c.type === "tank" ? 80 : 62) && psp < 110) near = true;
  P1.bust = clamp(P1.bust + (near && st > 0 ? dt / 1.8 : -dt * .6), 0, 1);
  if (P1.bust >= 1) busted();
  // 교통 보충/정리
  spawnCd -= dt; const traffic = cars.filter(c => c.ai === "traffic").length;
  if (traffic < 22 && spawnCd <= 0) { spawnTraffic(); spawnCd = .4; }
  cars = cars.filter(c => !(c.ai === "traffic" && dist(c, P1) > 1700));
  // 정비소
  sprayCd -= dt; hintS = "";
  if (dist(P1, SPRAY) < 60) {
    hintS = "정비소 · $100 (수배 해제 + 차량 수리)";
    if (sprayCd <= 0 && (P1.car || true)) { if (money >= 100 && (heat > 0 || (P1.car && P1.car.hp < 100))) { money -= 100; heat = 0; if (P1.car) P1.car.hp = 100; sfx.win(); toast("깔끔하게 정비 완료! 수배 해제"); sprayCd = 3; } else if (money < 100) { toast("돈이 부족해요 ($100 필요)"); sprayCd = 3; } }
  } else if (!P1.car) { let nc = null, bd = 64; for (const c of cars) { const d = dist(c, P1); if (d < bd) { bd = d; nc = c; } } if (nc) hintS = "E 키: 차에 타기"; }
  else hintS = "";
  if (P1.car && P1.car.hp <= 0 && !hintS) hintS = "차가 고장났어요! E 키로 내리기";
  updateMission(dt);
  // 파티클
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const c of cars) if (c.hp < 40 && Math.random() < .25) parts.push({ x: c.x + Math.cos(c.a) * c.len * .3, y: c.y + Math.sin(c.a) * c.len * .3, vx: rand(-12, 12), vy: rand(-30, -8), life: .9, max: .9, r: 5 + (40 - c.hp) * .08, col: "smoke" });
  if (P1.car && (P1.car.hb && carSpeed(P1.car) > 90 || P1.car.brake > .8 && carSpeed(P1.car) > 120) && Math.random() < .5) parts.push({ x: P1.car.x - Math.cos(P1.car.a) * 22, y: P1.car.y - Math.sin(P1.car.a) * 22, vx: 0, vy: 0, life: .5, max: .5, r: 7, col: "smoke" });
  // 카메라
  const tgt = P1.car ? { x: P1.x + P1.car.vx * .35, y: P1.y + P1.car.vy * .35 } : P1, k = 1 - Math.exp(-dt * 4);
  cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k;
  const zt = P1.car ? 1.05 - Math.min(.32, carSpeed(P1.car) / 900) : 1.25; cam.z += (zt - cam.z) * (1 - Math.exp(-dt * 2));
  cam.shake *= Math.exp(-dt * 7);
  if (money > best) { best = money; localStorage.setItem("nhBest", best); }
  if (toastT > 0) toastT -= dt;
  audioUpdate(nearPolice, st);
}
// ---------- 범죄 / 현상금 ----------
let bounty = 0, prevStars = 0, feed = [], crimeCd = {}, walkT = 0, grassT = 0, speedT = 0, blockCd = 0;
function crime(amount, why, key, cd) {
  if (crimeCd[key] > time) return;
  crimeCd[key] = time + (cd || 0);
  const mult = (cars.some(c => c.ai === "police" && dist(c, P1) < 450) || helis.length) ? 1.4 : 1;   // 경찰이 보는 앞에서 저지르면 더 크게 수배
  const add = Math.round(amount * mult * 1000);
  heat = Math.min(5.99, heat + amount * mult); bounty += add;
  feed.unshift({ s: `${why}  +$${add.toLocaleString()}`, t: 4 }); if (feed.length > 4) feed.pop();
}
function onSidewalk(x, y) {
  const i = Math.floor(x / P), j = Math.floor(y / P); if (i < 0 || j < 0 || i >= N || j >= N) return false;
  const b = blocks[i][j]; return !b.park && x >= b.x && y >= b.y && !inSolid(x, y);
}
function spawnUnitFor(st, fill) {   // 부족한 병력을 단계 구성에 맞춰 1대 보충
  const F = FORCES[st]; if (!F) return;
  const have = t => t === "heli" ? helis.length : cars.filter(c => c.ai === "police" && c.type === t).length;
  const order = ["heli", "tank", "jeep", "police"];
  for (const t of order) if (F[t] && have(t) < F[t]) { spawnUnit(t); return; }
}
function updateMilitary(dt) {
  // 탱크: 포탑이 플레이어를 조준하고 포탄 발사 (자동차 파손용, 사람은 다치지 않음)
  for (const c of cars) if (c.type === "tank" && c.ai === "police") {
    const want = Math.atan2(P1.y - c.y, P1.x - c.x); c.tur += clamp(angDiff(want, c.tur), -2 * dt, 2 * dt);
    c.fireT -= dt; const d = dist(c, P1);
    if (c.fireT <= 0 && d < 650 && d > 120) { c.fireT = 3.2; shells.push({ x: c.x + Math.cos(c.tur) * 50, y: c.y + Math.sin(c.tur) * 50, vx: Math.cos(c.tur) * 460, vy: Math.sin(c.tur) * 460, life: 1.8 }); if (ac && d < 900) { noiseHit(ac.currentTime, .3, .25, 400, "lowpass", master); tone(70, ac.currentTime, .25, "sine", .2, master); } }
  }
  for (const s of shells) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (inSolid(s.x, s.y)) { s.life = 0; spawnSparks(s.x, s.y, 10); }
    for (const c of cars) if (c === P1.car && Math.hypot(c.x - s.x, c.y - s.y) < c.cr + 6) {
      s.life = 0; c.hp = Math.max(0, c.hp - 18); c.vx += s.vx * .25; c.vy += s.vy * .25; spawnSparks(s.x, s.y, 14); cam.shake = Math.max(cam.shake, 9); sfx.crash(.3);
    }
  }
  shells = shells.filter(s => s.life > 0);
  // 헬기: 건물 무시하고 따라붙으며 서치라이트로 시야 유지, 가까우면 차량을 서서히 손상
  for (const h of helis) {
    const dx = P1.x - h.x, dy = P1.y - h.y, d = Math.hypot(dx, dy) || 1;
    const sp = d > 140 ? 300 : 60; h.vx += ((dx / d) * sp - h.vx) * Math.min(1, dt * 1.6); h.vy += ((dy / d) * sp - h.vy) * Math.min(1, dt * 1.6);
    h.x += h.vx * dt; h.y += h.vy * dt; h.rot += dt * 40;
    if (d < 230 && P1.car) { P1.car.hp = Math.max(0, P1.car.hp - 3 * dt); h.fire = (h.fire + dt) % .25; if (h.fire < dt) { parts.push({ x: P1.x + rand(-14, 14), y: P1.y + rand(-14, 14), vx: 0, vy: 0, life: .15, max: .15, r: 3, col: "#ffeb6b" }); } }
  }
  helT -= dt;
  if (ac && helis.length && helT <= 0) { const d = Math.min(...helis.map(h => dist(h, P1))); if (d < 1000) noiseHit(ac.currentTime, .06, .12 * (1 - d / 1000), 260, "lowpass", master); helT = .11; }
}
function endRun(why) {
  if (mission) endMission(false, why);
  if (P1.car) { P1.car.throttle = 0; P1.car.brake = 1; P1.car = null; }
  heat = 0; P1.bust = 0; cars = cars.filter(c => c.ai !== "police" && c.ai !== "block"); helis = []; shells = [];
  mode = "over"; sfx.fail(); showOver(why);
}
function busted() { endRun("체포되었습니다"); }
function audioUpdate(nearPolice, st) {
  if (!ac) return;
  const t = ac.currentTime;
  if (P1.car && P1.car.hp > 0) { const sp = carSpeed(P1.car); engine.o.frequency.setTargetAtTime(48 + sp * .42, t, .05); engine.v.gain.setTargetAtTime(.03 + (P1.car.throttle > 0 ? .03 : 0), t, .08); }
  else engine.v.gain.setTargetAtTime(0, t, .1);
  if (st > 0 && nearPolice < 800) { siren.o.frequency.setValueAtTime(Math.floor(time * 2.2) % 2 ? 720 : 960, t); siren.v.gain.setTargetAtTime(.012 * (1 - nearPolice / 800), t, .05); }
  else siren.v.gain.setTargetAtTime(0, t, .1);
}

// ---------- 그리기 ----------
function rrect(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function T(s, x, y, sz, col, al = "left") {
  g.font = `800 ${sz}px system-ui,"Malgun Gothic",sans-serif`; g.textAlign = al; g.textBaseline = "alphabetic";
  g.lineWidth = Math.max(3, sz / 5); g.strokeStyle = "rgba(0,0,0,.75)"; g.lineJoin = "round"; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
}
function nightAlpha() { const ph = (time / 240) % 1; return clamp(.5 - .5 * Math.cos(ph * Math.PI * 2), 0, 1) * .62; }

function drawWorld() {
  const hw = W / 2 / cam.z + 80, hh = H / 2 / cam.z + 80, x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;
  g.fillStyle = "#0a2540"; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = "#6c7280"; g.fillRect(-14, -14, WORLD + 28, WORLD + 28);
  g.fillStyle = "#2a2e38"; g.fillRect(0, 0, WORLD, WORLD);
  const i0 = clamp(Math.floor(x0 / P) - 1, 0, N - 1), i1 = clamp(Math.floor(x1 / P) + 1, 0, N - 1), j0 = clamp(Math.floor(y0 / P) - 1, 0, N - 1), j1 = clamp(Math.floor(y1 / P) + 1, 0, N - 1);
  // 도로 표시
  g.lineWidth = 3; g.strokeStyle = "#e2b93b"; g.setLineDash([26, 22]);
  for (let k = clamp(Math.floor(y0 / P), 0, N); k <= clamp(Math.floor(y1 / P) + 1, 0, N); k++) for (let i = i0; i <= i1; i++) { g.beginPath(); g.moveTo(i * P + R, cx(k)); g.lineTo((i + 1) * P, cx(k)); g.stroke(); }
  for (let k = clamp(Math.floor(x0 / P), 0, N); k <= clamp(Math.floor(x1 / P) + 1, 0, N); k++) for (let j = j0; j <= j1; j++) { g.beginPath(); g.moveTo(cx(k), j * P + R); g.lineTo(cx(k), (j + 1) * P); g.stroke(); }
  g.setLineDash([]); g.fillStyle = "rgba(255,255,255,.75)";
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {   // 횡단보도
    const b = blocks[i][j];
    for (let k = 0; k < 7; k++) { const o = 8 + k * 15; g.fillRect(b.x + o, b.y - 18, 8, 14); g.fillRect(b.x + o, b.y + b.h + 4, 8, 14); g.fillRect(b.x - 18, b.y + o, 14, 8); g.fillRect(b.x + b.w + 4, b.y + o, 14, 8); }
  }
  // 블록 (인도 → 그림자 → 지붕/공원)
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const b = blocks[i][j]; g.fillStyle = b.park ? "#2f6d3c" : "#7d828d"; g.fillRect(b.x, b.y, b.w, b.h); if (b.park) { g.strokeStyle = "#8d929d"; g.lineWidth = SW - 4; g.strokeRect(b.x + SW / 2 - 2, b.y + SW / 2 - 2, b.w - SW + 4, b.h - SW + 4); } }
  g.fillStyle = "rgba(0,0,0,.28)";
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const bl of blocks[i][j].bl) g.fillRect(bl.x + bl.ht * .75, bl.y + bl.ht * .75, bl.w, bl.h);
  g.lineWidth = 2;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const b = blocks[i][j];
    for (const bl of b.bl) {
      g.fillStyle = bl.color; g.fillRect(bl.x, bl.y, bl.w, bl.h); g.strokeStyle = "rgba(0,0,0,.4)"; g.strokeRect(bl.x, bl.y, bl.w, bl.h);
      g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(bl.x + 8, bl.y + 8, bl.w - 16, bl.h - 16);
      g.fillStyle = "#454b57"; for (const u of bl.units) g.fillRect(u.x, u.y, u.w, u.h);
    }
    if (b.plaza) { g.fillStyle = "#cfd4dc"; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, 62, 0, 7); g.fill(); g.fillStyle = "#4aa8d8"; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, 48, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, 10, 0, 7); g.fill(); }
  }
  // 정비소 / 경찰서 / 미션 마커
  const pulse = 1 + Math.sin(time * 5) * .08;
  g.fillStyle = "rgba(60,220,255,.25)"; g.strokeStyle = "#3ce0ff"; g.lineWidth = 4; g.beginPath(); g.arc(SPRAY.x, SPRAY.y, 46 * pulse, 0, 7); g.fill(); g.stroke();
  g.font = "bold 26px system-ui"; g.textAlign = "center"; g.fillStyle = "#3ce0ff"; g.fillText("🔧", SPRAY.x, SPRAY.y + 9);
  for (const s of starters) {
    const [ch, col] = KIND[s.kind], on = s.cd <= 0 && !mission, x = cx(s.i), y = cx(s.j);
    g.globalAlpha = on ? 1 : .3; g.fillStyle = col + "44"; g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 44 * pulse, 0, 7); g.fill(); g.stroke();
    g.fillStyle = col; g.font = "900 34px system-ui"; g.fillText(ch, x, y + 12); g.globalAlpha = 1;
  }
  if (mission) { const s = mission.steps[mission.si]; g.fillStyle = "rgba(255,230,80,.3)"; g.strokeStyle = "#ffe650"; g.lineWidth = 5; g.beginPath(); g.arc(s.x, s.y, 52 * pulse, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#ffe650"; g.font = "900 30px system-ui"; g.fillText(mission.kind === "race" ? String(mission.si + 1) : "★", s.x, s.y + 11); }
  // 가로등 기둥
  g.fillStyle = "#222"; for (let i = i0; i <= i1 + 1 && i <= N; i++) for (let j = j0; j <= j1 + 1 && j <= N; j++) for (const [ox, oy] of [[-1, -1], [1, 1]]) { g.beginPath(); g.arc(cx(i) + ox * (R / 2 + 8), cx(j) + oy * (R / 2 + 8), 3, 0, 7); g.fill(); }
  // 바닥 파티클(연기는 차 아래)
  for (const p of parts) if (p.col === "smoke") { g.globalAlpha = (p.life / p.max) * .5; g.fillStyle = "#cfd2d8"; g.beginPath(); g.arc(p.x, p.y, p.r * (1.5 - p.life / p.max * .5), 0, 7); g.fill(); g.globalAlpha = 1; }
  // 보행자
  for (const p of peds) {
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    g.save(); g.translate(p.x, p.y); g.rotate(p.a);
    if (p.down > 0) { g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, 9, 4, 0, 0, 7); g.fill(); }
    else { const sw = Math.sin(time * 9 + p.s) * 2.5; g.fillStyle = "#333"; g.fillRect(-3 + sw, -5, 5, 3); g.fillRect(-3 - sw, 2, 5, 3); g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, 4.5, 8, 0, 0, 7); g.fill(); g.fillStyle = "#f1c8a0"; g.beginPath(); g.arc(1, 0, 4, 0, 7); g.fill(); }
    g.restore();
  }
  for (const r of runners) { g.fillStyle = "#8395a7"; g.beginPath(); g.ellipse(r.x, r.y, 4.5, 8, r.a, 0, 7); g.fill(); g.fillStyle = "#f1c8a0"; g.beginPath(); g.arc(r.x, r.y, 4, 0, 7); g.fill(); }
  for (const c of cars) if (c.x > x0 - 60 && c.x < x1 + 60 && c.y > y0 - 60 && c.y < y1 + 60) drawCar(c);
  // 플레이어(도보)
  if (!P1.car) {
    g.save(); g.translate(P1.x, P1.y); g.rotate(P1.a); const sw = (keys.up || keys.down || keys.left || keys.right) ? Math.sin(time * 14) * 3 : 0;
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(2, 3, 9, 6, 0, 0, 7); g.fill();
    g.fillStyle = "#222"; g.fillRect(-3 + sw, -6, 6, 3.5); g.fillRect(-3 - sw, 2.5, 6, 3.5);
    g.fillStyle = "#ff7a59"; g.beginPath(); g.ellipse(0, 0, 5.5, 9, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = "#f1c8a0"; g.beginPath(); g.arc(1, 0, 4.6, 0, 7); g.fill(); g.fillStyle = "#3b2a20"; g.beginPath(); g.arc(-.5, 0, 4.6, Math.PI * .6, Math.PI * 1.4); g.fill();
    g.restore();
  }
  // 나무, 불꽃 파티클
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const t of blocks[i][j].trees) { g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.arc(t.x + 5, t.y + 5, t.r, 0, 7); g.fill(); g.fillStyle = "#1e5a2c"; g.beginPath(); g.arc(t.x, t.y, t.r, 0, 7); g.fill(); g.fillStyle = "#2f8a44"; g.beginPath(); g.arc(t.x - t.r * .25, t.y - t.r * .25, t.r * .6, 0, 7); g.fill(); }
  for (const p of parts) if (p.col !== "smoke") { g.globalAlpha = p.life / p.max; g.fillStyle = p.col; g.fillRect(p.x, p.y, p.r, p.r); g.globalAlpha = 1; }
  for (const s of shells) { g.fillStyle = "#ffd166"; g.beginPath(); g.arc(s.x, s.y, 6, 0, 7); g.fill(); g.fillStyle = "rgba(255,150,40,.5)"; g.beginPath(); g.arc(s.x - s.vx * .02, s.y - s.vy * .02, 9, 0, 7); g.fill(); }
  for (const h of helis) {   // 헬기: 지상 서치라이트 + 그림자 + 회전 날개
    const d = Math.hypot(h.x - P1.x, h.y - P1.y);
    if (d < 360) { const gr = g.createRadialGradient(P1.x, P1.y, 0, P1.x, P1.y, 95); gr.addColorStop(0, "rgba(255,250,200,.45)"); gr.addColorStop(1, "rgba(255,250,200,0)"); g.fillStyle = gr; g.fillRect(P1.x - 95, P1.y - 95, 190, 190); }
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(h.x + 30, h.y + 40, 30, 12, 0, 0, 7); g.fill();
    g.save(); g.translate(h.x, h.y); g.rotate(Math.atan2(h.vy, h.vx));
    g.fillStyle = "#2b3550"; g.beginPath(); g.ellipse(0, 0, 30, 14, 0, 0, 7); g.fill(); g.fillRect(-58, -3, 34, 6); g.fillStyle = "#9ad0ff"; g.beginPath(); g.ellipse(14, 0, 10, 8, 0, 0, 7); g.fill();
    g.fillStyle = Math.floor(time * 6) % 2 ? "#ff3b3b" : "#3b6bff"; g.beginPath(); g.arc(-4, 0, 4, 0, 7); g.fill();
    g.strokeStyle = "rgba(220,230,255,.55)"; g.lineWidth = 4; g.rotate(h.rot); g.beginPath(); g.moveTo(-62, 0); g.lineTo(62, 0); g.moveTo(0, -62); g.lineTo(0, 62); g.stroke();
    g.restore();
  }
}

function drawCar(c) {
  g.save(); g.translate(c.x, c.y); g.rotate(c.a);
  const L = c.len, Wd = c.wid;
  if (c.type === "tank") {   // 탱크: 무한궤도 + 회전 포탑
    g.fillStyle = "rgba(0,0,0,.3)"; rrect(-L / 2 + 4, -Wd / 2 + 5, L, Wd, 8); g.fill();
    g.fillStyle = "#23281a"; rrect(-L / 2, -Wd / 2, L, 13, 5); g.fill(); rrect(-L / 2, Wd / 2 - 13, L, 13, 5); g.fill();
    g.fillStyle = c.hp < 25 ? "#6b6b6b" : c.color; rrect(-L / 2 + 4, -Wd / 2 + 8, L - 8, Wd - 16, 6); g.fill(); g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 2; g.stroke();
    g.save(); g.rotate((c.tur || c.a) - c.a); g.fillStyle = "#3a4526"; g.fillRect(0, -4, 52, 8); g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,.5)"; g.stroke(); g.fillStyle = "#566a35"; g.beginPath(); g.arc(-3, -3, 8, 0, 7); g.fill(); g.restore();
    g.restore(); return;
  }
  g.fillStyle = "rgba(0,0,0,.3)"; rrect(-L / 2 + 3, -Wd / 2 + 4, L, Wd, 8); g.fill();
  g.fillStyle = c.hp < 25 ? "#6b6b6b" : c.color; rrect(-L / 2, -Wd / 2, L, Wd, 8); g.fill(); g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 2; g.stroke();
  if (c.type === "police") { g.fillStyle = "#1c1f26"; g.fillRect(-L * .35, -Wd / 2, L * .7, 6); g.fillRect(-L * .35, Wd / 2 - 6, L * .7, 6); }
  g.fillStyle = "#1b2837"; rrect(L * .1, -Wd / 2 + 4, L * .2, Wd - 8, 4); g.fill(); rrect(-L * .38, -Wd / 2 + 4, L * .13, Wd - 8, 3); g.fill();   // 앞/뒤 유리
  g.fillStyle = "rgba(0,0,0,.18)"; rrect(-L * .22, -Wd / 2 + 3, L * .3, Wd - 6, 4); g.fill();                                              // 지붕
  if (c.type === "taxi") { g.fillStyle = "#fff"; g.fillRect(-4, -5, 9, 10); }
  if (c.type === "police") { const f = Math.floor(time * 6) % 2, st = stars() > 0; g.fillStyle = st && f ? "#ff3b3b" : "#7a1c1c"; g.fillRect(-4, -Wd / 2 + 5, 8, 9); g.fillStyle = st && !f ? "#3b6bff" : "#1c2a6e"; g.fillRect(-4, 1, 8, 9); }
  if (c.type === "jeep") { g.fillStyle = "#3d4a26"; g.beginPath(); g.arc(-6, -7, 5, 0, 7); g.fill(); g.beginPath(); g.arc(-6, 7, 5, 0, 7); g.fill(); g.fillStyle = "#222"; g.fillRect(-2, -2, 12, 4); }   // 군인 + 기관총
  g.fillStyle = "#fff6b0"; g.fillRect(L / 2 - 4, -Wd / 2 + 3, 4, 6); g.fillRect(L / 2 - 4, Wd / 2 - 9, 4, 6);
  g.fillStyle = c.brake > 0 ? "#ff2020" : "#9c2a2a"; g.fillRect(-L / 2, -Wd / 2 + 3, 3, 6); g.fillRect(-L / 2, Wd / 2 - 9, 3, 6);
  g.restore();
}

function drawNight() {
  const a = nightAlpha(); if (a < .04) return;
  dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = "source-over"; dg.clearRect(0, 0, W, H);
  dg.fillStyle = `rgba(4,8,30,${a})`; dg.fillRect(0, 0, W, H);
  dg.globalCompositeOperation = "destination-out"; dg.translate(W / 2, H / 2); dg.scale(cam.z, cam.z); dg.translate(-cam.x, -cam.y);
  const glow = (x, y, r, s) => { const gr = dg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${s})`); gr.addColorStop(1, "rgba(0,0,0,0)"); dg.fillStyle = gr; dg.fillRect(x - r, y - r, r * 2, r * 2); };
  const hw = W / 2 / cam.z + 100, hh = H / 2 / cam.z + 100;
  for (const c of cars) { if (Math.abs(c.x - cam.x) > hw || Math.abs(c.y - cam.y) > hh || c.hp <= 0) continue; const hx = Math.cos(c.a), hy = Math.sin(c.a); glow(c.x + hx * 70, c.y + hy * 70, 95, .95); glow(c.x + hx * 30, c.y + hy * 30, 55, .8); }
  for (let i = clamp(Math.floor((cam.x - hw) / P), 0, N); i <= clamp(Math.floor((cam.x + hw) / P) + 1, 0, N); i++) for (let j = clamp(Math.floor((cam.y - hh) / P), 0, N); j <= clamp(Math.floor((cam.y + hh) / P) + 1, 0, N); j++) for (const [ox, oy] of [[-1, -1], [1, 1]]) glow(cx(i) + ox * (R / 2 + 8), cx(j) + oy * (R / 2 + 8), 150, .9);
  if (!P1.car) glow(P1.x, P1.y, 70, .7);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dark, 0, 0, W * DPR, H * DPR); g.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// 미니맵 (사전 렌더)
const MM = 0.1, mmc = document.createElement("canvas"); mmc.width = mmc.height = Math.ceil(WORLD * MM); {
  const m = mmc.getContext("2d"); m.fillStyle = "#101a2e"; m.fillRect(0, 0, mmc.width, mmc.height); m.fillStyle = "#4a5160"; m.fillRect(0, 0, WORLD * MM, WORLD * MM);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const b = blocks[i][j]; m.fillStyle = b.park ? "#2f6d3c" : "#1e2432"; m.fillRect(b.x * MM, b.y * MM, b.w * MM, b.h * MM); }
}
function drawMinimap() {
  const S = Math.min(190, Math.max(130, W * .2)), px = 20 + S / 2, py = H - 20 - S / 2, span = 1500, sc = S / span;
  g.save(); g.beginPath(); g.arc(px, py, S / 2, 0, 7); g.clip();
  g.fillStyle = "#0a2540"; g.fillRect(px - S / 2, py - S / 2, S, S);
  const sw = span * MM; g.drawImage(mmc, P1.x * MM - sw / 2, P1.y * MM - sw / 2, sw, sw, px - S / 2, py - S / 2, S, S);
  const blip = (x, y, col, r) => { const bx = px + (x - P1.x) * sc, by = py + (y - P1.y) * sc, d = Math.hypot(bx - px, by - py), lim = S / 2 - 6; let X = bx, Y = by; if (d > lim) { X = px + (bx - px) / d * lim; Y = py + (by - py) / d * lim; } g.fillStyle = col; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); };
  for (const s of starters) if (s.cd <= 0 && !mission) blip(cx(s.i), cx(s.j), KIND[s.kind][1], 5);
  blip(SPRAY.x, SPRAY.y, "#3ce0ff", 4);
  for (const c of cars) if (c.ai === "police" && stars() > 0) blip(c.x, c.y, c.type === "police" ? (Math.floor(time * 6) % 2 ? "#ff4040" : "#4060ff") : "#8fbf4a", c.type === "tank" ? 6 : 4);
  for (const h of helis) blip(h.x, h.y, "#ffffff", 6);
  if (mission) { const s = mission.steps[mission.si]; blip(s.x, s.y, "#ffe650", 6); }
  g.translate(px, py); g.rotate(P1.a + Math.PI / 2); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill();
  g.restore(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(px, py, S / 2, 0, 7); g.stroke();
}

function drawHud() {
  const st = stars(), blink = st > 0 && nearPoliceBlink();
  T("$" + money.toLocaleString(), 24, 48, 34, "#8df08d");
  T("최고 $" + best.toLocaleString(), 24, 72, 14, "rgba(255,255,255,.65)");
  let s = ""; for (let i = 0; i < 5; i++) s += i < st ? "★" : "☆"; T(s, 24, 108, 30, st > 0 ? (blink ? "#ff5050" : "#ffd23f") : "rgba(255,255,255,.45)");
  T("현상금 $" + bounty.toLocaleString(), 24, 134, 19, "#ff9f43");
  if (st > 0) T(FORCE_NAME[st], 24, 156, 14, "#ff8b8b");
  feed.forEach((f, i) => { g.globalAlpha = clamp(f.t, 0, 1); T(f.s, 24, 180 + i * 18, 14, "#ffd9a0"); g.globalAlpha = 1; });
  if (P1.bust > 0) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(W / 2 - 110, 78, 220, 16); g.fillStyle = "#ff4d4d"; g.fillRect(W / 2 - 108, 80, 216 * P1.bust, 12); T("체포 게이지 — 속도를 내서 도망치세요!", W / 2, 70, 14, "#fff", "center"); }
  if (P1.car) {
    const c = P1.car, sp = Math.round(carSpeed(c) * .36), bx = W - 220, by = H - 70;
    g.fillStyle = "rgba(10,12,24,.7)"; rrect(bx - 10, by - 40, 210, 82, 12); g.fill();
    T(sp + " km/h", bx + 190, by - 4, 30, "#fff", "right");
    g.fillStyle = "rgba(255,255,255,.15)"; g.fillRect(bx, by + 8, 190, 10); g.fillStyle = c.hp > 50 ? "#4cd964" : c.hp > 25 ? "#ffcc00" : "#ff3b30"; g.fillRect(bx, by + 8, 190 * c.hp / 100, 10);
    T("차량 상태", bx, by + 34, 12, "rgba(255,255,255,.7)");
  }
  if (mission) {
    const m = mission, stp = m.steps[m.si], d = Math.round(Math.hypot(P1.x - stp.x, P1.y - stp.y) / 10);
    g.fillStyle = "rgba(10,12,24,.72)"; rrect(W - 330, 20, 310, 104, 12); g.fill();
    T(m.title, W - 316, 48, 18, "#ffd166"); T(stp.txt, W - 316, 72, 14, "#fff");
    T(`남은 시간 ${Math.max(0, Math.ceil(m.time))}초`, W - 316, 96, 16, m.time < 15 ? "#ff6b6b" : "#fff"); T(`거리 ${d}m · 보상 $${m.reward}`, W - 316, 116, 13, "rgba(255,255,255,.7)");
    const sx = (stp.x - cam.x) * cam.z + W / 2, sy = (stp.y - cam.y) * cam.z + H / 2;
    if (sx < 40 || sx > W - 40 || sy < 40 || sy > H - 40) {
      const a = Math.atan2(sy - H / 2, sx - W / 2), ex = clamp(W / 2 + Math.cos(a) * W, 50, W - 50), ey = clamp(H / 2 + Math.sin(a) * H, 50, H - 50);
      g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = "#ffe650"; g.strokeStyle = "#000"; g.lineWidth = 3; g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -12); g.lineTo(-4, 0); g.lineTo(-10, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
    }
  }
  if (hintS) T(hintS, W / 2, H - 56, 20, "#fff", "center");
  if (toastT > 0) { g.globalAlpha = clamp(toastT, 0, 1); T(toastS, W / 2, H * .22, 28, "#ffe08a", "center"); g.globalAlpha = 1; }
  T(`♪ 네온FM ${musicOn ? "ON" : "OFF"} (M)`, W - 20, 150 + (mission ? 0 : -30), 13, "rgba(255,255,255,.55)", "right");
  const clock = ((time / 240 + .35) % 1) * 24; T(`${String(Math.floor(clock)).padStart(2, "0")}:${String(Math.floor(clock % 1 * 60)).padStart(2, "0")}`, W - 20, H - 120 + (P1.car ? 0 : 60), 16, "rgba(255,255,255,.6)", "right");
  drawMinimap();
}
function nearPoliceBlink() { return Math.floor(time * 4) % 2 === 0; }

function drawTitle() {
  g.fillStyle = "rgba(3,6,20,.82)"; g.fillRect(0, 0, W, H);
  const cy = H * .36;
  g.save(); g.shadowColor = "#ff2e93"; g.shadowBlur = 30; T("NEON HARBOR", W / 2, cy, Math.min(84, W / 9), "#ff4fa8", "center"); g.restore();
  g.save(); g.shadowColor = "#2ee6ff"; g.shadowBlur = 18; T("오픈월드 드라이빙", W / 2, cy + 46, 28, "#7be9ff", "center"); g.restore();
  const p = .6 + .4 * Math.sin(performance.now() / 300); g.globalAlpha = p; T("▶ Enter / Space / 클릭으로 시작", W / 2, cy + 120, 24, "#fff", "center"); g.globalAlpha = 1;
  const L = ["W A S D / 방향키 : 이동·운전", "E : 차 타기/내리기    Space : 핸드브레이크    Shift : 달리기", "H : 경적    M : 음악    P : 일시정지    X : 자수(기록 등록)", "미션 마커(D/R/G)로 돈을 벌고, 경찰은 따돌리세요 — 정비소(🔧)에서 수배 해제"];
  L.forEach((s, i) => T(s, W / 2, cy + 180 + i * 28, 16, "rgba(255,255,255,.8)", "center"));
  const by = cy + 180 + L.length * 28 + 18;
  if (titleBoard.length && by + 26 + titleBoard.length * 22 < H - 36) {
    T("🏆 최고 현상금 TOP " + titleBoard.length, W / 2, by, 18, "#ffd166", "center");
    titleBoard.forEach((r, i) => T(`${i + 1}. ${r.name}   $${r.bounty.toLocaleString()}`, W / 2, by + 26 + i * 22, 15, "#fff", "center"));
  }
  T("100% 오리지널 · 최고 기록 $" + best.toLocaleString(), W / 2, H - 28, 13, "rgba(255,255,255,.4)", "center");
}

function render() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  g.save(); g.translate(W / 2 + (Math.random() - .5) * cam.shake, H / 2 + (Math.random() - .5) * cam.shake); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
  drawWorld(); g.restore();
  drawNight();
  if (mode === "title") { drawTitle(); return; }
  drawHud();
  if (mode === "pause") { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(0, 0, W, H); T("일시정지 (P)", W / 2, H / 2, 40, "#fff", "center"); }
}

// ---------- 현상금 순위표 (Supabase 선택, 없으면 localStorage) ----------
const useSB = () => window.SUPABASE_URL && window.SUPABASE_ANON_KEY;
const sbH = () => ({ apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY, "Content-Type": "application/json" });
let titleBoard = [];
const ov = id => document.getElementById(id);
async function loadBoard(n = 10) {
  if (useSB()) { try { const r = await fetch(`${SUPABASE_URL}/rest/v1/bounties?select=name,bounty&order=bounty.desc&limit=${n}`, { headers: sbH() }); if (r.ok) return await r.json(); } catch (e) {} }
  return JSON.parse(localStorage.getItem("nhBoard") || "[]").slice(0, n);
}
async function saveBounty(name, b) {
  b = Math.min(b, 2000000);
  if (useSB()) { try { const r = await fetch(SUPABASE_URL + "/rest/v1/bounties", { method: "POST", headers: { ...sbH(), Prefer: "return=minimal" }, body: JSON.stringify({ name, bounty: b }) }); if (r.ok) return; } catch (e) {} }
  const a = JSON.parse(localStorage.getItem("nhBoard") || "[]"); a.push({ name, bounty: b }); a.sort((x, y) => y.bounty - x.bounty);
  localStorage.setItem("nhBoard", JSON.stringify(a.slice(0, 30)));
}
async function renderBoard(myName, myBounty) {
  const ol = ov("board"); ol.textContent = ""; const rows = await loadBoard(10); titleBoard = rows.slice(0, 5); let marked = false;
  rows.forEach((r, i) => {
    const li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("span"), c = document.createElement("span");
    if (!marked && myName && r.name === myName && r.bounty === Math.min(myBounty, 2000000)) { li.className = "me"; marked = true; }
    a.className = "rk"; a.textContent = i + 1; b.className = "nm"; b.textContent = r.name; c.className = "bt"; c.textContent = "$" + r.bounty.toLocaleString();   // textContent로 XSS 방지
    li.append(a, b, c); ol.append(li);
  });
  ov("note").textContent = useSB() ? "접속한 모든 플레이어의 순위입니다" : "지금은 이 브라우저에만 저장되는 순위입니다 (Supabase 연결 시 전체 공유)";
}
function showOver(why) {
  ov("ovTitle").textContent = why.includes("자수") ? "자수 완료" : "체포됨!"; ov("ovWhy").textContent = why;
  ov("ovBounty").textContent = "최종 현상금 $" + bounty.toLocaleString(); ov("save").disabled = bounty <= 0;
  ov("over").classList.add("show"); renderBoard(); setTimeout(() => ov("nick").focus(), 50);
}
ov("save").addEventListener("click", async e => { const name = (ov("nick").value.trim() || "익명").slice(0, 12); e.target.disabled = true; await saveBounty(name, bounty); renderBoard(name, bounty); });
function resetRun() {
  ov("over").classList.remove("show"); ov("nick").blur();
  money = 250; heat = 0; bounty = 0; prevStars = 0; feed = []; crimeCd = {}; mission = null; starters.forEach(s => s.cd = 0);
  P1.x = cx(2) + 110; P1.y = cx(3) + 48; P1.a = 0; P1.car = null; P1.bust = 0; initWorld(); cam.x = P1.x; cam.y = P1.y;
  for (const k in keys) keys[k] = false; mode = "play"; toast("새 도전! 최고 현상금을 노려보세요", 4);
}
ov("again").addEventListener("click", resetRun);
loadBoard(5).then(r => { titleBoard = r; });

let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (mode === "play") update(dt);
  else if (mode === "title") { time += dt; cam.x = cx(3) + Math.cos(time * .15) * 300; cam.y = cx(3) + Math.sin(time * .15) * 300; cam.z = .9; for (const c of cars) if (c.ai === "traffic") { trafficAI(c, dt); carStep(c, dt); } }
  render(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
