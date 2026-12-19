// Dr. Stro — el hareketleriyle yönetilen 3D uçan kılıç parçacık motoru
'use strict';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
const MAX = 16000;
const MP_VER = '0.10.18';
const MP_URLS = [
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`,
  `https://unpkg.com/@mediapipe/tasks-vision@${MP_VER}`
];
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const THREE_URLS = [
  './lib/three.module.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  'https://unpkg.com/three@0.170.0/build/three.module.min.js'
];

// ---------------------------------------------------------------- settings
const DEF = { density: isMobile ? 7000 : 12000, size: 1, speed: 1, sens: 1.2, glow: 1, vol: 0.7, music: 0, gmus: 0.6, palette: 0, shape: 0, facing: 'user', mix: false, space: 0.85, magic: 0.85, sparks: 0.8, mcol: 0, shake: true, bloom: 0.55, hand: 'both', cvd: false, flow: 0.75, silent: true, mirror: 0, ghost: true };
let S = { ...DEF };
let hadSaved = false;
try { const raw = localStorage.getItem('kf-settings'); hadSaved = !!raw; Object.assign(S, JSON.parse(raw || '{}')); } catch (e) {}
// people who ask their device for less motion start with no shake, no vibration and a softer flash
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// v7: the camera image is never shown and only the front camera is used
delete S.camOp; S.facing = 'user';
for (const k of ['music', 'sparks', 'gmus']) if (!(S[k] >= 0 && S[k] <= 1)) S[k] = DEF[k];
if (typeof S.shake !== 'boolean') S.shake = true; S.mcol = S.mcol ? 1 : 0;
if (!hadSaved && RM) { S.shake = false; S.bloom = 0.3; }
if (!(S.bloom >= 0 && S.bloom <= 1)) S.bloom = DEF.bloom;
if (!['both', 'one', 'right', 'left'].includes(S.hand)) S.hand = 'both';
S.cvd = !!S.cvd;
if (!(S.flow >= 0 && S.flow <= 1)) S.flow = DEF.flow;
if (typeof S.silent !== 'boolean') S.silent = true;
if (!(S.mirror >= 0 && S.mirror <= 0.5)) S.mirror = 0;
if (typeof S.ghost !== 'boolean') S.ghost = true;
const save = () => { try { localStorage.setItem('kf-settings', JSON.stringify(S)); } catch (e) {} };

const PALETTES = [
  { name: 'Yeşim', c: ['#5dff7a', '#e6ff4a', '#ffd34a'] },
  { name: 'Altın', c: ['#ffb627', '#ffe27a', '#ff7a2a'] },
  { name: 'Buz', c: ['#4ad8ff', '#a9f0ff', '#6a8cff'] },
  { name: 'Ateş', c: ['#ff4a2a', '#ffb02e', '#ff2a6a'] },
  { name: 'Neon', c: ['#c04aff', '#ff4ad8', '#4af0ff'] },
  { name: 'Gümüş', c: ['#cfe3ff', '#ffffff', '#9fb4ff'] },
  { name: 'Orman', c: ['#2aff9e', '#7affd0', '#b6ff4a'] },
  { name: 'Gökkuşağı', c: ['#ff4a6a', '#4affb0', '#5a8cff'] },
  { name: 'Nebula', c: ['#8a5cff', '#ff6ad5', '#5ad1ff'] },
  { name: 'Mistik', c: ['#ff8a1a', '#ffc45a', '#ff5a1a'] },
  { name: 'Okyanus', c: ['#1ad1c9', '#4a9cff', '#b5fff3'] },
  { name: 'Kan Ayı', c: ['#ff2a3a', '#ff7a8a', '#b01a4a'] },
  { name: 'Şafak', c: ['#ff9ab0', '#ffd1a0', '#a0b8ff'] },
  { name: 'Zümrüt', c: ['#00e68a', '#00b3a0', '#c8ffe8'] },
  { name: 'Ay ışığı', c: ['#e8e6ff', '#a8b8ff', '#ffffff'] },
  { name: 'Siber', c: ['#00ffd5', '#ff00a8', '#fff200'] },
  { name: 'Mor Ateş', c: ['#b44aff', '#ff4ab4', '#ffa04a'] },
  { name: 'Buzul Ateş', c: ['#4ad8ff', '#ff6a2a', '#ffffff'] },
  { name: 'Kozmik', c: ['#ff3b5c','#ff7a2e','#ffc22e','#d6f53a','#5dff6a','#2effb0','#2ee6ff','#3a9cff','#5a5cff','#9a4aff','#e04aff','#ff4ab0'] },
  { name: 'Renk dostu', c: ['#56b4e9', '#e69f00', '#f0e442'] },
  { name: 'Kadim Mühür', c: ['#ffcf5a', '#fff4d0', '#ff8a1a'], need: 3 },
  { name: 'Gölge Yeşim', c: ['#2aff6a', '#b8ff3a', '#0aa86a'], need: 6 },
  { name: 'Yüce Büyücü', c: ['#ff5ad8', '#7ad8ff', '#fff6a0'], need: 10 }
];
const PTYPES = ['Kılıç', 'Yıldız', 'Küre', 'Kıvılcım', 'Rün', 'Kristal'];
function fixLooks() {
  const okList = (a, n, d) => { const r = Array.isArray(a) ? [...new Set(a.map(x => x | 0).filter(x => x >= 0 && x < n))] : []; return r.length ? r : d; };
  if (!(S.palette >= 0 && S.palette < PALETTES.length)) S.palette = 0;
  S.types = okList(S.types, PTYPES.length, [0]);
  S.pals = okList(S.pals, PALETTES.length, [S.palette]);
  if (!S.mix) { S.types = S.types.slice(0, 1); S.pals = S.pals.slice(0, 1); }
  S.palette = S.pals[0];
}
fixLooks();

// ---------------------------------------------------------------- particle state
const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), dirv = new Float32Array(MAX * 3);
const seed = new Float32Array(MAX), PA = new Float32Array(MAX), PB = new Float32Array(MAX), PC = new Float32Array(MAX);
const KK = new Float32Array(MAX), lastF = new Float32Array(MAX).fill(-1);
const SA = new Float32Array(MAX * 3), SB = new Float32Array(MAX * 3);
for (let i = 0; i < MAX; i++) {
  seed[i] = Math.random(); PA[i] = Math.random(); PB[i] = Math.random(); PC[i] = Math.random();
  KK[i] = 9 + 20 * Math.pow(Math.random(), 1.4);
  // sphere orbit basis, axes biased toward the viewer so the ball swirls like a vortex
  let nx = Math.random() * 2 - 1, ny = Math.random() * 2 - 1, nz = Math.random() * 2 - 1;
  const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz = nz / ln + 0.9;
  const l2 = Math.hypot(nx, ny, nz); nx /= l2; ny /= l2; nz /= l2;
  let rx = Math.abs(nx) < 0.9 ? 1 : 0, ry = Math.abs(nx) < 0.9 ? 0 : 1, rz = 0;
  let ax = ny * rz - nz * ry, ay = nz * rx - nx * rz, az = nx * ry - ny * rx;
  const la = Math.hypot(ax, ay, az); ax /= la; ay /= la; az /= la;
  SA[i * 3] = ax; SA[i * 3 + 1] = ay; SA[i * 3 + 2] = az;
  SB[i * 3] = ny * az - nz * ay; SB[i * 3 + 1] = nz * ax - nx * az; SB[i * 3 + 2] = nx * ay - ny * ax;
  const r = 4 + Math.random() * 8, th = Math.random() * TAU, ph = Math.acos(Math.random() * 2 - 1);
  pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th); pos[i * 3 + 2] = r * Math.cos(ph) - 4;
  dirv[i * 3] = Math.random() - 0.5; dirv[i * 3 + 1] = Math.random() - 0.5; dirv[i * 3 + 2] = Math.random() - 0.5;
}

// ---------------------------------------------------------------- shapes (local, radius ≈ 1)
// each returns a wrap fraction (0..1) for flowing shapes that loop, or -1
const O = [0, 0, 0];
function sphereAt(i, t, r) {
  const th = PC[i] * TAU + t * (0.9 + 0.7 * PA[i]) * 1.2;
  const c = Math.cos(th) * r, s = Math.sin(th) * r, j = i * 3;
  O[0] = SA[j] * c + SB[j] * s; O[1] = SA[j + 1] * c + SB[j + 1] * s; O[2] = SA[j + 2] * c + SB[j + 2] * s;
}
// solid edges and a chaos path for the newer shapes
const CUBE_V = [], CUBE_E = [], TET_V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], TET_E = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], OCT_E = [];
for (let k = 0; k < 8; k++) CUBE_V.push([k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]);
for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const d = a ^ b; if (d === 1 || d === 2 || d === 4) CUBE_E.push([a, b]); }
for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if ((a >> 1) !== (b >> 1)) OCT_E.push([a, b]);
for (const v of TET_V) { const l = Math.hypot(v[0], v[1], v[2]); v[0] /= l; v[1] /= l; v[2] /= l; }
// a point on the edge a-b at v, scaled and turned by ry then rx
function edgeP(V, a, b, v, sc, ry, rx) {
  const A = V[a], B = V[b];
  let x = (A[0] + (B[0] - A[0]) * v) * sc, y = (A[1] + (B[1] - A[1]) * v) * sc, z = (A[2] + (B[2] - A[2]) * v) * sc;
  if (ry) { const c = Math.cos(ry), s = Math.sin(ry), t = x * c + z * s; z = -x * s + z * c; x = t; }
  if (rx) { const c = Math.cos(rx), s = Math.sin(rx), t = y * c - z * s; z = y * s + z * c; y = t; }
  O[0] = x; O[1] = y; O[2] = z;
}
const LOR_N = 5000, LOR = new Float32Array(LOR_N * 3 + 3);
(() => { let x = 0.1, y = 0, z = 0; const h = 0.006;
  for (let k = -400; k <= LOR_N; k++) {
    const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - 8 / 3 * z; x += dx * h; y += dy * h; z += dz * h;
    if (k >= 0) { LOR[k * 3] = x / 21; LOR[k * 3 + 1] = (z - 24) / 21; LOR[k * 3 + 2] = y / 21; }
  } })();
const SHAPES = [
  { name: 'Küre', tilt: 0, spin: 0.15, f(i, t) { sphereAt(i, t, 1 - 0.18 * PB[i] * PB[i]); return -1; } },
  { name: 'Kalp', tilt: 0, spin: 0.35, f(i, t) {
    const th = PA[i] * TAU + t * 0.45, s = 0.5 + 0.5 * Math.sqrt(PB[i]), sn = Math.sin(th);
    O[0] = 16 * sn * sn * sn / 16 * s * 1.05;
    O[1] = (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16 * s * 1.05 + 0.12;
    O[2] = (PC[i] - 0.5) * 0.35 * s; return -1; } },
  { name: 'Galaksi', tilt: -1.0, spin: 0, f(i, t) {
    const arm = Math.floor(PB[i] * 3), r = 0.06 + 1.15 * Math.pow(PA[i], 0.75);
    const a = arm * TAU / 3 + r * 3.0 + (PC[i] - 0.5) * (0.9 - r * 0.4) + t * 0.55 / (0.25 + r);
    O[0] = r * Math.cos(a); O[2] = r * Math.sin(a); O[1] = (PC[i] - 0.5) * 0.14 * (1.2 - r); return -1; } },
  { name: 'Hortum', tilt: 0, spin: 0, f(i, t) {
    const h = (PC[i] + t * 0.11) % 1, r = (0.12 + 0.9 * Math.pow(h, 1.3)) * (0.85 + 0.15 * PB[i]);
    const a = PA[i] * TAU + t * 2.2 + h * 7;
    O[0] = r * Math.cos(a); O[2] = r * Math.sin(a); O[1] = (h - 0.5) * 2.3; return h; } },
  { name: 'DNA', tilt: 0, spin: 0.25, f(i, t) {
    const h = (PA[i] + t * 0.07) % 1, y = (h - 0.5) * 2.6, st = PB[i] < 0.4 ? 0 : PB[i] < 0.8 ? 1 : 2;
    const a = y * 3.0 + t * 0.6 + (st === 1 ? Math.PI : 0);
    if (st < 2) { const r = 0.55 + (PC[i] - 0.5) * 0.08; O[0] = r * Math.cos(a); O[2] = r * Math.sin(a); }
    else { const s = PC[i] * 2 - 1; O[0] = 0.55 * Math.cos(a) * s; O[2] = 0.55 * Math.sin(a) * s; }
    O[1] = y; return h; } },
  { name: 'Çiçek', tilt: -0.35, spin: 0, f(i, t) {
    const th = PA[i] * TAU + t * 0.28;
    if (PB[i] < 0.08) { const r = 0.16 * Math.sqrt(PB[i] / 0.08); O[0] = r * Math.cos(th * 5); O[1] = r * Math.sin(th * 5); O[2] = 0.12; return -1; }
    const r = (0.28 + 0.75 * Math.abs(Math.cos(3 * th))) * (0.35 + 0.65 * Math.sqrt(PC[i]));
    O[0] = r * Math.cos(th); O[1] = r * Math.sin(th); O[2] = 0.3 * r * r - 0.1; return -1; } },
  { name: 'Yıldız', tilt: 0, spin: 0.3, f(i, t) {
    const p = ((PA[i] + t * 0.05) % 1) * 10, k = Math.floor(p), fr = p - k;
    const r0 = k % 2 ? 0.42 : 1, r1 = k % 2 ? 1 : 0.42, a0 = k / 10 * TAU + Math.PI / 2, a1 = (k + 1) / 10 * TAU + Math.PI / 2;
    const s = 0.45 + 0.55 * Math.sqrt(PB[i]);
    O[0] = (Math.cos(a0) * r0 * (1 - fr) + Math.cos(a1) * r1 * fr) * s * 1.1;
    O[1] = (Math.sin(a0) * r0 * (1 - fr) + Math.sin(a1) * r1 * fr) * s * 1.1;
    O[2] = (PC[i] - 0.5) * 0.25; return -1; } },
  { name: 'Patlama', tilt: 0, spin: 0.1, f(i, t) {
    const f = (PC[i] + t * 0.32 * (0.7 + 0.6 * PB[i])) % 1, th = PA[i] * TAU, ph = Math.acos(PB[i] * 2 - 1);
    const r = 0.04 + 1.55 * Math.pow(f, 0.8);
    O[0] = r * Math.sin(ph) * Math.cos(th); O[1] = r * Math.sin(ph) * Math.sin(th); O[2] = r * Math.cos(ph); return f; } },
  { name: 'Satürn', tilt: 0.42, spin: 0.12, f(i, t) {
    if (PA[i] < 0.32) { sphereAt(i, t * 0.7, 0.5); return -1; }
    const rr = 0.78 + 0.6 * PB[i], a = PC[i] * TAU + t * 0.55 / rr;
    O[0] = rr * Math.cos(a); O[2] = rr * Math.sin(a); O[1] = Math.sin(PC[i] * 97) * 0.025; return -1; } },
  { name: 'Atom', tilt: 0.25, spin: 0.2, f(i, t) {
    if (PA[i] < 0.12) { sphereAt(i, t * 2, 0.17); return -1; }
    const k = Math.floor(PB[i] * 3), a = PC[i] * TAU + t * 1.7, w = (PB[i] * 3 - k - 0.5) * 0.08;
    const x = Math.cos(a) * (1.05 + w), y = Math.sin(a) * (0.36 + w), rot = k * Math.PI / 3;
    O[0] = x * Math.cos(rot) - y * Math.sin(rot); O[1] = x * Math.sin(rot) + y * Math.cos(rot); O[2] = y * 0.5 * Math.sin(rot + 1); return -1; } },
  { name: 'Sonsuz', tilt: 0, spin: 0.15, f(i, t) {
    const th = PA[i] * TAU + t * 0.55, sn = Math.sin(th), d = 1 + sn * sn;
    const r = 0.13 * Math.sqrt(PB[i]), ph = PC[i] * TAU + t * 2.2;
    O[0] = 1.3 * Math.cos(th) / d; O[1] = 1.3 * sn * Math.cos(th) / d + r * Math.cos(ph); O[2] = r * Math.sin(ph); return -1; } },
  { name: 'Dalga', tilt: 0.75, spin: 0, f(i, t) {
    const f = (PA[i] + t * 0.06) % 1, x = (f - 0.5) * 2.8, z = (PB[i] - 0.5) * 2.0;
    O[0] = x; O[2] = z; O[1] = 0.3 * Math.sin(x * 3 + t * 1.5) * Math.cos(z * 2.2 - t * 0.9) + (PC[i] - 0.5) * 0.04; return f; } }
  ,
  { name: 'Kara Delik', tilt: -1.12, spin: 0, f(i, t) {
    const u = PA[i];
    if (u < 0.68) { const r = 0.3 + 0.95 * Math.pow(PB[i], 1.6), a = PC[i] * TAU + t * 1.3 / Math.pow(r, 1.5); O[0] = r * Math.cos(a); O[2] = r * Math.sin(a); O[1] = ((u * 13.7) % 1 - 0.5) * 0.04 * r; return -1; }
    if (u < 0.84) { const a = PB[i] * TAU + t * 3, r = 0.24 + (PC[i] - 0.5) * 0.015; O[0] = r * Math.cos(a); O[1] = r * Math.sin(a) * 0.95; O[2] = r * Math.sin(a) * 0.3; return -1; }
    const h = (PC[i] + t * 0.35) % 1, sd = PB[i] < 0.5 ? 1 : -1, a = PB[i] * 40 + t * 4 + h * 9, w = 0.025 + 0.11 * h;
    O[0] = Math.cos(a) * w; O[2] = Math.sin(a) * w; O[1] = sd * (0.12 + h * 1.45); return h; } },
  { name: 'Tesserakt', tilt: 0.35, spin: 0.25, f(i, t) {
    const u = PA[i], e = Math.floor(PB[i] * 12) % 12, v = PC[i], E = CUBE_E[e];
    if (u < 0.55) { edgeP(CUBE_V, E[0], E[1], v, 0.72, 0, 0); return -1; }
    if (u < 0.85) { edgeP(CUBE_V, E[0], E[1], v, 0.36, -t * 0.9, t * 0.6); return -1; }
    const k = Math.floor(PB[i] * 8) % 8;
    edgeP(CUBE_V, k, k, 0, 0.72, 0, 0); const ox = O[0], oy = O[1], oz = O[2];
    edgeP(CUBE_V, k, k, 0, 0.36, -t * 0.9, t * 0.6);
    O[0] = ox + (O[0] - ox) * v; O[1] = oy + (O[1] - oy) * v; O[2] = oz + (O[2] - oz) * v; return -1; } },
  { name: 'Piramit', tilt: 0.2, spin: 0.3, f(i, t) {
    if (PA[i] < 0.8) { const E = TET_E[Math.floor(PB[i] * 6) % 6]; edgeP(TET_V, E[0], E[1], PC[i], 0.95, 0, 0); return -1; }
    sphereAt(i, t * 2, 0.16 + 0.08 * Math.sin(t * 3)); O[1] -= 0.08; return -1; } },
  { name: 'Kristal', tilt: 0, spin: 0.4, f(i, t) {
    const E = OCT_E[Math.floor(PB[i] * 12) % 12];
    if (PA[i] < 0.6) { edgeP(OCT_V, E[0], E[1], PC[i], 1.0, 0, 0); O[1] *= 1.35; return -1; }
    if (PA[i] < 0.9) { edgeP(OCT_V, E[0], E[1], PC[i], 0.5, t * 1.3, -t * 0.7); O[1] *= 1.35; return -1; }
    sphereAt(i, t * 3, 0.12); return -1; } },
  { name: 'Simit', tilt: 1.0, spin: 0.2, f(i, t) {
    const a = PA[i] * TAU + t * 0.4, b = PB[i] * TAU + t * 1.4 + a * 2, rr = 0.72 + 0.3 * Math.cos(b);
    O[0] = rr * Math.cos(a); O[2] = rr * Math.sin(a); O[1] = 0.3 * Math.sin(b); return -1; } },
  { name: 'Düğüm', tilt: 0.3, spin: 0.25, f(i, t) {
    const s = PA[i] * TAU + t * 0.35, ph = PB[i] * TAU + t * 2, r = 0.075 * Math.sqrt(PC[i]);
    O[0] = (Math.sin(s) + 2 * Math.sin(2 * s)) / 3 + r * Math.cos(ph); O[1] = (Math.cos(s) - 2 * Math.cos(2 * s)) / 3 + r * Math.sin(ph); O[2] = -Math.sin(3 * s) / 3 + r * Math.cos(ph * 1.3); return -1; } },
  { name: 'Kelebek', tilt: 0, spin: 0, f(i, t) {
    const th = PA[i] * 12 * Math.PI, e = Math.exp(Math.cos(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin(th / 12), 5), s = 0.27 * (0.85 + 0.15 * PB[i]);
    const x = Math.sin(th) * e * s, y = Math.cos(th) * e * s, fl = Math.sin(t * 3.2) * 0.9;
    O[0] = x * Math.cos(fl * 0.5); O[1] = y + 0.15; O[2] = -Math.abs(x) * Math.sin(fl * 0.5) + (PC[i] - 0.5) * 0.05; return -1; } },
  { name: 'Lotus', tilt: -0.55, spin: 0.12, f(i, t) {
    const L = Math.floor(PB[i] * 3), n = 8, k = Math.floor(PA[i] * n), ak = k * TAU / n + L * Math.PI / n + t * 0.15;
    const u = (PA[i] * n) % 1, w = (PC[i] - 0.5) * 2 * Math.sin(Math.PI * Math.sqrt(u)) * (0.32 - L * 0.06), len = (1.05 - L * 0.25) * u;
    const lift = 0.15 + L * 0.35, bloom = 0.85 + 0.15 * Math.sin(t * 1.5);
    O[0] = Math.cos(ak) * len * bloom - Math.sin(ak) * w * len; O[1] = Math.sin(ak) * len * bloom + Math.cos(ak) * w * len; O[2] = u * u * lift * 1.2 - 0.2; return -1; } },
  { name: 'Kar Tanesi', tilt: 0, spin: 0.25, f(i, t) {
    const a = Math.floor(PA[i] * 6) * TAU / 6, s = PB[i], c = PC[i], ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (c < 0.5) { x = s * 1.05; y = 0; }
    else { const b0 = c < 0.75 ? 0.4 : 0.7, sd = ((c * 4) % 1) < 0.5 ? 1 : -1, ln = s * (c < 0.75 ? 0.35 : 0.22); x = b0 + ln * 0.5; y = sd * ln * 0.866; }
    const tw = 1 + 0.04 * Math.sin(t * 4 + s * 9);
    O[0] = (x * ca - y * sa) * tw; O[1] = (x * sa + y * ca) * tw; O[2] = (PA[i] * 7 % 1 - 0.5) * 0.06; return -1; } },
  { name: 'Gezegenler', tilt: -0.9, spin: 0, f(i, t) {
    if (PA[i] < 0.24) { sphereAt(i, t * 1.5, 0.2); return -1; }
    const k = Math.floor(PB[i] * 5), rk = 0.42 + k * 0.2;
    if (PC[i] < 0.4) { const a = PC[i] / 0.4 * TAU; O[0] = rk * Math.cos(a); O[2] = rk * Math.sin(a); O[1] = 0; return -1; }
    const ak = t * 0.9 / Math.pow(rk, 1.5) + k * 1.7; sphereAt(i, t * 3, 0.045 + 0.018 * k);
    O[0] += rk * Math.cos(ak); O[2] += rk * Math.sin(ak); return -1; } },
  { name: 'Solucan Deliği', tilt: -0.25, spin: 0, f(i, t) {
    const h = (PC[i] + t * 0.13) % 1, y = (h - 0.5) * 2.4, r = 0.16 + 0.62 * y * y * (0.9 + 0.1 * PB[i]), a = PA[i] * TAU + t * 1.6 + y * 2.5;
    O[0] = r * Math.cos(a); O[2] = r * Math.sin(a); O[1] = y; return h; } },
  { name: 'Kaos', tilt: 0, spin: 0.15, f(i, t) {
    const s = (PA[i] + t * 0.012) % 1, q = s * (LOR_N - 1), k = q | 0, v = q - k, j = k * 3, r = 0.03 * PB[i];
    O[0] = LOR[j] + (LOR[j + 3] - LOR[j]) * v + r * Math.cos(PC[i] * TAU); O[1] = LOR[j + 1] + (LOR[j + 4] - LOR[j + 1]) * v + r * Math.sin(PC[i] * TAU); O[2] = LOR[j + 2] + (LOR[j + 5] - LOR[j + 2]) * v; return s; } },
  { name: 'Göz', tilt: 0, spin: 0, f(i, t) {
    const u = PA[i], b = PB[i];
    if (u < 0.34) { const th = b * TAU, sn = Math.sin(th); O[0] = 1.15 * Math.cos(th); O[1] = 0.55 * sn * Math.sqrt(Math.abs(sn)); O[2] = 0; return -1; }
    if (u < 0.6) { const a = b * TAU + t * 0.5, r = 0.4 * (0.78 + 0.22 * PC[i]); O[0] = Math.cos(a) * r; O[1] = Math.sin(a) * r; O[2] = 0.05; return -1; }
    if (u < 0.72) { const y = (b - 0.5) * 0.5, w = 0.07 * Math.sqrt(Math.max(0, 1 - 16 * y * y)) * (PC[i] * 2 - 1); O[0] = w; O[1] = y; O[2] = 0.08; return -1; }
    const a = b * TAU, f = (PC[i] + t * 0.4) % 1, r = 0.62 + f * 0.95 * (0.6 + 0.4 * Math.abs(Math.cos(a * 6)));
    O[0] = Math.cos(a) * r * 1.2; O[1] = Math.sin(a) * r * 0.85; O[2] = -0.1; return f; } },
  { name: 'Nautilus', tilt: 0, spin: 0.1, f(i, t) {
    if (PB[i] < 0.22) { const k = 1 + Math.floor(PC[i] * 15), th = k * 0.8, r = 0.026 * Math.exp(0.306 * th), v = PA[i]; O[0] = Math.cos(th) * r * v * 0.98; O[1] = Math.sin(th) * r * v * 0.98; O[2] = 0; return -1; }
    const s = (PA[i] + t * 0.03) % 1, th = s * 12.4, r = 0.026 * Math.exp(0.306 * th) * (0.97 + 0.06 * PC[i]);
    O[0] = Math.cos(th) * r - 0.2; O[1] = Math.sin(th) * r; O[2] = (PC[i] - 0.5) * 0.05; return s; } },
  { name: 'Yin Yang', tilt: 0, spin: 0.35, f(i, t) {
    const u = PA[i], b = PB[i] * TAU;
    if (u < 0.4) { O[0] = Math.cos(b); O[1] = Math.sin(b); }
    else if (u < 0.75) { const a = PB[i] * Math.PI, sd = u < 0.575 ? 1 : -1; O[0] = sd * 0.5 * Math.sin(a); O[1] = sd * 0.5 + 0.5 * Math.cos(a); }
    else { const sd = u < 0.875 ? 1 : -1, r = 0.14 * Math.sqrt(PC[i]); O[0] = Math.cos(b) * r; O[1] = sd * 0.5 + Math.sin(b) * r; }
    O[2] = (PC[i] - 0.5) * 0.04; return -1; } },
  { name: 'Hilal', tilt: 0, spin: 0, f(i, t) {
    const a0 = 0.871, b0 = 1.206, u = PA[i], w = Math.pow(PB[i], 0.7), rk = 1 + 0.02 * Math.sin(t * 2 + u * 30);
    const a = a0 + (TAU - 2 * a0) * u, b = b0 + (TAU - 2 * b0) * u;
    const ox = Math.cos(a) * rk, oy = Math.sin(a) * rk, ix = 0.35 + 0.82 * Math.cos(b), iy = 0.82 * Math.sin(b);
    const m = PC[i] < 0.5 ? w * 0.5 : 1 - w * 0.5;
    O[0] = ox + (ix - ox) * m + 0.15; O[1] = oy + (iy - oy) * m; O[2] = (PC[i] - 0.5) * 0.05; return -1; } },
  { name: 'Büyü Çemberi', tilt: 0, spin: 0, f(i, t) {
    const u = PA[i], b = PB[i];
    if (u < 0.3) { const a = b * TAU + t * 0.5, r = 1 + (Math.sin(b * TAU * 24) > 0 ? 0.03 : -0.02); O[0] = Math.cos(a) * r; O[1] = Math.sin(a) * r; }
    else if (u < 0.6) { const sq = u < 0.45 ? 0 : 1, rot = (sq ? -1 : 1) * t * 0.35 + sq * Math.PI / 4, q4 = b * 4, sd = Math.floor(q4), v = q4 - sd, a0 = rot + sd * TAU / 4, a1 = a0 + TAU / 4, s4 = 0.82;
      O[0] = (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * v) * s4; O[1] = (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * v) * s4; }
    else if (u < 0.8) { const a = b * TAU - t * 0.8, r = 0.55; O[0] = Math.cos(a) * r; O[1] = Math.sin(a) * r; }
    else { const k = Math.floor(b * 12), v = b * 12 - k, a = k * TAU / 12 + t * 0.2, r = 0.2 + 0.33 * v; O[0] = Math.cos(a) * r; O[1] = Math.sin(a) * r; }
    O[2] = (PC[i] - 0.5) * 0.03; return -1; } }
];
if (!(S.shape >= 0 && S.shape < SHAPES.length)) S.shape = 0;
// shape mixing: several shapes at once, each with its own share of particles, or an automatic cycle
function fixShapes() {
  const r = Array.isArray(S.shapes) ? [...new Set(S.shapes.map(x => x | 0).filter(x => x >= 0 && x < SHAPES.length))] : [];
  S.shapes = r.length ? r : [S.shape];
  if (!S.smix) S.shapes = S.shapes.slice(0, 1);
  S.shape = S.shapes[0]; S.smix = !!S.smix; S.morph = !!S.morph;
}
fixShapes();
const SH_H = new Float32Array(MAX); for (let i = 0; i < MAX; i++) SH_H[i] = (seed[i] * 53.91 + PA[i] * 17.3 + PB[i] * 3.7) % 1;
const SH_SC = [1, 0.62, 1.3, 0.45, 0.85, 1.15, 0.72, 1.4];
const shRot = new Float32Array(SHAPES.length), MS = new Float32Array(SHAPES.length * 10), actI = [];
const morph = { t: 0, cur: S.shape, k: 0 };
function activeShapes() {
  actI.length = 0;
  if (S.morph) actI.push(morph.cur);
  else for (const k of S.shapes) actI.push(k);
  return actI.length;
}
function morphTick(dt) {
  if (!S.morph) { morph.t = 0; return; }
  morph.t += dt;
  if (morph.t < 8) return;
  morph.t = 0;
  const list = S.shapes.length > 1 ? S.shapes : SHAPES.map((_, k) => k);
  morph.k = (list.indexOf(morph.cur) + 1) % list.length; morph.cur = list[morph.k];
  lastF.fill(-1); ctl.energy = Math.max(ctl.energy, 1.1);
  whoosh(0.3, 0.9, 400, 2200);
  if (window.__markShape) window.__markShape();
}

// ---------------------------------------------------------------- one-euro filter
class OneEuro {
  // tuned in world units (the view is about ±6 wide): steady at rest, near zero lag when the hand moves fast
  constructor(minCut = 1.0, beta = 0.5, dCut = 1.0) { this.mc = minCut; this.b = beta; this.dc = dCut; this.x = null; this.dx = 0; this.v = 0; }
  static a(cut, dt) { const r = TAU * cut * dt; return r / (r + 1); }
  reset() { this.x = null; this.dx = 0; this.v = 0; }
  // a short look ahead along the filtered velocity, only for things that point (never for reading the gesture)
  ahead(t) { return this.x === null ? 0 : this.x + Math.max(-3, Math.min(3, this.v * t)); }
  f(v, dt) {
    if (this.x === null || dt <= 0) { this.x = v; this.dx = 0; return v; }
    const d = (v - this.x) / dt;
    this.dx += OneEuro.a(this.dc, dt) * (d - this.dx);
    const cut = this.mc + this.b * Math.abs(this.dx);
    const x0 = this.x;
    this.x += OneEuro.a(cut, dt) * (v - this.x);
    this.v += ((this.x - x0) / dt - this.v) * 0.35;
    return this.x;
  }
}

// ---------------------------------------------------------------- world / view geometry
let W = innerWidth, H = innerHeight, halfW = 1, halfH = 1, R = 2, worldScale = 1;
const CAM_Z = 12, FOV = 50;
function computeView() {
  W = innerWidth; H = innerHeight;
  halfH = Math.tan(FOV / 2 * Math.PI / 180) * CAM_Z; halfW = halfH * W / H;
  R = Math.min(halfW, halfH) * 0.72; worldScale = Math.min(halfW, halfH) / 2.6;
}
computeView();

// ---------------------------------------------------------------- control state
const ctl = { mode: 'shape', cx: 0, cy: 0, cz: 0, scale: 1, fist: 0, rollV: 0, roll: 0, rotY: 0, energy: 0.6, charge: 0, ringR: 1, bx0: -1, by0: 0, bx1: 1, by1: 0, shAng: 0 };
let tau = 0, time = 0, count = Math.min(S.density, MAX);
let modeShown = '';
const HIST = 256, hT = new Float64Array(HIST), hX = new Float32Array(HIST), hY = new Float32Array(HIST), hZ = new Float32Array(HIST);
let hHead = 0, hLen = 0;
const G = 56, gX = new Float32Array(G), gY = new Float32Array(G), gZ = new Float32Array(G), STREAM_SPAN = 1.45;

// ---------------------------------------------------------------- UI helpers
let chipT = 0;
function chip(text) { const c = $('#chip'); c.textContent = text; c.classList.add('show'); clearTimeout(chipT); chipT = setTimeout(() => c.classList.remove('show'), 1800); }
let msgT = 0;
function msg(text, err = false, ms = 3800) { const m = $('#msg'); m.textContent = text; m.classList.toggle('err', err); m.classList.add('show'); clearTimeout(msgT); if (ms) msgT = setTimeout(() => m.classList.remove('show'), ms); }
function hideMsg() { $('#msg').classList.remove('show'); }


// ---------------------------------------------------------------- simulation step
let modeKey = 'none';
function setModeKey(k) {
  if (k === modeKey) return;
  const prevMode = ctl.mode, prevKey = modeKey;
  modeKey = k;
  const m = MODE_OF[k] || 'shape';
  ctl.mode = m;
  if (m !== prevMode) { lastF.fill(-1); ctl.energy = Math.max(ctl.energy, m === 'rain' || m === 'throw' ? 1.5 : 0.7); }
  if (prevKey === 'fist' && /^(shield|palm|sigil|rain|two|wings)$/.test(k)) {
    const ch = ctl.charge, hv = handVel(performance.now());
    if (camOn && hv[2] > 3.2 * worldScale) throwLaunch(ctl.cx, ctl.cy, hv[0], hv[1], 0.2 + (hv[2] / worldScale - 3.2) / 9 + 0.4 * ch, false); // swung and opened: a throw
    else { nova(0.7 + 1.1 * ch); fxBurst(ctl.cx, ctl.cy, 0.35 + 0.6 * ch); releaseSound(ch); }
    ctl.charge = 0;
  }
  soundForMode(k, prevKey);
  if (k === 'sigil' && performance.now() - (FX.sigT || 0) > 6000) { FX.sigT = performance.now(); signature(ctl.cx, ctl.cy, magicCol[0]); }
  if (k !== prevKey) gstat(k);
}
// gesture key -> motion mode
const MODE_OF = { shield: 'shield', sigil: 'sigil', beam: 'beam', point: 'stream', sword: 'ring', rain: 'rain', throw: 'throw', wall: 'wall', wings: 'wings', storm: 'storm' };
function nova(pw = 1) {
  tutHit('burst');
  // swords burst outward from the hand
  const N = count, cx = ctl.cx, cy = ctl.cy, cz = ctl.cz;
  for (let i = 0; i < N; i++) {
    const j = i * 3; let dx = pos[j] - cx, dy = pos[j + 1] - cy, dz = pos[j + 2] - cz;
    const d = Math.hypot(dx, dy, dz) || 1, q = (14 + PA[i] * 22) * worldScale * pw / d;
    vel[j] += dx * q; vel[j + 1] += dy * q; vel[j + 2] += dz * q;
  }
  ctl.energy = Math.max(ctl.energy, 1.3);
  gameNova(cx, cy, pw);
}

function pushHist(now, x, y, z) {
  hHead = (hHead + 1) % HIST; hT[hHead] = now; hX[hHead] = x; hY[hHead] = y; hZ[hHead] = z; if (hLen < HIST) hLen++;
}
function resampleHist(now) {
  // gX/gY/gZ[k] = anchor position at time now - k*span/(G-1)
  let idx = hHead, n = 0;
  for (let k = 0; k < G; k++) {
    const tt = now - k * STREAM_SPAN / (G - 1) * 1000;
    while (n < hLen - 1) { const p = (idx - 1 + HIST) % HIST; if (hT[p] > tt) { idx = p; n++; } else break; }
    const p = (idx - 1 + HIST) % HIST;
    if (n < hLen - 1 && hT[idx] >= tt) {
      const u = Math.max(0, Math.min(1, (tt - hT[p]) / Math.max(1e-3, hT[idx] - hT[p])));
      gX[k] = hX[p] + (hX[idx] - hX[p]) * u; gY[k] = hY[p] + (hY[idx] - hY[p]) * u; gZ[k] = hZ[p] + (hZ[idx] - hZ[p]) * u;
    } else { gX[k] = hX[idx]; gY[k] = hY[idx]; gZ[k] = hZ[idx]; }
  }
}

// honeycomb cells for the barrier (two rings around a centre cell)
const HEXQ = [], HEXR = [];
for (let q = -2; q <= 2; q++) for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) { HEXQ.push(q); HEXR.push(r); }
function step(dt, now) {
  time += dt;
  const e = ctl.energy;
  const flowMul = S.speed * (1 + 1.4 * e) * (1 + 1.8 * ctl.fist);
  tau += dt * flowMul;
  ctl.roll += ctl.rollV * dt; ctl.rollV *= Math.exp(-dt * 1.2);
  morphTick(dt);
  const rad = R * ctl.scale, nAct = activeShapes();
  // one rotation matrix Rz(roll) * Ry(rotY) * Rx(tilt) per active shape, and a size so mixed shapes nest inside each other
  const cz = Math.cos(ctl.roll), sz = Math.sin(ctl.roll);
  for (let k = 0; k < nAct; k++) {
    const sh = SHAPES[actI[k]], o = k * 10;
    shRot[actI[k]] += dt * sh.spin * (1 + e) * S.speed * (k % 2 ? -1 : 1);
    const ry = shRot[actI[k]] + (k ? k * 0.9 : 0), cx = Math.cos(sh.tilt), sx = Math.sin(sh.tilt), cy = Math.cos(ry), sy = Math.sin(ry);
    MS[o] = cz * cy; MS[o + 1] = cz * sy * sx - sz * cx; MS[o + 2] = cz * sy * cx + sz * sx;
    MS[o + 3] = sz * cy; MS[o + 4] = sz * sy * sx + cz * cx; MS[o + 5] = sz * sy * cx - cz * sx;
    MS[o + 6] = -sy; MS[o + 7] = cy * sx; MS[o + 8] = cy * cx;
    MS[o + 9] = rad * (nAct > 1 ? SH_SC[k % SH_SC.length] : 1);
  }
  const mode = ctl.mode, N = count;
  const ax0 = ctl.cx, ay0 = ctl.cy, az0 = ctl.cz;
  const noiseAmp = (0.25 + 3.2 * e) * worldScale;
  const dirA = 1 - Math.exp(-dt * 13);
  const kMul = (mode === 'throw' ? 4 : mode === 'rain' || mode === 'beam' ? 1.6 : mode === 'shield' ? 1.7 : mode === 'storm' ? 1.25 : mode === 'sigil' || mode === 'wall' ? 1.3 : 1) * (0.6 + 0.4 * S.speed);
  const sca = Math.cos(ctl.shAng), ssa = Math.sin(ctl.shAng), rsh = SH_R * rad;
  let wdx = 1, wdy = 0;
  if (mode === 'stream') resampleHist(now);
  const ringR = ctl.ringR * worldScale;
  const tN = time, vMax = mode === 'throw' ? 150 : 50;
  // flow: 0 keeps the old stiff spring, 1 is a loose swarm; the burst and the throw stay fast
  const fl = Math.max(0, Math.min(1, S.flow)), spdM = (mode === 'throw' ? 3.2 : mode === 'rain' || mode === 'beam' || mode === 'storm' ? 1.5 : 1) * (0.55 + 0.45 * S.speed) * (1 + 0.6 * e);
  const flowSp = (1 - fl) * 400 + fl * 30 * worldScale * spdM, flowAcc = (1 - fl) * 9000 + fl * 150 * worldScale * spdM * (1 + ctl.fist);
  for (let i = 0; i < N; i++) {
    const j = i * 3;
    let tx, ty, tz, f = -1;
    if (mode === 'shape') {
      const k = nAct > 1 ? Math.min(nAct - 1, (SH_H[i] * nAct) | 0) : 0, o = k * 10;
      f = SHAPES[actI[k]].f(i, tau);
      const sc = MS[o + 9], lx = O[0] * sc, ly = O[1] * sc, lz = O[2] * sc;
      tx = ax0 + MS[o] * lx + MS[o + 1] * ly + MS[o + 2] * lz;
      ty = ay0 + MS[o + 3] * lx + MS[o + 4] * ly + MS[o + 5] * lz;
      tz = az0 + MS[o + 6] * lx + MS[o + 7] * ly + MS[o + 8] * lz;
    } else if (mode === 'stream') {
      // a long loose ribbon of single swords along the finger's path, thin at the fingertip and wider behind it like a flock
      const d = Math.pow(PC[i], 1.1) * (G - 1), k0 = d | 0, k1 = k0 < G - 1 ? k0 + 1 : k0, u = d - k0;
      const r = (0.05 + 0.75 * PA[i] * (0.2 + 0.8 * PC[i])) * worldScale * ctl.scale;
      const ph = PB[i] * TAU + tN * (2.2 + 3 * PA[i]);
      tx = gX[k0] + (gX[k1] - gX[k0]) * u + Math.cos(ph) * r;
      ty = gY[k0] + (gY[k1] - gY[k0]) * u + Math.sin(ph) * r;
      tz = gZ[k0] + (gZ[k1] - gZ[k0]) * u + Math.sin(ph * 0.7 + PA[i] * 5) * r;
    } else if (mode === 'ring') {
      const rr = (0.18 + 0.85 * Math.sqrt(PA[i])) * ringR;
      const a = PB[i] * TAU + tau * 1.9 / (0.3 + rr / ringR);
      tx = ax0 + Math.cos(a) * rr; ty = ay0 + Math.sin(a) * rr * 0.92; tz = az0 + (PC[i] - 0.5) * 0.35 * ringR + Math.sin(a * 2) * 0.1 * rr;
    } else if (mode === 'rain') { // rain: swords fly from far behind the hand toward the viewer
      f = (PC[i] + tau * 0.42 * (0.75 + 0.5 * PA[i])) % 1;
      const spread = (0.25 + f * f * 7.5) * worldScale;
      tx = ax0 * (1 - f * 0.6) + (PA[i] - 0.5) * spread;
      ty = ay0 * (1 - f * 0.6) + (PB[i] - 0.5) * spread * 1.3;
      tz = -18 + f * 30.5;
    } else if (mode === 'beam') { // beam: swords race between the two fingertips
      f = (PC[i] + tau * 0.55 * (0.7 + 0.6 * PA[i])) % 1;
      const bx = ctl.bx1 - ctl.bx0, by = ctl.by1 - ctl.by0, bl = Math.hypot(bx, by) || 1;
      const nxp = -by / bl, nyp = bx / bl, bulge = Math.sin(f * Math.PI);
      const r = (0.04 + 0.3 * PA[i]) * worldScale * (0.35 + bulge), ph = PB[i] * TAU + tN * (3 + 3 * PA[i]) + f * 9;
      tx = ctl.bx0 + bx * f + nxp * Math.cos(ph) * r; ty = ctl.by0 + by * f + nyp * Math.cos(ph) * r;
      tz = az0 + Math.sin(ph) * r + bulge * 0.4 * worldScale;
    } else if (mode === 'throw') { // throw: the particles pack into a comet head and stream behind it as its tail
      const tr = TH.tr, nt = tr.length >> 1, u = Math.pow(PA[i], 1.7), a = PB[i] * TAU + tN * (6 + 4 * PA[i]);
      if (!TH.fired || nt < 2) { const r = (0.08 + 0.35 * u) * worldScale; tx = TH.x + Math.cos(a) * r; ty = TH.y + Math.sin(a) * r; tz = (PC[i] - 0.5) * 0.3 * worldScale; }
      else {
        const fi = (nt - 1) * (1 - u), k0 = Math.floor(fi), k1 = Math.min(nt - 1, k0 + 1), w = fi - k0, r = (0.05 + 0.5 * u) * worldScale * (0.6 + 0.6 * TH.pw);
        tx = tr[k0 * 2] + (tr[k1 * 2] - tr[k0 * 2]) * w + Math.cos(a) * r; ty = tr[k0 * 2 + 1] + (tr[k1 * 2 + 1] - tr[k0 * 2 + 1]) * w + Math.sin(a) * r; tz = Math.sin(a * 1.3) * r;
      }
    } else if (mode === 'wall') { // barrier: a honeycomb wall of light in front of the hand
      const hsz = 0.25 * rad, cell = Math.min(HEXQ.length - 1, Math.floor(PA[i] * HEXQ.length)), e6 = PB[i] * 6, ed = Math.floor(e6), v = e6 - ed;
      const hx = hsz * 1.732 * (HEXQ[cell] + HEXR[cell] / 2), hy = hsz * 1.5 * HEXR[cell];
      const a0 = ed * Math.PI / 3 + Math.PI / 6, a1 = a0 + Math.PI / 3;
      wdx = Math.cos(a1) - Math.cos(a0); wdy = Math.sin(a1) - Math.sin(a0);
      const lx = hx + hsz * (Math.cos(a0) + wdx * v), ly = hy + hsz * (Math.sin(a0) + wdy * v), d = Math.hypot(hx, hy) / (hsz * 4);
      tx = ax0 + lx; ty = ay0 + ly; tz = az0 + 0.5 + Math.sin(d * 7 - tN * 4) * 0.06 * rad;
    } else if (mode === 'shield') { // open hand: a spell shield of rings, squares and spokes in front of the palm
      const u = PA[i], b = PB[i]; let lx, ly;
      if (u < 0.3) { const a = b * TAU + tau * 1.6, rr = rsh * (1 + (PC[i] - 0.5) * 0.05); lx = Math.cos(a) * rr; ly = Math.sin(a) * rr; }
      else if (u < 0.46) { const a = b * TAU - tau * 0.9, rr = rsh * (0.82 + (Math.sin(b * TAU * 18) > 0 ? 0.03 : -0.03)); lx = Math.cos(a) * rr; ly = Math.sin(a) * rr; }
      else if (u < 0.72) {
        const sq = u < 0.59 ? 0 : 1, rot = -tau * 0.45 + sq * Math.PI / 4, q4 = b * 4, sd = Math.floor(q4), v = q4 - sd, a0 = rot + sd * TAU / 4, a1 = a0 + TAU / 4, s4 = 0.79 * rsh;
        lx = (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * v) * s4; ly = (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * v) * s4;
      } else if (u < 0.83) { const a = b * TAU + tau * 1.2, rr = 0.5 * rsh; lx = Math.cos(a) * rr; ly = Math.sin(a) * rr; }
      else if (u < 0.93) { const q8 = b * 8, sp = Math.floor(q8), v = q8 - sp, a = sp * TAU / 8 + tau * 0.3, rr = rsh * (0.16 + 0.34 * v); lx = Math.cos(a) * rr; ly = Math.sin(a) * rr; }
      else { const a = b * TAU - tau * 2, rr = 0.13 * rsh; lx = Math.cos(a) * rr; ly = Math.sin(a) * rr; }
      const rx = lx * sca - ly * ssa, ry = lx * ssa + ly * sca;
      tx = ax0 + rx; ty = ay0 + ry; tz = az0 + 0.8 + ry * 0.15 + Math.sin(tN * 3 + b * 20) * 0.02 * rsh;
    } else if (mode === 'wings') { // wings: two flapping wings spread from the hand
      const side = PA[i] < 0.5 ? -1 : 1, u = PB[i], v = PC[i];
      const span = 1.3 * rad, bx = (0.12 + u) * span;
      const chord = rad * 0.6 * (1 - 0.65 * u);
      const by = 0.15 * rad - v * chord - u * u * 0.18 * rad;
      const phi = (0.18 + 0.55 * Math.sin(tau * 3.2)) * (0.55 + 0.45 * u);
      tx = ax0 + side * bx * Math.cos(phi); ty = ay0 + by + bx * Math.sin(phi);
      tz = az0 - u * 0.5 * rad - v * 0.15 * rad;
    } else if (mode === 'sigil') { // mandala: counter-rotating rings and two interlaced squares
      const ring = Math.floor(PA[i] * 7);
      if (ring < 5) {
        const rr = (0.34 + ring * 0.19) * rad, a = PB[i] * TAU + tau * (ring % 2 ? -0.5 : 0.42) / (0.6 + ring * 0.2);
        tx = ax0 + Math.cos(a) * rr; ty = ay0 + Math.sin(a) * rr; tz = az0 + (PC[i] - 0.5) * 0.06 * rad + Math.sin(a * 3 + tN) * 0.03 * rad;
      } else {
        const s = 0.78 * rad, rot = ring === 5 ? tau * 0.22 : -tau * 0.22 + Math.PI / 4, u = PB[i] * 4, sd = Math.floor(u), v = u - sd;
        const a0 = rot + sd * TAU / 4, a1 = a0 + TAU / 4;
        tx = ax0 + (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * v) * s; ty = ay0 + (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * v) * s; tz = az0 + (PC[i] - 0.5) * 0.05 * rad;
      }
    } else { // storm: a huge whirl around the viewer that fills the screen
      const zz = -16 + PC[i] * 22 + Math.sin(tN * 0.7 + PA[i] * 6) * 1.2;
      const vis = 0.466 * (CAM_Z - zz), rr = vis * (0.45 + 0.75 * PA[i]);
      const a = PB[i] * TAU + tau * 1.5 / (0.45 + PA[i]);
      tx = ax0 * 0.3 + Math.cos(a) * rr * (halfW / halfH); ty = ay0 * 0.3 + Math.sin(a) * rr; tz = zz;
    }
    let px = pos[j], py = pos[j + 1], pz = pos[j + 2], vx = vel[j], vy = vel[j + 1], vz = vel[j + 2];
    if (f >= 0) {
      const lf = lastF[i];
      lastF[i] = f;
      if (lf >= 0 && f < lf - 0.5) { px = tx; py = ty; pz = tz; pos[j] = px; pos[j + 1] = py; pos[j + 2] = pz; continue; }
    }
    const k = KK[i] * kMul, c = 1.45 * Math.sqrt(k);
    const s = seed[i] * 9;
    const nx = Math.sin(py * 1.7 + tN * 1.3 + s) * noiseAmp, ny = Math.sin(pz * 1.9 + tN * 1.1 + s * 1.3) * noiseAmp, nz = Math.sin(px * 1.5 + tN * 1.7 + s * 0.7) * noiseAmp;
    // swarm steering: each sword wants to fly toward its spot (the spring), but its cruise speed and its turn are capped,
    // so far away it sweeps there on a smooth curve like a flock, and close by it settles exactly like the spring
    let dvx = (tx - px) * k / c, dvy = (ty - py) * k / c, dvz = (tz - pz) * k / c;
    const cs = flowSp * (0.55 + 0.9 * PA[i]) * (0.8 + 0.4 * seed[i]), d2 = dvx * dvx + dvy * dvy + dvz * dvz;
    if (d2 > cs * cs) { const q = cs / Math.sqrt(d2); dvx *= q; dvy *= q; dvz *= q; }
    let ax = (dvx - vx) * c, ay = (dvy - vy) * c, az = (dvz - vz) * c;
    const a2 = ax * ax + ay * ay + az * az, am = flowAcc * (0.7 + 0.6 * PB[i]);
    if (a2 > am * am) { const q = am / Math.sqrt(a2); ax *= q; ay *= q; az *= q; }
    vx += (ax + nx) * dt;
    vy += (ay + ny) * dt;
    vz += (az + nz) * dt;
    const sp2 = vx * vx + vy * vy + vz * vz;
    if (sp2 > vMax * vMax) { const q = vMax / Math.sqrt(sp2); vx *= q; vy *= q; vz *= q; }
    px += vx * dt; py += vy * dt; pz += vz * dt;
    pos[j] = px; pos[j + 1] = py; pos[j + 2] = pz; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
    if (mode === 'wall') { const q = 3 / (Math.hypot(wdx, wdy) || 1); vx = wdx * q; vy = wdy * q; vz = 0; }
    dirv[j] += (vx - dirv[j]) * dirA; dirv[j + 1] += (vy - dirv[j + 1]) * dirA; dirv[j + 2] += (vz - dirv[j + 2]) * dirA;
  }
}

// ---------------------------------------------------------------- hand tracking
let landmarker = null, camOn = false, stream = null, lastVideoTime = -1, lastDetect = 0, detecting = false;
const video = $('#cam');
let vidScaleX = 1, vidScaleY = 1;
function updateVideoScale() {
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480, A = W / H, B = vw / vh;
  if (B > A) { vidScaleX = A / B; vidScaleY = 1; } else { vidScaleX = 1; vidScaleY = B / A; }
}
function mkHand() {
  return { fx: new OneEuro(), fy: new OneEuro(), fs: new OneEuro(0.8, 0.5), ftx: new OneEuro(1.2, 0.6), fty: new OneEuro(1.2, 0.6), fo: new OneEuro(1.2, 0.3), lmW: new Float32Array(42), conf: 0,
    x: 0, y: 0, size: 0.2, tipX: 0, tipY: 0, midX: 0, midY: 0, open: 1, g: 'palm', cand: '', candN: 0, seen: 0, present: false, ext: [1, 1, 1, 1], thumb: 1, pinch: 0, since: 0, prevSize: 0, grow: 0, pushUntil: 0, roll: 0, tips: new Float32Array(10), tipEm: 0 };
}
const hands = [mkHand(), mkHand()];
let nHands = 0, size0 = 0, lastHandT = 0;
let twoAng = null;

function lmToWorld(lm, out) {
  const mirror = S.facing === 'user';
  let x = mirror ? 1 - lm.x : lm.x;
  const sx = (x - 0.5) / vidScaleX + 0.5, sy = (lm.y - 0.5) / vidScaleY + 0.5;
  rawS[0] = sx; rawS[1] = sy;
  const k = S.sens;
  out[0] = Math.max(-halfW * 1.15, Math.min(halfW * 1.15, (sx * 2 - 1) * halfW * k));
  out[1] = Math.max(-halfH * 1.15, Math.min(halfH * 1.15, (1 - sy * 2) * halfH * k));
}
const tmp = [0, 0], rawS = [0.5, 0.5];
// which hands to follow: both, only the biggest, or only the right or left one
function pickHands(res, L) {
  if (S.hand === 'one') { let bi = 0, bs = -1; L.forEach((lm, i) => { const s = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y); if (s > bs) { bs = s; bi = i; } }); return [L[bi]]; }
  // the hand model expects a mirrored picture; the front camera picture we give it is not mirrored, so its labels are swapped
  const want = S.hand === 'right' ? 'Left' : 'Right', HD = res.handednesses || res.handedness || [];
  return L.filter((lm, i) => { const c = HD[i] && HD[i][0]; return c && c.categoryName === want; }).slice(0, 1);
}
const PRED = 0.03; // seconds of look-ahead for the pointer, about one camera frame
function processLandmarks(res, now) {
  let L = res.landmarks || [];
  if (S.hand !== 'both' && L.length) L = pickHands(res, L);
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const dist = (a, b) => Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh);
  const list = L.slice(0, 2).map(lm => {
    const pc = { x: 0, y: 0 }; for (const id of [0, 5, 9, 13, 17]) { pc.x += lm[id].x / 5; pc.y += lm[id].y / 5; }
    return { lm, pc };
  });
  // keep slot assignment stable: sort by mirrored screen x when two hands
  if (list.length === 2) list.sort((a, b) => (S.facing === 'user' ? b.pc.x - a.pc.x : a.pc.x - b.pc.x));
  else if (list.length === 1 && nHands === 2) {
    lmToWorld(list[0].pc, tmp);
    const d0 = Math.hypot(tmp[0] - hands[0].x, tmp[1] - hands[0].y), d1 = Math.hypot(tmp[0] - hands[1].x, tmp[1] - hands[1].y);
    if (d1 < d0) { const h = hands[0]; hands[0] = hands[1]; hands[1] = h; }
  }
  for (let h = 0; h < 2; h++) {
    const hs = hands[h];
    if (h >= list.length) { if (hs.present && now - hs.seen > 350) { hs.present = false; } continue; }
    const { lm, pc } = list[h];
    const dts = hs.present ? (now - hs.seen) / 1000 : 0;
    if (!hs.present) { hs.fx.reset(); hs.fy.reset(); hs.fs.reset(); hs.ftx.reset(); hs.fty.reset(); hs.fo.reset(); hs.since = now; hs.grow = 0; hs.prevSize = 0; }
    lmToWorld(pc, tmp); if (calib.on) calibSample(rawS[0], rawS[1]); hs.fx.f(tmp[0], dts); hs.fy.f(tmp[1], dts); hs.x = hs.fx.ahead(PRED); hs.y = hs.fy.ahead(PRED);
    lmToWorld(lm[8], tmp); hs.ftx.f(tmp[0], dts); hs.fty.f(tmp[1], dts); hs.tipX = hs.ftx.ahead(PRED); hs.tipY = hs.fty.ahead(PRED);
    for (let q = 0; q < 21; q++) { lmToWorld(lm[q], tmp); hs.lmW[q * 2] = tmp[0]; hs.lmW[q * 2 + 1] = tmp[1]; }
    { const hd = res.handedness && res.handedness[(res.landmarks || []).indexOf(lm)]; const sc = hd && hd[0] ? hd[0].score : 0.9; hs.conf += (sc - hs.conf) * 0.3; }
    const m = { x: (lm[8].x + lm[12].x) / 2, y: (lm[8].y + lm[12].y) / 2 }; lmToWorld(m, tmp); hs.midX = tmp[0]; hs.midY = tmp[1];
    for (let f = 0; f < 5; f++) { lmToWorld(lm[4 + f * 4], tmp); hs.tips[f * 2] = tmp[0]; hs.tips[f * 2 + 1] = tmp[1]; }
    // hand roll on screen: wrist to the middle knuckle, 0 when the fingers point up
    { const mir = S.facing === 'user' ? -1 : 1, ra = Math.atan2((lm[9].x - lm[0].x) * vw * mir, -(lm[9].y - lm[0].y) * vh); let dr = ra - hs.roll; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); hs.roll += dr * (hs.present ? 0.35 : 1); }
    const sz = dist(lm[0], lm[9]) / Math.min(vw, vh);
    hs.size = hs.fs.f(sz, dts);
    // push toward the screen: hand size grows fast
    if (hs.prevSize && dts > 0) { const rate = (hs.size - hs.prevSize) / hs.prevSize / dts; hs.grow += (rate - hs.grow) * Math.min(1, dts * 12); }
    hs.prevSize = hs.size;
    // finger extension
    const tips = [8, 12, 16, 20], pips = [6, 10, 14, 18], mcps = [5, 9, 13, 17];
    let open = 0;
    // 3D bend at the finger joints: a straight finger stays "out" even when it points at the camera
    const vec = (a, b) => [(lm[b].x - lm[a].x) * vw, (lm[b].y - lm[a].y) * vh, ((lm[b].z || 0) - (lm[a].z || 0)) * vw];
    const cosv = (u, v) => (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(u[0], u[1], u[2]) * Math.hypot(v[0], v[1], v[2]) + 1e-6);
    for (let f = 0; f < 4; f++) {
      const dT = dist(lm[0], lm[tips[f]]), dM = dist(lm[0], lm[mcps[f]]), dP = dist(lm[0], lm[pips[f]]);
      const r = dT / Math.max(1, dM);
      const a = vec(mcps[f], pips[f]), b = vec(pips[f], pips[f] + 1), c = vec(pips[f] + 1, tips[f]);
      const straight = Math.min(cosv(a, b), cosv(b, c));
      if (hs.ext[f]) hs.ext[f] = (straight > 0.3 || (r > 1.32 && dT > dP * 1.02)) && !(straight < 0.1 && r < 1.2) ? 1 : 0;
      else hs.ext[f] = (straight > 0.72 && r > 1.05) || (r > 1.5 && dT > dP * 1.02 && straight > 0.4) ? 1 : 0;
      open += Math.max(0, Math.min(1, (r - 1.05) / 0.75));
    }
    hs.open = hs.fo.f(open / 4, dts);
    const [ix, mi, ri, pi] = hs.ext, cnt = ix + mi + ri + pi;
    // thumb out (thumbs up / shaka) and thumb-index pinch (OK sign), with hysteresis
    const hsz = Math.max(1, dist(lm[0], lm[9]));
    const t9 = dist(lm[4], lm[9]) / hsz, t5 = dist(lm[4], lm[5]) / hsz;
    hs.thumb = hs.thumb ? (t9 > 0.55 && t5 > 0.42 ? 1 : 0) : (t9 > 0.68 && t5 > 0.5 ? 1 : 0);
    const pr48 = dist(lm[4], lm[8]) / hsz;
    hs.pinch = hs.pinch ? (pr48 < 0.42 ? 1 : 0) : (pr48 < 0.3 ? 1 : 0);
    let g;
    if (hs.pinch && mi && ri) g = 'ok';
    else if (cnt === 4) g = 'palm';
    else if (ix && mi && ri && !pi) g = hs.thumb ? 'palm' : 'three';
    else if (cnt === 0) g = hs.thumb ? 'thumb' : 'fist';
    else if (!ix && !mi && !ri && pi) g = hs.thumb ? 'shaka' : 'fist';
    else if (ix && !mi && !ri && !pi) g = 'point';
    else if (ix && mi && !ri && !pi) g = 'sword';
    else if (ix && pi && !mi && !ri) g = 'rock';
    else if (cnt >= 3) g = 'palm';
    else g = hs.g;
    hs.feat = handFeat(lm, vw, vh);
    if (TEACH.n) { const k = knnGesture(hs.feat); if (k) g = k; }
    if (TEACH.rec) teachSample(hs.feat);
    // a new gesture must hold steady for a moment before it takes over (longer between look-alike pairs)
    if (!hs.present) { hs.g = g; hs.cand = g; hs.candN = 0; hs.candT = now; }
    else if (g !== hs.g) {
      if (g !== hs.cand) { hs.cand = g; hs.candN = 0; hs.candT = now; }
      hs.candN++;
      const pair = hs.g + '>' + g, tricky = /^(point>fist|fist>point|point>thumb|thumb>point|fist>thumb|thumb>fist|sword>three|three>sword|three>palm|palm>three|ok>palm|palm>ok)$/.test(pair);
      if (hs.candN >= 3 && now - hs.candT >= (tricky ? 280 : 170)) hs.g = g;
    } else { hs.cand = g; hs.candN = 0; hs.candT = now; }
    if (hs.g === 'palm' && hs.grow > 1.3 && now - hs.since > 400 && now > hs.pushUntil) { hs.pushUntil = now + 900; hs.pushFire = true; hs.pushPw = hs.grow; }
    hs.present = true; hs.seen = now;
    if (h === 0) { if (!size0) size0 = sz; else size0 += (sz - size0) * Math.min(1, dts / 7); }
  }
  nHands = (hands[0].present ? 1 : 0) + (hands[1].present ? 1 : 0);
  if (nHands) lastHandT = now;
}

let touch = { active: false, x: 0, y: 0, hold: false, rainUntil: 0, throwUntil: 0, release: 0, pts: new Map(), pinch0: 0, ang0: 0, scale: 1, lastTap: 0, downT: 0, moved: false };

let prevAX = 0, prevAY = 0, prevOpen = 1, prevTwoD = 0, lastClap = 0;
const kb = { key: '', until: 0 };
function updateControl(dt, now) {
  let desired = null; // {key,x,y,z,scale,fist,ringR}
  const h0 = hands[0], h1 = hands[1];
  if (camOn && nHands >= 2 && h0.present && h1.present) {
    const dx = h1.x - h0.x, dy = h1.y - h0.y, d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (twoAng !== null) { let da = ang - twoAng; da = Math.atan2(Math.sin(da), Math.cos(da)); ctl.rollV += da / Math.max(dt, 1e-3) * 0.35; ctl.rollV = Math.max(-9, Math.min(9, ctl.rollV)); }
    twoAng = ang;
    const bothFist = h0.g === 'fist' && h1.g === 'fist';
    const open = (h0.open + h1.open) / 2;
    // clap: hands meet fast -> burst
    if (prevTwoD > 0 && dt > 0 && (prevTwoD - d) / dt > 7 * worldScale && d < 1.1 * worldScale && now - lastClap > 900) { lastClap = now; nova(1.2); fxBurst((h0.x + h1.x) / 2, (h0.y + h1.y) / 2, 0.8); releaseSound(0.6); }
    prevTwoD = d;
    if (h0.g === 'palm' && h1.g === 'palm') {
      desired = { key: 'sigil', x: (h0.x + h1.x) / 2, y: (h0.y + h1.y) / 2, z: 0, scale: Math.max(0.35, Math.min(2.6, d / (2 * R) * 1.25)), fist: 0 };
    } else if (h0.g === 'point' && h1.g === 'point') {
      const rp = 1 - Math.exp(-dt * 26);
      ctl.bx0 += (h0.tipX - ctl.bx0) * rp; ctl.by0 += (h0.tipY - ctl.by0) * rp; ctl.bx1 += (h1.tipX - ctl.bx1) * rp; ctl.by1 += (h1.tipY - ctl.by1) * rp;
      desired = { key: 'beam', x: (h0.tipX + h1.tipX) / 2, y: (h0.tipY + h1.tipY) / 2, z: 0, scale: 1, fist: 0 };
    } else desired = { key: 'two', x: (h0.x + h1.x) / 2, y: (h0.y + h1.y) / 2, z: 0, scale: Math.max(0.25, Math.min(3.2, d / (2 * R))) * (bothFist ? 0.45 : 0.75 + 0.35 * open), fist: bothFist ? 1 : 0 };
    const dOpen = Math.abs(open - prevOpen) / Math.max(dt, 1e-3); prevOpen = open;
    ctl.energy = Math.max(ctl.energy, Math.min(1.5, dOpen * 0.35));
  } else if (camOn && nHands >= 1) {
    twoAng = null; prevTwoD = 0;
    const h = h0.present ? h0 : h1;
    const sf = size0 ? Math.max(0.45, Math.min(2.3, Math.pow(h.size / size0, 1.4))) : 1;
    const dOpen = Math.abs(h.open - prevOpen) / Math.max(dt, 1e-3); prevOpen = h.open;
    ctl.energy = Math.max(ctl.energy, Math.min(1.2, dOpen * 0.3));
    if (h.pushFire) { h.pushFire = false; if (h.g === 'palm') throwLaunch(h.x, h.y, 0, 1, 0.5 + Math.min(0.5, (h.pushPw - 1.3) * 0.5), true); }
    if (h.g === 'point') desired = { key: 'point', x: h.tipX, y: h.tipY, z: 0, scale: sf, fist: 0 };
    else if (h.g === 'sword') desired = { key: 'sword', x: h.midX, y: h.midY, z: 0, scale: sf, fist: 0, ringR: 1.05 * sf };
    else if (h.g === 'palm') desired = { key: 'shield', x: h.x, y: h.y, z: 0, scale: sf, fist: 0, ang: -h.roll };
    else if (h.g === 'thumb') desired = { key: 'rain', x: h.x, y: h.y, z: 0, scale: 1, fist: 0 };
    else if (h.g === 'ok') desired = { key: 'wall', x: h.x, y: h.y, z: 0, scale: sf, fist: 0 };
    else if (h.g === 'three') desired = { key: 'wings', x: h.x, y: h.y, z: 0, scale: sf, fist: 0 };
    else if (h.g === 'shaka') desired = { key: 'storm', x: h.x, y: h.y, z: 0, scale: 1, fist: 0 };
    else if (h.g === 'fist') desired = { key: 'fist', x: h.x, y: h.y, z: 0, scale: 0.3 * sf, fist: 1 };
    else desired = { key: 'palm', x: h.x, y: h.y, z: 0, scale: sf * 0.95, fist: 0 }; // rock sign: the chosen shape
  } else if (now < kb.until && !touch.active) {
    twoAng = null;
    desired = { key: kb.key, x: ctl.cx * 0.9, y: ctl.cy * 0.9, z: 0, scale: kb.key === 'fist' ? 0.3 : 1, fist: kb.key === 'fist' ? 1 : 0, ringR: 1.05, ang: 0 };
  } else if (touch.active || now < touch.rainUntil) {
    twoAng = null;
    if (touch.pts.size >= 3) desired = { key: 'storm', x: touch.x, y: touch.y, z: 0, scale: 1, fist: 0 };
    else if (now < touch.rainUntil) desired = { key: 'rain', x: touch.x, y: touch.y, z: 0, scale: 1, fist: 0 };
    else if (touch.pts.size >= 2) desired = { key: game.on && game.phase === 'play' ? 'shield' : 'two', x: touch.x, y: touch.y, z: 0, scale: touch.scale, fist: 0 };
    else if (touch.hold) desired = { key: 'fist', x: touch.x, y: touch.y, z: 0, scale: 0.3, fist: 1 };
    else desired = { key: 'point', x: touch.x, y: touch.y, z: 0, scale: 1, fist: 0 };
  } else if (now - touch.release < 1600) {
    desired = { key: 'palm', x: touch.x, y: touch.y, z: 0, scale: touch.scale, fist: 0, slow: true };
  } else if (camOn && now - lastHandT < 900) {
    desired = null; // brief loss: hold the last pose
  } else {
    twoAng = null;
    const gk = game.on && game.phase === 'play'; desired = { key: 'none', x: gk ? ctl.cx : 0, y: gk ? ctl.cy : 0, z: 0, scale: touch.scale || 1, fist: 0, slow: true };
  }
  if (desired) {
    setModeKey(TH.on ? 'throw' : desired.key);
    const tracked = desired.key !== 'none' && !desired.slow;
    const rp = 1 - Math.exp(-dt * (tracked ? 26 : 2.2));
    ctl.cx += (desired.x - ctl.cx) * rp; ctl.cy += (desired.y - ctl.cy) * rp; ctl.cz += (desired.z - ctl.cz) * rp;
    ctl.scale += (desired.scale - ctl.scale) * (1 - Math.exp(-dt * 9));
    ctl.fist += (desired.fist - ctl.fist) * (1 - Math.exp(-dt * 6));
    if (desired.ringR) ctl.ringR += (desired.ringR - ctl.ringR) * (1 - Math.exp(-dt * 8));
    if (desired.ang !== undefined) { let d = desired.ang - ctl.shAng; d = Math.atan2(Math.sin(d), Math.cos(d)); ctl.shAng += d * (1 - Math.exp(-dt * 10)); }
  }
  // energy from anchor speed
  const vx = (ctl.cx - prevAX) / Math.max(dt, 1e-3), vy = (ctl.cy - prevAY) / Math.max(dt, 1e-3);
  prevAX = ctl.cx; prevAY = ctl.cy;
  const sp = Math.hypot(vx, vy) / worldScale;
  ctl.energy = Math.max(ctl.energy * Math.exp(-dt * 1.4), Math.min(1.5, sp / 9));
  pushHist(now, ctl.cx, ctl.cy, ctl.cz);
  ctl.charge = modeKey === 'fist' ? Math.min(1, ctl.charge + dt / 1.5) : ctl.charge * Math.exp(-dt * 3);
  if (modeKey === 'point') detectCircle(now);
  runeTrack(dt, now);
}

async function loadVision() {
  let lastErr;
  for (const base of MP_URLS) {
    try {
      const mod = await import(`${base}/vision_bundle.mjs`);
      return { mod, wasm: `${base}/wasm` };
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
// GPU is tried first unless it was slow to start last time on this device or the address says ?delegate=cpu;
// the landmarker gets its own canvas (needed on some iPhones) and is rebuilt if that canvas loses its GPU context
const HT = { del: '', initMs: 0, ms: 0, errs: 0, lost: false, slowN: 0, rebuilding: false };
async function initHands(force) {
  const { mod, wasm } = await loadVision();
  const fileset = await mod.FilesetResolver.forVisionTasks(wasm);
  let want = force || (new URLSearchParams(location.search).get('delegate') || '').toUpperCase();
  if (want !== 'CPU' && want !== 'GPU') { let m = ''; try { m = localStorage.getItem('kf-del') || ''; } catch (e) {} want = m === 'CPU' ? 'CPU' : 'GPU'; }
  const mk = async d => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    cv.addEventListener('webglcontextlost', ev => { ev.preventDefault(); HT.lost = true; });
    const t0 = performance.now();
    const lm = await mod.HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: MODEL_URL, delegate: d }, canvas: cv, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    HT.del = d; HT.initMs = performance.now() - t0; return lm;
  };
  try { landmarker = await mk(want); }
  catch (e) { console.warn(want + ' delegate failed', e); landmarker = await mk(want === 'GPU' ? 'CPU' : 'GPU'); }
  // a GPU start that kept the screen waiting for long is remembered, the next launch starts on the CPU
  try { if (HT.del === 'GPU' && HT.initMs > 6000) localStorage.setItem('kf-del', 'CPU'); } catch (e) {}
  HT.errs = 0; HT.lost = false; HT.slowN = 0;
}
async function rebuildHands(d, why) {
  if (HT.rebuilding) return; HT.rebuilding = true;
  try { if (landmarker) landmarker.close(); } catch (e) {}
  landmarker = null;
  try { await initHands(d); if (why) msg(why, false, 2400); } catch (e) { console.error(e); msg('El algılama yeniden başlatılamadı. Sayfayı yenile.', true, 6000); }
  HT.rebuilding = false;
}

function detect(now) {
  if (!camOn || !landmarker || video.readyState < 2) return;
  if (video.currentTime === lastVideoTime) return;
  if (now - lastDetect < (isMobile ? 30 : 16)) return;
  lastVideoTime = video.currentTime; lastDetect = now;
  if (HT.lost) { HT.lost = false; rebuildHands('', 'El algılama yeniden başlatıldı.'); return; }
  try {
    const t0 = performance.now();
    const res = landmarker.detectForVideo(video, now);
    const ms = performance.now() - t0; HT.ms += (ms - HT.ms) * 0.1; HT.errs = 0;
    // a GPU that keeps taking long per frame (heat) hands over to the CPU for the rest of this launch
    if (HT.del === 'GPU' && HT.ms > 55) { if (++HT.slowN > 150) { HT.slowN = 0; rebuildHands('CPU', 'El takibi daha serin çalışan moda geçti.'); return; } } else HT.slowN = 0;
    processLandmarks(res, now);
  } catch (e) { console.warn(e); if (++HT.errs >= 3) { HT.errs = 0; rebuildHands('', 'El algılama yeniden başlatıldı.'); } }
}
function prepShow(on) {
  let el = $('#prep');
  if (!el) { el = document.createElement('div'); el.id = 'prep'; el.className = 'prep'; el.innerHTML = '<div class="prepRing"><i></i><i></i><i></i></div><p>Büyü çemberi hazırlanıyor…</p><small>İlk açılışta birkaç saniye sürebilir. Bu arada dokunarak oynayabilirsin.</small>'; document.body.appendChild(el); }
  el.classList.toggle('show', !!on);
  if (on) hideMsg();
}

async function startCamera() {
  // iPhone home screen apps ask for the camera again on every new stream, so one stream is kept for the whole launch and only paused
  if (stream && stream.getVideoTracks().some(t => t.readyState === 'live')) {
    stream.getVideoTracks().forEach(t => { t.enabled = true; });
    try { await video.play(); } catch (e) {}
    camOn = true; $('#bCam').classList.add('on'); document.body.classList.add('cam'); if (bg) bg.setVideo(video);
    if (!landmarker) { try { await initHands(); } catch (e) { console.error(e); camPause(); msg('El algılama yüklenemedi. İnternet bağlantını kontrol et. Dokunarak oynayabilirsin.', true, 7000); return false; } }
    msg('El takibi yeniden açık ✋', false, 1800); return true;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg('Bu tarayıcı kameraya erişemiyor. Safari veya Chrome ile, https bağlantısından aç.', true, 6000); return false;
  }
  msg('Kamera açılıyor…', false, 0);
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: S.facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 60 } } });
  } catch (e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') msg('Kamera izni verilmedi. Ayarlar > Safari > Kamera bölümünden izin verip tekrar dene. Bu arada dokunarak oynayabilirsin.', true, 8000);
    else if (n === 'NotFoundError' || n === 'OverconstrainedError') msg('Kamera bulunamadı. Dokunarak oynayabilirsin.', true, 6000);
    else if (n === 'NotReadableError') msg('Kamera başka bir uygulama tarafından kullanılıyor.', true, 6000);
    else msg('Kamera açılamadı: ' + (e && e.message || n), true, 6000);
    return false;
  }
  video.srcObject = stream;
  stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { if (camOn) { stopCamera(); msg('Kamera kapandı. Menüdeki El takibi düğmesiyle yeniden açabilirsin, bu arada dokunarak oynayabilirsin.', true, 7000); } }));
  try { await video.play(); } catch (e) {}
  await new Promise(r => video.readyState >= 2 ? r() : video.addEventListener('loadeddata', r, { once: true }));
  updateVideoScale();
  camOn = true; $('#bCam').classList.add('on'); document.body.classList.add('cam'); if (bg) bg.setVideo(video);
  if (!landmarker) {
    prepShow(true);
    try { await initHands(); }
    catch (e) { console.error(e); prepShow(false); stopCamera(); msg('El algılama yüklenemedi. İnternet bağlantını kontrol et. Dokunarak oynayabilirsin.', true, 7000); return false; }
    prepShow(false);
  }
  if (!tutMaybe()) msg('Elini kameraya göster ✋', false, 2600);
  return true;
}
// pause hand tracking but keep the stream, so turning it back on never asks for the camera again
function camPause() {
  camOn = false; $('#bCam').classList.remove('on'); document.body.classList.remove('cam');
  if (stream) stream.getVideoTracks().forEach(t => { t.enabled = false; });
  hands.forEach(h => { h.present = false; }); nHands = 0;
}
function stopCamera() {
  if (bg) bg.setVideo(null);
  camOn = false; $('#bCam').classList.remove('on'); document.body.classList.remove('cam');
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  video.pause(); video.srcObject = null;
  hands.forEach(h => { h.present = false; }); nHands = 0;
}

// ---------------------------------------------------------------- particle looks: a type and a colour for every particle, mixable
const ptype = new Float32Array(MAX), pcol = new Float32Array(MAX * 3);
let colTable = ['#ffffff'], byCol = [[]], magicCol = ['#ffb347', '#ffe3a3'], space2D = null;
const par = { x: 0, y: 0 };
function assignLooks() {
  const types = S.types, pals = S.pals.map(p => PALETTES[p]).filter(Boolean), table = [], at = new Map(), lists = [];
  if (!pals.length) pals.push(PALETTES[0]);
  for (let i = 0; i < MAX; i++) {
    ptype[i] = types[Math.floor(((PB[i] * 97.31) % 1) * types.length)] || 0;
    const p = pals[Math.floor(((PC[i] * 61.7) % 1) * pals.length)] || pals[0], h = (seed[i] * 7.31) % 1, c = p.c;
    const hex = c[c.length === 3 ? (h < 0.62 ? 0 : h < 0.9 ? 1 : 2) : Math.floor(h * c.length) % c.length];
    let k = at.get(hex); if (k === undefined) { k = table.length; at.set(hex, k); table.push(hex); lists.push([]); }
    lists[k].push(i);
    const v = hexToVec(hex); pcol[i * 3] = v[0]; pcol[i * 3 + 1] = v[1]; pcol[i * 3 + 2] = v[2];
  }
  colTable = table; byCol = lists;
  magicCol = [pals[0].c[0], pals[0].c[1]];
  if (geo && geo.attributes.iType) { geo.attributes.iType.needsUpdate = true; geo.attributes.iCol.needsUpdate = true; }
  if (bg && bg.mat.uniforms.uNeb1) { const [a, b] = nebCols(); bg.mat.uniforms.uNeb1.value.set(a[0], a[1], a[2]); bg.mat.uniforms.uNeb2.value.set(b[0], b[1], b[2]); }
  if (ctx2d) buildSpace2D();
}
function nebCols() {
  const p = PALETTES[S.pals[0]] || PALETTES[0], a = hexToVec(p.c[0]), b = hexToVec(p.c[p.c.length > 3 ? 4 : 2]);
  return [a.map((v, i) => (v * 0.45 + [0.34, 0.12, 0.56][i] * 0.55) * 0.9), b.map((v, i) => (v * 0.45 + [0.06, 0.26, 0.62][i] * 0.55) * 0.9)];
}
function buildSpace2D() {
  if (!ctx2d) return;
  const w = Math.ceil(W * pr * 1.06), h = Math.ceil(H * pr * 1.06), cv = space2D || document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), [a, b] = nebCols(), rgb = (v, al) => `rgba(${v.map(x => Math.round(Math.min(1, x * 1.6) * 255)).join(',')},${al})`, r = rng(5);
  c.fillStyle = '#04050e'; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 9; k++) {
    const x = r() * w, y = r() * h, rr = (0.15 + r() * 0.35) * Math.max(w, h), g = c.createRadialGradient(x, y, 0, x, y, rr), v = k % 2 ? a : b;
    g.addColorStop(0, rgb(v, 0.22)); g.addColorStop(1, rgb(v, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  for (let k = 0; k < 520; k++) { const s = (r() < 0.92 ? 1 : 2) * pr; c.fillStyle = `rgba(230,235,255,${(0.25 + r() * 0.6).toFixed(2)})`; c.fillRect(r() * w, r() * h, s, s); }
  space2D = cv;
}
function render2D() {
  const c = ctx2d, w = c.canvas.width, h = c.canvas.height, gl = S.glow, fa = 0.72 - 0.2 * Math.min(1, (gl - 0.4) / 1.6);
  par.x += (ctl.cx / halfW - par.x) * 0.03; par.y += (ctl.cy / halfH - par.y) * 0.03;
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.fillStyle = `rgba(4,5,14,${fa.toFixed(3)})`; c.fillRect(0, 0, w, h);
  if (space2D && S.space > 0.01) { c.globalAlpha = fa * S.space; c.drawImage(space2D, -w * 0.03 - par.x * w * 0.02, -h * 0.03 + par.y * h * 0.02); c.globalAlpha = 1; }
  c.globalCompositeOperation = 'lighter';
  const f = h / 2 / Math.tan(FOV / 2 * Math.PI / 180), L = 0.2 * S.size * worldScale, passes = gl > 1.05 ? 2 : 1;
  for (let pass = 0; pass < passes; pass++)
  for (let k = 0; k < colTable.length; k++) {
    const list = byCol[k]; if (!list.length || list[0] >= count) continue;
    c.strokeStyle = c.fillStyle = colTable[k];
    c.lineWidth = pass ? Math.max(2, 4.2 * pr * gl) : Math.max(1, 1.4 * pr * (0.75 + 0.25 * gl));
    c.globalAlpha = pass ? Math.min(0.35, (gl - 1) * 0.3) : Math.min(1, 0.25 + 0.55 * gl);
    c.beginPath(); let dots = 0;
    for (let n = 0; n < list.length; n++) {
      const i = list[n]; if (i >= count) break;
      const j = i * 3, z = CAM_Z - pos[j + 2]; if (z < 0.5) continue;
      const s = f / z, t = ptype[i], x0 = w / 2 + pos[j] * s, y0 = h / 2 - pos[j + 1] * s;
      if (t === 0 || t === 3) {
        const dl = Math.hypot(dirv[j], dirv[j + 1], dirv[j + 2]) || 1, LL = t ? L * 0.45 : L, tl = LL * (1 + Math.min(t ? 8 : 4, dl * (t ? 0.3 : 0.12)));
        c.moveTo(x0 - dirv[j] / dl * tl * s, y0 + dirv[j + 1] / dl * tl * s); c.lineTo(x0 + dirv[j] / dl * LL * s, y0 - dirv[j + 1] / dl * LL * s);
      } else if (t === 1) { const r = L * 0.45 * s; c.moveTo(x0 - r, y0); c.lineTo(x0 + r, y0); c.moveTo(x0, y0 - r); c.lineTo(x0, y0 + r); }
      else if (t === 4) { const r = L * 0.3 * s; c.moveTo(x0 + r, y0); c.arc(x0, y0, r, 0, TAU); }
      else dots++;
    }
    c.stroke();
    if (dots && !pass) {
      c.beginPath();
      for (let n = 0; n < list.length; n++) {
        const i = list[n]; if (i >= count) break;
        const t = ptype[i]; if (t !== 2 && t !== 5) continue;
        const j = i * 3, z = CAM_Z - pos[j + 2]; if (z < 0.5) continue;
        const s = f / z, x0 = w / 2 + pos[j] * s, y0 = h / 2 - pos[j + 1] * s, r = Math.max(0.8 * pr, L * (t === 2 ? 0.16 : 0.12) * s);
        if (t === 2) { c.moveTo(x0 + r, y0); c.arc(x0, y0, r, 0, TAU); }
        else { c.moveTo(x0 + r * 1.8, y0); c.lineTo(x0, y0 + r); c.lineTo(x0 - r * 1.8, y0); c.lineTo(x0, y0 - r); }
      }
      c.fill();
    }
  }
  c.globalAlpha = 1;
}


// ---------------------------------------------------------------- renderer (WebGL2 via three.js, Canvas2D fallback)
let renderer = null, scene, camera, mesh, geo, mat, bg = null, ctx2d = null, THREE = null;
let pr = 1, prMax = 2;

const VERT = `
attribute vec3 iPos; attribute vec3 iDir; attribute float iSeed;
uniform float uLen, uWid, uTrail, uPx; uniform vec3 uC1, uC2, uC3;
varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vTrail; varying float vAA; varying float vHalf;
void main(){
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  vec3 d = mat3(modelViewMatrix) * iDir;
  float sp = length(d);
  vec3 ax = sp > 1e-4 ? d / sp : vec3(0.0, 1.0, 0.0);
  vec3 toCam = normalize(-mv.xyz);
  vec3 side = cross(ax, toCam); float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float L = uLen * (0.75 + 0.5 * fract(iSeed * 13.7));
  float tl = clamp(sp * uTrail, 0.0, 5.0);
  float along = position.x >= 0.0 ? position.x * L : position.x * L * (0.1 + tl);
  float z = max(-mv.z, 0.2);
  float px = uPx * z;                       // one device pixel in world units at this depth
  float halfW = max(uWid * L, px * 3.0);    // quad always at least ~6 px wide, room for the glow
  vec3 p = mv.xyz + ax * along + side * (position.y * halfW);
  vUv = vec2(position.x, position.y * halfW / L);   // across-axis in units of L
  vHalf = halfW / L; vAA = px / L; vTrail = tl;
  float h = fract(iSeed * 7.31);
  vCol = h < 0.62 ? uC1 : (h < 0.9 ? uC2 : uC3);
  vFade = smoothstep(0.35, 2.6, z) * (1.0 - smoothstep(28.0, 42.0, z));
  if (iPos.x != iPos.x || iPos.y != iPos.y || iPos.z != iPos.z) vFade = 0.0;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const FRAG = `
uniform float uGain;
varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vTrail; varying float vAA; varying float vHalf;
float sdBox(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
void main(){
  float u = vUv.x; float vw = abs(vUv.y);
  float aa = max(vAA, 1e-4);
  vec3 col;
  if (u >= 0.0) {
    float w = 0.026 * (1.0 - smoothstep(0.72, 1.0, u)) + 0.002;
    float dB = sdBox(vec2(u - 0.585, vw), vec2(0.415, w));
    float dG = sdBox(vec2(u - 0.155, vw), vec2(0.018, 0.075));
    float dH = sdBox(vec2(u - 0.07, vw), vec2(0.07, 0.011));
    float d = min(dB, min(dG, dH));
    // pixel-size aware coverage: thin blades never vanish, they just get dimmer
    float cov = clamp(0.5 - d / aa, 0.0, 1.0);
    float thin = clamp(2.0 * w / aa, 0.35, 1.0);
    float core = max(cov, (1.0 - smoothstep(0.0, aa * 1.2, max(d, 0.0))) * thin);
    float gw = aa * 1.6 + 0.012;
    float glow = exp(-max(d, 0.0) / gw);
    vec3 hot = mix(vCol, vec3(1.0, 0.99, 0.88), 0.45 + 0.4 * smoothstep(0.35, 1.0, u));
    col = hot * core * 1.3 + vCol * glow * 0.55;
  } else {
    float f = 1.0 + u;
    float g = exp(-vw * vw / (aa * aa * 2.0 + 0.0004));
    col = vCol * g * f * f * 0.6 * smoothstep(0.0, 0.5, vTrail);
  }
  float edge = 1.0 - smoothstep(vHalf * 0.8, vHalf, vw);
  gl_FragColor = vec4(col * uGain * vFade * edge, 1.0);
}`;
const BG_VERT = `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BG_FRAG = `
uniform sampler2D uVid; uniform float uVidOp, uMirror, uTime; uniform vec2 uScale, uRes;
varying vec2 vUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 c = vUv - 0.5; c.x *= uRes.x / uRes.y;
  float r = length(c);
  vec3 col = mix(vec3(0.045, 0.055, 0.13), vec3(0.008, 0.01, 0.03), smoothstep(0.0, 0.95, r));
  vec2 g = gl_FragCoord.xy / (uRes.y * 0.035);
  vec2 id = floor(g), f = fract(g) - 0.5;
  float h = h21(id);
  if (h > 0.9) {
    vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
    float d = length(f - o * 0.7);
    float tw = 0.6 + 0.4 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
    col += vec3(0.75, 0.8, 1.0) * smoothstep(0.08, 0.0, d) * (h - 0.9) * 6.0 * tw * 0.35;
  }
  if (uVidOp > 0.001) {
    vec2 v = (vUv - 0.5) * uScale + 0.5;
    if (uMirror > 0.5) v.x = 1.0 - v.x;
    vec3 cam = texture2D(uVid, v).rgb;
    float l = dot(cam, vec3(0.299, 0.587, 0.114));
    cam = mix(vec3(l), cam, 0.55) * vec3(0.8, 0.9, 1.15);
    col += cam * uVidOp;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// v6 shaders: six particle types (sword, star, orb, spark, rune, crystal) and a living space background
const VERT6 = `
attribute vec3 iPos; attribute vec3 iDir; attribute float iSeed; attribute float iType; attribute vec3 iCol;
uniform float uLen, uWid, uTrail, uPx, uTime;
varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vTrail; varying float vAA; varying float vHalf; varying float vType; varying float vSeed;
void main(){
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  vec3 d = mat3(modelViewMatrix) * iDir;
  float sp = length(d);
  vec3 ax = sp > 1e-4 ? d / sp : vec3(0.0, 1.0, 0.0);
  vec3 toCam = normalize(-mv.xyz);
  vec3 side = cross(ax, toCam); float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float z = max(-mv.z, 0.2);
  float px = uPx * z;
  float L = uLen * (0.75 + 0.5 * fract(iSeed * 13.7));
  float tl = clamp(sp * uTrail, 0.0, 5.0);
  float t = iType; vec3 p;
  if (t < 0.5 || (t > 2.5 && t < 3.5)) {
    if (t > 2.5) { L *= 0.45; tl = clamp(sp * uTrail * 2.6, 0.0, 9.0); }
    float along = position.x >= 0.0 ? position.x * L : position.x * L * (0.1 + tl);
    float halfW = max(uWid * L, px * 3.0);
    p = mv.xyz + ax * along + side * (position.y * halfW);
    vUv = vec2(position.x, position.y * halfW / L);
    vHalf = halfW / L; vAA = px / L;
  } else {
    float sz = L * (t < 1.5 ? 0.5 : t < 2.5 ? 0.36 : t < 4.5 ? 0.42 : 0.4);
    float hw = max(sz, px * 2.5);
    vec3 a1 = ax, a2 = side;
    if (t < 4.5) {
      float a = uTime * (0.4 + fract(iSeed * 3.1)) * (fract(iSeed * 9.1) > 0.5 ? 1.0 : -1.0) + iSeed * 40.0;
      a1 = vec3(cos(a), sin(a), 0.0); a2 = vec3(-sin(a), cos(a), 0.0);
    }
    p = mv.xyz + a1 * (position.x * hw) + a2 * (position.y * hw);
    vUv = position.xy; vHalf = 1.0; vAA = px / hw; tl = 0.0;
  }
  vTrail = tl; vType = t; vSeed = iSeed; vCol = iCol;
  vFade = smoothstep(0.35, 2.6, z) * (1.0 - smoothstep(28.0, 42.0, z));
  if (t > 0.5) vFade *= 0.8 + 0.2 * sin(uTime * (2.0 + fract(iSeed * 31.0) * 5.0) + iSeed * 50.0);
  if (iPos.x != iPos.x || iPos.y != iPos.y || iPos.z != iPos.z) vFade = 0.0;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const FRAG6 = `
uniform float uGain;
varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vTrail; varying float vAA; varying float vHalf; varying float vType; varying float vSeed;
float sdBox(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float sq(float x){ return x * x; }
void main(){
  float t = vType, aa = max(vAA, 1e-4);
  vec3 white = vec3(1.0, 0.99, 0.9), col;
  if (t < 0.5 || (t > 2.5 && t < 3.5)) {
    float u = vUv.x, vw = abs(vUv.y);
    if (u >= 0.0) {
      if (t < 0.5) {
        float w = 0.026 * (1.0 - smoothstep(0.72, 1.0, u)) + 0.002;
        float dB = sdBox(vec2(u - 0.585, vw), vec2(0.415, w));
        float dG = sdBox(vec2(u - 0.155, vw), vec2(0.018, 0.075));
        float dH = sdBox(vec2(u - 0.07, vw), vec2(0.07, 0.011));
        float d = min(dB, min(dG, dH));
        float cov = clamp(0.5 - d / aa, 0.0, 1.0);
        float thin = clamp(2.0 * w / aa, 0.35, 1.0);
        float core = max(cov, (1.0 - smoothstep(0.0, aa * 1.2, max(d, 0.0))) * thin);
        float glow = exp(-max(d, 0.0) / (aa * 1.6 + 0.012));
        vec3 hot = mix(vCol, white, 0.45 + 0.4 * smoothstep(0.35, 1.0, u));
        col = hot * core * 1.3 + vCol * glow * 0.55;
      } else {
        float d = length(vec2(u - 0.2, vw)) - 0.07;
        float core = clamp(0.5 - d / aa, 0.0, 1.0);
        col = white * core * 1.5 + vCol * exp(-max(d, 0.0) / (aa * 2.0 + 0.05)) * 0.9;
      }
    } else {
      float f = 1.0 + u;
      float g = exp(-vw * vw / (aa * aa * 2.0 + 0.0004));
      col = vCol * g * f * f * (t > 2.5 ? 1.1 : 0.6) * smoothstep(0.0, 0.5, vTrail);
    }
    col *= 1.0 - smoothstep(vHalf * 0.8, vHalf, vw);
  } else {
    vec2 p = vUv; float r = length(p);
    if (t < 1.5) {
      float rays = exp(-abs(p.x) * 22.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 22.0) * exp(-abs(p.x) * 2.6);
      vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
      rays += 0.5 * (exp(-abs(q.x) * 26.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 26.0) * exp(-abs(q.x) * 5.0));
      col = white * exp(-r * r * 40.0) * 1.8 + mix(vCol, white, 0.3) * rays * 1.1 + vCol * exp(-r * 4.0) * 0.35;
    } else if (t < 2.5) {
      float core = 1.0 - smoothstep(0.0, 0.42, r);
      float rim = exp(-sq((r - 0.5) / 0.07));
      col = mix(vCol, white, 0.55) * core * 1.3 + vCol * exp(-r * r * 7.0) * 0.7 + vCol * rim * 0.35;
    } else if (t < 4.5) {
      float w = max(0.055, aa * 1.4);
      float ring = exp(-sq((r - 0.78) / w));
      float a = atan(p.y, p.x);
      float ticks = exp(-sq((r - 0.56) / w)) * step(0.45, fract(a * 0.9549 + vSeed * 7.0));
      vec2 q = abs(p);
      float tri = abs(max(q.x * 0.866 + p.y * 0.5, -p.y) - 0.3);
      float glyph = exp(-tri * tri / (w * w)) * step(r, 0.6);
      col = mix(vCol, white, 0.25) * (ring * 1.2 + ticks * 0.9 + glyph) + vCol * exp(-r * 3.0) * 0.18;
    } else {
      vec2 q = abs(p);
      float d = q.x + q.y * 2.1 - 0.95;
      float core = clamp(0.5 - d / (aa * 1.5 + 0.02), 0.0, 1.0);
      float facet = exp(-q.y * q.y / 0.004) * core;
      col = mix(vCol, white, 0.25 + 0.5 * facet) * core * 1.2 + vCol * exp(-max(d, 0.0) * 7.0) * 0.5;
    }
    col *= 1.0 - smoothstep(0.82, 1.0, max(abs(p.x), abs(p.y)));
  }
  gl_FragColor = vec4(col * uGain * vFade, 1.0);
}`;
const BG_FRAG6 = `
uniform sampler2D uVid; uniform float uVidOp, uMirror, uTime, uSpace; uniform vec2 uScale, uRes, uPar; uniform vec3 uNeb1, uNeb2;
varying vec2 vUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
vec3 stars(vec2 px, float cell, float thr, float bright){
  vec2 g = px / cell; vec2 id = floor(g), f = fract(g) - 0.5; float h = h21(id + cell * 0.013);
  if (h < thr) return vec3(0.0);
  vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5; float d = length(f - o * 0.7);
  float tw = 0.6 + 0.4 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
  vec3 tint = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), h21(id + 11.0));
  return tint * (1.0 - smoothstep(0.0, 0.09, d)) * (h - thr) / (1.0 - thr) * bright * tw;
}
void main(){
  vec2 c = vUv - 0.5; c.x *= uRes.x / uRes.y;
  float r = length(c);
  vec3 col = mix(vec3(0.035, 0.04, 0.1), vec3(0.006, 0.008, 0.025), smoothstep(0.0, 0.95, r));
  vec2 fc = gl_FragCoord.xy; float H = uRes.y;
  col += stars(fc + uPar * H * 0.004, H * 0.035, 0.9, 0.35);
  if (uSpace > 0.001) {
    vec2 q = c * 1.7 + uPar * 0.06 + vec2(uTime * 0.006, uTime * 0.003);
    float w = fbm(q * 1.3 + vec2(uTime * 0.015, 0.0));
    float n = fbm(q + w * 1.4);
    float cl = smoothstep(0.42, 0.92, n);
    vec3 neb = mix(uNeb1, uNeb2, smoothstep(0.35, 0.65, w));
    float band = exp(-dot(c, vec2(0.42, 0.91)) * dot(c, vec2(0.42, 0.91)) * 10.24) * (0.4 + 0.6 * n);
    col += (neb * cl * 0.42 + mix(neb, vec3(0.9, 0.85, 1.0), 0.4) * band * 0.12) * uSpace;
    col *= 1.0 - 0.35 * uSpace * smoothstep(0.55, 0.8, w) * (1.0 - cl);
    col += stars(fc + uPar * H * 0.012, H * 0.022, 0.93, 0.25 * uSpace);
    col += stars(fc + uPar * H * 0.03, H * 0.06, 0.965, 0.6 * uSpace);
    float slot = floor(uTime / 4.5), tt = fract(uTime / 4.5);
    if (h21(vec2(slot, 1.3)) > 0.35 && tt < 0.22) {
      vec2 s0 = (vec2(h21(vec2(slot, 2.0)), h21(vec2(slot, 3.0))) - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 0.9;
      float an = h21(vec2(slot, 4.0)) * 6.2832; vec2 dir = vec2(cos(an), sin(an));
      vec2 pa = c - (s0 + dir * tt * 2.2);
      float along = clamp(dot(pa, -dir), 0.0, 0.25), dd = length(pa + dir * along);
      col += vec3(0.9, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.004, dd)) * (1.0 - along / 0.25) * (1.0 - tt / 0.22) * 1.2 * uSpace;
    }
  }
  if (uVidOp > 0.001) {
    vec2 v = (vUv - 0.5) * uScale + 0.5;
    if (uMirror > 0.5) v.x = 1.0 - v.x;
    vec3 cam = texture2D(uVid, v).rgb;
    float l = dot(cam, vec3(0.299, 0.587, 0.114));
    cam = mix(vec3(l), cam, 0.55) * vec3(0.8, 0.9, 1.15);
    col += cam * uVidOp;
  }
  gl_FragColor = vec4(col, 1.0);
}`;


function hexToVec(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }

async function initGL() {
  const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  for (const u of THREE_URLS) { try { THREE = await withTimeout(import(u), 12000); break; } catch (e) { console.warn('three load failed', u, e); } }
  if (!THREE) throw new Error('three yüklenemedi');
  const test = document.createElement('canvas');
  if (!test.getContext('webgl2')) throw new Error('WebGL2 yok');
  renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let shaderBad = false;
  renderer.debug.onShaderError = () => { shaderBad = true; };
  prMax = Math.min(devicePixelRatio || 1, 2);
  if (isMobile) prMax = Math.min(prMax, 1.5);
  pr = prMax;
  renderer.setPixelRatio(pr);
  renderer.setSize(W, H);
  $('#stage').appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); msg('Grafik bağlamı kayboldu, sayfayı yenile.', true, 0); });
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 80);
  camera.position.set(0, 0, CAM_Z);

  // background
  const placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); placeholder.needsUpdate = true;
  const bgMat = new THREE.ShaderMaterial({ vertexShader: BG_VERT, fragmentShader: BG_FRAG6, depthTest: false, depthWrite: false,
    uniforms: { uVid: { value: placeholder }, uVidOp: { value: 0 }, uMirror: { value: 1 }, uTime: { value: 0 }, uScale: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(W, H) }, uSpace: { value: S.space }, uPar: { value: new THREE.Vector2() }, uNeb1: { value: new THREE.Vector3() }, uNeb2: { value: new THREE.Vector3() } } });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bgMesh.frustumCulled = false; bgMesh.renderOrder = -1;
  scene.add(bgMesh);
  let vt = null;
  bg = {
    mat: bgMat, mesh: bgMesh,
    setVideo(v) {
      if (vt) { vt.dispose(); vt = null; }
      if (v) { vt = new THREE.VideoTexture(v); vt.colorSpace = THREE.NoColorSpace; vt.minFilter = THREE.LinearFilter; vt.generateMipmaps = false; bgMat.uniforms.uVid.value = vt; }
      else bgMat.uniforms.uVid.value = placeholder;
    }
  };

  // swords
  geo = new THREE.InstancedBufferGeometry();
  const corners = new Float32Array([-1, -1, 0, 0, -1, 0, 1, -1, 0, -1, 1, 0, 0, 1, 0, 1, 1, 0]);
  geo.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geo.setIndex([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]);
  const aPos = new THREE.InstancedBufferAttribute(pos, 3); aPos.setUsage(THREE.DynamicDrawUsage);
  const aDir = new THREE.InstancedBufferAttribute(dirv, 3); aDir.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', aPos); geo.setAttribute('iDir', aDir); geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geo.setAttribute('iType', new THREE.InstancedBufferAttribute(ptype, 1)); geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(pcol, 3));
  geo.instanceCount = count;
  mat = new THREE.ShaderMaterial({ vertexShader: VERT6, fragmentShader: FRAG6, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uLen: { value: 0.15 }, uWid: { value: 0.1 }, uTrail: { value: 0.12 }, uPx: { value: 0.002 }, uTime: { value: 0 }, uGain: { value: 1 }, uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() }, uC3: { value: new THREE.Vector3() } } });
  mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  scene.add(mesh);
  applyPalette();
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  if (shaderBad || gl.isContextLost()) {
    try { renderer.dispose(); renderer.domElement.remove(); } catch (e) {}
    renderer = null; mat = null; geo = null; mesh = null;
    throw new Error('shader derlenemedi');
  }
  bloomInit();
}

let selfTest = '';
// selective glow: only the brightest parts of the particles are blurred at quarter size and laid back on top
let bloom = null, bloomBad = false, bloomAuto = true, bloomOffs = 0;
function bloomInit() {
  try {
    let bad = false; const prevErr = renderer.debug.onShaderError; renderer.debug.onShaderError = () => { bad = true; };
    const opt = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false };
    const a = new THREE.WebGLRenderTarget(16, 16, opt), b = new THREE.WebGLRenderTarget(16, 16, opt);
    const VS = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const blur = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uThr: { value: 0 } },
      fragmentShader: 'uniform sampler2D tSrc; uniform vec2 uDir; uniform float uThr; varying vec2 vUv;\nvoid main() { vec3 c = vec3(0.0); for (int i = -4; i <= 4; i++) { float f = float(i); vec3 s = texture2D(tSrc, vUv + uDir * f).rgb; c += max(s - uThr, 0.0) * exp(-f * f / 8.0); } gl_FragColor = vec4(c / 4.898, 1.0); }' });
    const comp = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
      uniforms: { tSrc: { value: null }, uAmt: { value: 1 } },
      fragmentShader: 'uniform sampler2D tSrc; uniform float uAmt; varying vec2 vUv;\nvoid main() { vec3 c = texture2D(tSrc, vUv).rgb * uAmt; gl_FragColor = vec4(c / (1.0 + c * 0.3), 1.0); }' });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); quad.frustumCulled = false;
    const qs = new THREE.Scene(); qs.add(quad);
    bloom = { a, b, blur, comp, quad, qs, qc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), w: 0, h: 0 };
    bloomRender();
    const gl = renderer.getContext();
    renderer.debug.onShaderError = prevErr;
    if (bad || gl.getError() === gl.OUT_OF_MEMORY || gl.isContextLost()) throw new Error('bloom shader');
  } catch (e) { console.warn('bloom off', e); bloom = null; bloomBad = true; try { renderer.setRenderTarget(null); if (bg) bg.mesh.visible = true; } catch (e2) {} }
}
function bloomOn() { return !!(renderer && bloom && !bloomBad && bloomAuto && S.bloom > 0.02); }
function bloomRender() {
  const B = bloom, w = Math.max(16, Math.round(W * pr / 4)), h = Math.max(16, Math.round(H * pr / 4));
  if (B.w !== w || B.h !== h) { B.a.setSize(w, h); B.b.setSize(w, h); B.w = w; B.h = h; }
  const bv = bg.mesh.visible, px = mat.uniforms.uPx.value;
  bg.mesh.visible = false; mat.uniforms.uPx.value = px * 4; // keep thin particles at least one pixel wide in the small picture
  renderer.setRenderTarget(B.a); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  bg.mesh.visible = bv; mat.uniforms.uPx.value = px;
  B.quad.material = B.blur; const u = B.blur.uniforms;
  const pass = (src, dst, dx, dy, thr) => { u.tSrc.value = src.texture; u.uDir.value.set(dx, dy); u.uThr.value = thr; renderer.setRenderTarget(dst); renderer.render(B.qs, B.qc); };
  pass(B.a, B.b, 1.4 / w, 0, 0.3); pass(B.b, B.a, 0, 1.4 / h, 0); pass(B.a, B.b, 3 / w, 0, 0); pass(B.b, B.a, 0, 3 / h, 0);
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  B.quad.material = B.comp; B.comp.uniforms.tSrc.value = B.a.texture; B.comp.uniforms.uAmt.value = 1.7 * S.bloom * Math.pow(S.glow, 0.7);
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(B.qs, B.qc); renderer.autoClear = ac;
}
function glSelfTest() {
  // draw only the swords and count lit pixels; if nothing shows although swords are on screen, switch to the 2D renderer
  if (!renderer || !mesh) return;
  try {
    const gl = renderer.getContext();
    bg.mesh.visible = false; render(); bg.mesh.visible = true;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let lit = 0; for (let i = 0; i < buf.length; i += 16) if (buf[i] + buf[i + 1] + buf[i + 2] > 45) lit++;
    selfTest = lit + ' px';
    if (lit < 30 && diagVis > 15) {
      try { renderer.dispose(); renderer.domElement.remove(); } catch (e) {}
      renderer = null; mat = null; geo = null; mesh = null; bg = null;
      init2D('bos');
    }
  } catch (e) { selfTest = 'hata'; console.warn(e); }
}
function init2D(why = '') {
  const c = document.createElement('canvas');
  $('#stage').appendChild(c);
  ctx2d = c.getContext('2d');
  pr = Math.min(devicePixelRatio || 1, 1.5);
  resize2D();
  count = Math.min(count, 3000);
  const sd = document.querySelector('#shSet [data-k=density] input');
  if (sd) { sd.max = 3000; if (+sd.value > 3000) sd.value = 3000; const vd = sd.parentNode.querySelector('b'); if (vd) vd.textContent = Math.min(S.density, 3000).toLocaleString('tr-TR'); }
  const reason = /yüklenemedi/.test(why) ? '3D motoru indirilemedi' : /shader/.test(why) ? '3D çizim bu cihazda açılamadı' : /WebGL2/.test(why) ? 'Bu cihazda WebGL2 yok' : why === 'bos' ? '3D çizim bu cihazda görünmedi' : '3D mod açılamadı';
  msg(reason + ', sade çizim modu kullanılıyor.', false, 5000);
}
function resize2D() { const c = ctx2d.canvas; c.width = W * pr; c.height = H * pr; buildSpace2D(); }

let pal = PALETTES[0];
function applyPalette() {
  fixLooks();
  pal = PALETTES[S.pals[0]] || PALETTES[0];
  assignLooks();
  const cs = [].concat(...S.pals.slice(0, 4).map(i => (PALETTES[i] || pal).c.slice(0, 3)));
  $('#palDot').style.background = `conic-gradient(${cs.concat(cs[0]).join(',')})`;
}

function render() {
  if (renderer) {
    const camTX = ctl.cx * 0.05, camTY = ctl.cy * 0.05;
    camera.position.x += (camTX - camera.position.x) * 0.05; camera.position.y += (camTY - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);
    geo.instanceCount = count;
    const aP = geo.attributes.iPos, aD = geo.attributes.iDir;
    aP.clearUpdateRanges(); aP.addUpdateRange(0, count * 3); aP.needsUpdate = true;
    aD.clearUpdateRanges(); aD.addUpdateRange(0, count * 3); aD.needsUpdate = true;
    mat.uniforms.uLen.value = 0.2 * S.size * worldScale;
    mat.uniforms.uPx.value = (2 * Math.tan(FOV / 2 * Math.PI / 180)) / (H * pr);
    mat.uniforms.uGain.value = Math.pow(S.glow, 1.35) * Math.max(0.65, Math.min(1.35, Math.sqrt(7000 / count)));
    const u = bg.mat.uniforms;
    par.x += (ctl.cx / halfW - par.x) * 0.03; par.y += (ctl.cy / halfH - par.y) * 0.03;
    u.uTime.value = time; u.uRes.value.set(W * pr, H * pr); u.uSpace.value = S.space; u.uPar.value.set(par.x, par.y); mat.uniforms.uTime.value = time;
    u.uVidOp.value = camOn && S.mirror > 0 ? S.mirror : 0; u.uScale.value.set(vidScaleX, vidScaleY); u.uMirror.value = S.facing === 'user' ? 1 : 0;
    if (bloomOn()) { try { bloomRender(); } catch (e) { console.warn('bloom', e); bloomBad = true; renderer.setRenderTarget(null); renderer.render(scene, camera); } }
    else renderer.render(scene, camera);
  } else if (ctx2d) render2D();
}

// ---------------------------------------------------------------- adaptive performance
const perf = { frames: 0, t0: 0, fps: 60, refresh: 60, samples: [], good: 0, lastChange: 0, ft: new Float32Array(120), fi: 0, p90: 16 };
let diagVis = -1, nanFixes = 0;
function healthCheck() {
  // make sure the swords are finite and on screen; recover if the simulation ever blew up
  if (!Number.isFinite(ctl.cx) || !Number.isFinite(ctl.cy) || !Number.isFinite(ctl.cz) || !Number.isFinite(ctl.scale)) {
    ctl.cx = 0; ctl.cy = 0; ctl.cz = 0; ctl.scale = 1; ctl.roll = 0; ctl.rollV = 0; nanFixes++;
  }
  let bad = 0, vis = 0; const n = Math.min(count, 300), stepI = Math.max(1, Math.floor(count / n));
  for (let k = 0, i = 0; k < n; k++, i += stepI) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) { bad++; continue; }
    const dz = CAM_Z - z; if (dz <= 0.3) continue;
    const sx = x * CAM_Z / dz, sy = y * CAM_Z / dz;
    if (Math.abs(sx) < halfW && Math.abs(sy) < halfH) vis++;
  }
  if (bad) {
    for (let i = 0; i < MAX * 3; i++) { if (!Number.isFinite(pos[i]) || !Number.isFinite(vel[i]) || !Number.isFinite(dirv[i])) { pos[i] = (Math.random() - 0.5) * 4 * worldScale; vel[i] = 0; dirv[i] = 0; } }
    nanFixes++;
  }
  diagVis = Math.round(vis / Math.max(1, n) * 100);
}
function perfTick(now, rawDt) {
  perf.ft[perf.fi++ % 120] = rawDt;
  if (perf.samples.length < 90) { perf.samples.push(rawDt); if (perf.samples.length === 90) { const s = perf.samples.slice().sort((a, b) => a - b); const m = s[45]; perf.refresh = m < 10 ? 120 : m < 14 ? 90 : 60; } }
  perf.frames++;
  if (!perf.t0) perf.t0 = now;
  if (now - perf.t0 < 1000) return;
  perf.fps = perf.frames * 1000 / (now - perf.t0); perf.frames = 0; perf.t0 = now;
  { const a = Array.from(perf.ft).filter(x => x > 0).sort((x, y) => x - y); perf.p90 = a.length ? a[Math.floor(a.length * 0.9)] : 16; }
  hudTick();
  healthCheck();
  if (document.hidden || idleSkip) return;
  const target = perf.refresh;
  // the slow frames decide (p90), not the average: heat shows up as spikes first
  const slow = perf.fps < target * 0.8 || perf.p90 > 1000 / target * 1.6;
  if (slow && now - perf.lastChange > 1500) {
    perf.good = 0; perf.lastChange = now;
    if (bloomOn()) { bloomAuto = false; bloomOffs++; }
    else if (renderer && pr > 1) { pr = Math.max(1, pr - 0.125); renderer.setPixelRatio(pr); renderer.setSize(W, H); }
    else count = Math.max(1500, Math.floor(count * 0.82));
  } else if (perf.fps > target * 0.94 && perf.p90 < 1000 / target * 1.25) {
    if (++perf.good >= 3 && now - perf.lastChange > 2500) {
      perf.good = 0; perf.lastChange = now;
      const cap = renderer ? S.density : Math.min(S.density, 3000);
      if (count < cap) count = Math.min(cap, Math.floor(count * 1.12 + 200));
      else if (renderer && pr < prMax) { pr = Math.min(prMax, pr + 0.25); renderer.setPixelRatio(pr); renderer.setSize(W, H); }
      else if (!bloomAuto && bloomOffs < 3) bloomAuto = true;
    }
  } else perf.good = 0;
  const pe = $('#perf'); if (pe) pe.textContent = `${Math.round(perf.fps)} fps · ekran ${perf.refresh} Hz · ${count.toLocaleString('tr-TR')} parçacık · çözünürlük ×${pr.toFixed(2)} · ekranda %${diagVis}${nanFixes ? ' · onarım ' + nanFixes : ''}${renderer ? ' · 3D ' + selfTest : ' · sade mod'}${renderer ? ' · ışıma ' + (bloomOn() ? 'açık' : bloomBad ? 'yok' : 'kapalı') : ''} · ses ${snd.ctx ? snd.ctx.state : 'yok'}${HT.del ? ' · el ' + HT.del + ' ' + Math.round(HT.ms) + ' ms' : ''} · v22`;
}

// ---------------------------------------------------------------- sound v7: silent at rest, every effect is a short event with a soft start, a small hall gives the space
const snd = { ctx: null, bus: null, fxBus: null, fxWet: null, musBus: null, musWet: null, revIn: null, nb: null, air: null, airF: null, hv: 0, px: 0, py: 0, lastTick: 0, last: {}, lastAny: 0, chg: null, ready: false, musT: 0, musI: 4, musN: 0, warnT: 0, hitT: 0, prevT: 0 };
function noiseBuf(c, sec) { const n = c.sampleRate * sec | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
function impulse(c, sec, dec) {
  const n = c.sampleRate * sec | 0, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, dec); }
  return b;
}
function buildAudio(c) {
  snd.ctx = c;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.3;
  comp.connect(c.destination);
  const G = v => { const g = c.createGain(); g.gain.value = v; return g; };
  snd.bus = G(1); snd.bus.connect(comp);
  snd.revIn = G(1);
  try { const cv = c.createConvolver(); cv.buffer = impulse(c, 2.6, 3); const ro = G(0.7); snd.revIn.connect(cv); cv.connect(ro); ro.connect(snd.bus); } catch (e) {}
  snd.fxBus = G(S.vol); snd.fxBus.connect(snd.bus);
  snd.fxWet = G(S.vol); snd.fxWet.connect(snd.revIn);
  snd.musBus = G(S.music * 0.7); snd.musBus.connect(snd.bus);
  snd.musWet = G(S.music * 0.9); snd.musWet.connect(snd.revIn);
  snd.nb = noiseBuf(c, 2);
  // air you hear only while the hand swings fast; it is silent when you hold still
  const n1 = c.createBufferSource(); n1.buffer = snd.nb; n1.loop = true;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
  snd.airF = c.createBiquadFilter(); snd.airF.type = 'bandpass'; snd.airF.frequency.value = 900; snd.airF.Q.value = 0.9;
  snd.air = G(0);
  n1.connect(hp); hp.connect(snd.airF); snd.airF.connect(snd.air); snd.air.connect(snd.fxBus); n1.start();
}
function audioUnlock() {
  if (!(S.vol > 0 || S.music > 0)) return;
  if (!snd.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { buildAudio(new AC()); } catch (e) { console.warn('audio', e); snd.ctx = null; return; }
  }
  setAudioSession();
  if (snd.ctx.state !== 'running' && !document.hidden) { const p = snd.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
  if (!snd.primed) { snd.primed = true; try { const b = snd.ctx.createBuffer(1, 1, snd.ctx.sampleRate), s = snd.ctx.createBufferSource(); s.buffer = b; s.connect(snd.ctx.destination); s.start(0); } catch (e) {} }
}
// iPhone plays web sound as 'ambient', so the silent switch mutes the game; 'playback' plays anyway (and pauses other music)
function setAudioSession() { try { if (navigator.audioSession) navigator.audioSession.type = S.silent ? 'playback' : 'auto'; } catch (e) {} }
function sndOK() { return !!(snd.ctx && snd.ctx.state === 'running' && S.vol > 0); }
function musOK() { return !!(snd.ctx && snd.ctx.state === 'running' && S.music > 0); }
function setVolume(v) {
  if (snd.fxBus) { const t = snd.ctx.currentTime; snd.fxBus.gain.setTargetAtTime(v, t, 0.05); snd.fxWet.gain.setTargetAtTime(v, t, 0.05); }
  if (!(v > 0)) chargeStop();
  if (v > 0) audioUnlock();
}
function setMusic(v) {
  if (snd.musBus) { const t = snd.ctx.currentTime; snd.musBus.gain.setTargetAtTime(v * 0.7, t, 0.1); snd.musWet.gain.setTargetAtTime(v * 0.9, t, 0.1); }
  if (v > 0) { audioUnlock(); snd.musT = 0; }
}
let sndAt = null; // world x of the spell that makes the next sounds, or null for the hand
function outNode(amp, wet = 0.25, mus = false) {
  const c = snd.ctx, g = c.createGain(); g.gain.value = amp;
  let o = g;
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, (sndAt !== null ? sndAt : ctl.cx) / (halfW || 1) * (sndAt !== null ? 0.8 : 0.6) + (Math.random() - 0.5) * 0.2)); g.connect(p); o = p; }
  o.connect(mus ? snd.musBus : snd.fxBus);
  if (wet > 0) { const w = c.createGain(); w.gain.value = wet; o.connect(w); w.connect(mus ? snd.musWet : snd.fxWet); }
  return g;
}
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, d)); }
function noiseSrc(t, dur, rate = 1) { const s = snd.ctx.createBufferSource(); s.buffer = snd.nb; s.playbackRate.value = rate * (0.92 + Math.random() * 0.16); s.start(t, Math.random() * 1.5, dur + 0.05); return s; }
const NOTE = s => Math.pow(2, s / 12);
// air rushing past: noise through a sweeping band-pass
function whoosh(amp = 0.5, dur = 0.6, f0 = 2600, f1 = 280, delay = 0) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime + delay, out = outNode(amp, 0.2);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); env(g, t, dur * 0.3, 1, dur);
  const s = noiseSrc(t, dur); s.connect(bp); bp.connect(g); g.connect(out);
}
// fire crackle: many tiny sparks; accel < 0 gathers them toward the end, accel > 0 toward the start
function crackle(amp = 0.15, dur = 0.5, n = 30, accel = 0, delay = 0) {
  if (!sndOK()) return;
  const c = snd.ctx, t0 = c.currentTime + delay, out = outNode(amp, 0.3);
  n = Math.min(n, 80);
  for (let k = 0; k < n; k++) {
    let u = Math.random(); if (accel > 0) u = Math.pow(u, 1 + accel); else if (accel < 0) u = 1 - Math.pow(u, 1 - accel);
    const t = t0 + u * dur, s = noiseSrc(t, 0.03), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1600 + Math.random() * 5400; bp.Q.value = 2;
    const a = 0.3 + Math.random() * 0.7, d = 0.006 + Math.random() * 0.02;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(bp); bp.connect(g); g.connect(out);
  }
}
// deep soft impact
function boom(amp = 0.6, f0 = 95) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.35);
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.34, t + 0.5);
  env(g, t, 0.02, 1, 0.9); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.95);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + 0.4);
  const g2 = c.createGain(); env(g2, t, 0.005, 0.8, 0.45);
  const s = noiseSrc(t, 0.5); s.connect(lp); lp.connect(g2); g2.connect(out);
}
// slow soft chord that fades in and out
function swell(freqs, amp = 0.2, dur = 1.6, mus = false, delay = 0) {
  if (!(mus ? musOK() : sndOK())) return;
  const c = snd.ctx, t = c.currentTime + delay, out = outNode(amp, mus ? 0.8 : 0.4, mus);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(out);
  freqs.forEach((f, k) => {
    const o = c.createOscillator(), g = c.createGain(), st = t + k * 0.05;
    o.type = 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 10;
    env(g, st, dur * 0.4, 1 / freqs.length, dur);
    o.connect(g); g.connect(lp); o.start(st); o.stop(st + dur + 0.05);
  });
}
// a choir-like vowel for the big mandala
function choir(freqs, amp = 0.25, dur = 2.4) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.55);
  const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), mix = c.createGain();
  f1.type = 'bandpass'; f2.type = 'bandpass'; f1.frequency.value = 650; f2.frequency.value = 1080; f1.Q.value = 5; f2.Q.value = 7;
  env(mix, t, dur * 0.4, 1, dur);
  f1.connect(mix); f2.connect(mix); mix.connect(out);
  freqs.forEach(f => [-7, 7].forEach(dd => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dd + (Math.random() - 0.5) * 6; g.gain.value = 0.7 / freqs.length;
    o.connect(g); g.connect(f1); g.connect(f2); o.start(t); o.stop(t + dur + 0.05);
  }));
}
// bell, used for the game and the optional ambient music only
function bell(f, amp = 0.2, dur = 1.6, delay = 0, mus = false) {
  if (!(mus ? musOK() : sndOK())) return;
  const c = snd.ctx, t = c.currentTime + delay, out = outNode(amp, mus ? 0.75 : 0.35, mus), jit = mus ? 1 : 1 + (Math.random() - 0.5) * 0.06;
  [1, 2, 3.01, 4.2].forEach((r, k) => {
    const o = c.createOscillator(), g = c.createGain(), d = dur / (1 + k * 0.6);
    o.type = 'sine'; o.frequency.value = f * r * jit; env(g, t, 0.012, 0.6 / (1 + k * 1.3), d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
  });
}
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
function chime(n = 0, amp = 0.3) { bell(440 * NOTE(PENT[Math.max(0, Math.min(n, PENT.length - 1))] - 6), amp, 1.5); }
// breaking glass for a shattered seal
function glass(amp = 0.25, base = 1800) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.35);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
  const g = c.createGain(); env(g, t, 0.003, 0.7, 0.18);
  const s = noiseSrc(t, 0.2, 1.4); s.connect(hp); hp.connect(g); g.connect(out);
  for (let k = 0; k < 5; k++) {
    const o = c.createOscillator(), gg = c.createGain(), st = t + Math.random() * 0.06, d = 0.12 + Math.random() * 0.3;
    o.frequency.value = base * (1 + Math.random() * 2.2); env(gg, st, 0.002, 0.22, d);
    o.connect(gg); gg.connect(out); o.start(st); o.stop(st + d + 0.05);
  }
}
// spinning blades: noise chopped by a speeding flutter
function whirr(amp = 0.3, dur = 0.8) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.2);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.5);
  const am = c.createGain(); am.gain.value = 0.5;
  const lfo = c.createOscillator(), ld = c.createGain(); lfo.frequency.setValueAtTime(9, t); lfo.frequency.linearRampToValueAtTime(18, t + dur); ld.gain.value = 0.5; lfo.connect(ld); ld.connect(am.gain);
  const g = c.createGain(); env(g, t, dur * 0.25, 1, dur);
  const s = noiseSrc(t, dur); s.connect(bp); bp.connect(am); am.connect(g); g.connect(out); lfo.start(t); lfo.stop(t + dur + 0.05);
}
// energy beam switching on
function zap(amp = 0.2) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.3);
  const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.18); o.frequency.exponentialRampToValueAtTime(660, t + 0.5);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.2); lp.frequency.exponentialRampToValueAtTime(500, t + 0.6);
  env(g, t, 0.03, 0.5, 0.6); o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.65);
}
// soft rain of light: hissing shower with little drops
function rainfall(amp = 0.3, dur = 1.4) {
  if (!sndOK()) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(amp, 0.35);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6; bp.frequency.setValueAtTime(5200, t); bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
  const g = c.createGain(); env(g, t, dur * 0.35, 0.8, dur);
  const s = noiseSrc(t, dur, 0.9); s.connect(bp); bp.connect(g); g.connect(out);
  crackle(amp * 0.5, dur * 0.9, 36, 0, 0.1);
}
// fist: energy gathers in a rising band of noise while you hold it
function chargeStart() {
  if (!sndOK() || snd.chg) return;
  const c = snd.ctx, t = c.currentTime, out = outNode(1, 0.3);
  const s = c.createBufferSource(); s.buffer = snd.nb; s.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.value = 300;
  const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.05, t, 0.2);
  s.connect(bp); bp.connect(g); g.connect(out); s.start(t);
  snd.chg = { s, bp, g }; snd.ready = false;
}
function chargeStop() {
  if (!snd.chg) return;
  const t = snd.ctx.currentTime, q = snd.chg; snd.chg = null;
  q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0.0001, t, 0.05);
  try { q.s.stop(t + 0.35); } catch (e) {}
}
function releaseSound(ch = 0.5) {
  if (!sndOK()) return;
  snd.lastAny = snd.ctx.currentTime;
  boom(0.3 + 0.45 * ch, 90); crackle(0.16 + 0.14 * ch, 0.45 + 0.5 * ch, 28 + 40 * ch, 2); whoosh(0.5, 0.55, 600, 3200);
}
function soundForMode(k, prev) {
  if (k !== 'fist') chargeStop();
  if (!sndOK() || k === 'none') return;
  if (k === 'fist') chargeStart();
  const t = snd.ctx.currentTime;
  if (t - snd.lastAny < 0.2 || t - (snd.last[k] || -9) < 0.9) return;
  snd.lastAny = t; snd.last[k] = t;
  switch (k) {
    case 'shield': whoosh(0.3, 0.5, 280, 1500); crackle(0.16, 0.6, 34, 1.5); swell([146.83, 220], 0.08, 1.1); break;
    case 'sigil': choir([146.83, 220, 293.66, 440], 0.3, 2.6); crackle(0.13, 1.4, 50, -0.5); whoosh(0.28, 1.0, 300, 2200); break;
    case 'point': whoosh(0.28, 0.35, 1400, 4200); break;
    case 'sword': whirr(0.3, 0.8); break;
    case 'rain': rainfall(0.32, 1.5); break;
    case 'wall': boom(0.2, 120); whoosh(0.28, 0.45, 700, 2600); crackle(0.12, 0.4, 24, 1); break;
    case 'wings': whoosh(0.36, 0.32, 450, 1500); whoosh(0.3, 0.32, 450, 1500, 0.3); break;
    case 'storm': whoosh(0.5, 1.6, 220, 1600); crackle(0.1, 1.3, 30); break;
    case 'beam': zap(0.18); crackle(0.12, 0.6, 28, 1); break;
    case 'fist': boom(0.2, 140); break;
    case 'palm': swell([220, 329.63], 0.06, 0.9); whoosh(0.2, 0.6, 500, 1800); break;
    case 'two': whoosh(0.2, 0.5, 600, 2000); break;
  }
}
function portalSound() { crackle(0.2, 1.2, 70, -1); whoosh(0.38, 1.1, 200, 2400); swell([293.66, 440], 0.08, 1.6); }
function portalClose() { crackle(0.09, 0.35, 16, 2); whoosh(0.18, 0.4, 1800, 300); }
function levelSound() { [293.66, 369.99, 440, 587.33, 739.99].forEach((f, k) => bell(f, 0.1, 1.4, k * 0.09)); crackle(0.12, 0.8, 30, 1); }
function lifeSound() { gmDuck(0.8); boom(0.7, 55); swell([110, 116.54], 0.12, 1.2); }
function bossSound() { gmDuck(0.8); boom(0.8, 45); swell([73.42, 110, 146.83], 0.16, 2.4); choir([110, 164.81], 0.18, 2.2); }
function powerSound() { [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => bell(f, 0.09, 0.9, k * 0.06)); crackle(0.1, 0.4, 16, 1); }
function superSound() { gmDuck(0.9); choir([146.83, 220, 293.66, 440, 587.33], 0.32, 2.8); boom(0.7, 60); crackle(0.22, 1.2, 70, 2); whoosh(0.6, 1.4, 200, 3000); }
function boltSound() { whoosh(0.2, 0.45, 260, 1300); crackle(0.06, 0.2, 8, 1); }
function overSound() { [587.33, 440, 349.23, 293.66].forEach((f, k) => bell(f, 0.12, 1.6, k * 0.22)); }
// optional ambient music: slow bells and a soft low chord now and then, never a held drone
const MUS = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440, 523.25];
function musicTick() {
  const c = snd.ctx; if (c.currentTime < snd.musT) return;
  snd.musI = Math.max(0, Math.min(MUS.length - 1, snd.musI + [-2, -1, -1, 1, 1, 2, 0][Math.random() * 7 | 0]));
  bell(MUS[snd.musI], 0.14, 3.2, 0, true);
  if (snd.musN++ % 4 === 0) swell([MUS[snd.musI % 5] / 2, MUS[(snd.musI + 2) % 5] / 2], 0.16, 6, true);
  snd.musT = c.currentTime + 1.3 + Math.random() * 1.8;
}
function audioTick(dt, now) {
  if (!snd.ctx) return;
  // how fast the hand swings: the only thing that makes the air layer audible
  const v = Math.hypot(ctl.cx - snd.px, ctl.cy - snd.py) / Math.max(dt, 1e-3) / (worldScale || 1); snd.px = ctl.cx; snd.py = ctl.cy;
  if (Number.isFinite(v)) snd.hv += (Math.min(v, 40) - snd.hv) * (1 - Math.exp(-dt * 8));
  if (now - snd.lastTick < 33) return; snd.lastTick = now;
  if (musOK()) musicTick();
  gmusTick();
  if (!sndOK()) { if (snd.air) snd.air.gain.setTargetAtTime(0, snd.ctx.currentTime, 0.1); return; }
  const t = snd.ctx.currentTime, x = Math.max(0, Math.min(1, (snd.hv - 2) / 10));
  snd.air.gain.setTargetAtTime(0.28 * Math.pow(x, 1.4), t, 0.08);
  snd.airF.frequency.setTargetAtTime(600 + 2600 * x, t, 0.08);
  if (snd.chg) {
    const ch = ctl.charge;
    snd.chg.bp.frequency.setTargetAtTime(300 + 2400 * Math.pow(ch, 1.3), t, 0.08);
    snd.chg.g.gain.setTargetAtTime(0.05 + 0.16 * ch, t, 0.08);
    if (Math.random() < 0.1 + 0.5 * ch) crackle(0.04 + 0.08 * ch, 0.02, 1);
    if (ch > 0.97 && !snd.ready) { snd.ready = true; swell([587.33, 880], 0.07, 0.7); crackle(0.12, 0.3, 18, 1); }
  }
  // quiet fire crackle while a spell is open, a little more when the hand moves
  if (S.magic > 0.01) {
    let p = 0;
    if (modeKey === 'shield' || modeKey === 'sigil') p += (0.05 + 0.4 * x) * (0.3 + 0.7 * S.sparks);
    p += 0.18 * portals.length * (0.3 + 0.7 * S.sparks);
    if (Math.random() < p) crackle(0.05 + 0.05 * x, 0.03, 1 + (Math.random() * 2 | 0));
  }
}
// ---------------------------------------------------------------- magic overlay: original mystic seals, portals, spell bursts and the target game
const fxc = document.createElement('canvas'); fxc.id = 'fx';
const stageEl = $('#stage');
let fx = null, fxPr = 1, fxShaking = false;
const FX = { shake: 0, flash: 0, slow: 0, stop: 0, red: 0, preview: 0, sparks: [] };
function fxInit() { stageEl.appendChild(fxc); fx = fxc.getContext('2d'); fxResize(); ambInit(); }
function fxResize() { if (!fx) return; fxPr = Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 2); fxc.width = Math.round(W * fxPr); fxc.height = Math.round(H * fxPr); }
function rng(s) { s = (s >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
const toSX = x => (W / 2 + x / halfW * W / 2) * fxPr, toSY = y => (H / 2 - y / halfH * H / 2) * fxPr, toSL = l => l / halfW * W / 2 * fxPr;

// 48 invented glyphs: strokes on a 3x3 grid, a dot or a small arc
const GLYPHS = (() => {
  const r = rng(77), P = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], out = [];
  for (let g = 0; g < 48; g++) {
    const s = [], n = 2 + Math.floor(r() * 3); let a = Math.floor(r() * 9);
    for (let k = 0; k < n; k++) { let b = Math.floor(r() * 9); if (b === a) b = (b + 4) % 9; s.push(P[a][0], P[a][1], P[b][0], P[b][1]); a = r() < 0.65 ? b : Math.floor(r() * 9); }
    out.push({ s, dot: r() < 0.45 ? P[Math.floor(r() * 9)] : null, arc: r() < 0.3 ? r() * TAU : -1 });
  }
  return out;
})();
function pathGlyph(c, g, x, y, s, a) {
  const ca = Math.cos(a) * s, sa = Math.sin(a) * s, q = g.s;
  for (let k = 0; k < q.length; k += 4) { c.moveTo(x + q[k] * ca - q[k + 1] * sa, y + q[k] * sa + q[k + 1] * ca); c.lineTo(x + q[k + 2] * ca - q[k + 3] * sa, y + q[k + 2] * sa + q[k + 3] * ca); }
  if (g.dot) { const dx = x + (g.dot[0] * ca - g.dot[1] * sa) * 0.5, dy = y + (g.dot[0] * sa + g.dot[1] * ca) * 0.5; c.moveTo(dx + s * 0.18, dy); c.arc(dx, dy, s * 0.18, 0, TAU); }
  if (g.arc >= 0) { const b = g.arc + a; c.moveTo(x + Math.cos(b) * s * 1.25, y + Math.sin(b) * s * 1.25); c.arc(x, y, s * 1.25, b, b + 2.2); }
}
// a seal is a stack of layers: glyph rings, tick rings, polygons, star polygons, orbits, spokes, broken arcs
const SK = ['glyphs', 'ticks', 'ring2', 'poly', 'star', 'orbs', 'spokes', 'arcs', 'glyphs', 'ticks'];
function makeSigil(sd, rich = 1) {
  const r = rng(sd * 7919 + 13), L = [{ k: 'ring', r: 1, sp: 0, ph: 0 }];
  const n = Math.max(3, Math.round((6 + r() * 3) * rich));
  for (let i = 0; i < n; i++) {
    L.push({ k: i === 0 ? 'glyphs' : i === n - 1 ? 'star' : SK[Math.floor(r() * SK.length)], r: 0.94 - i / n * 0.8, n: [3, 4, 5, 6, 8, 12][Math.floor(r() * 6)],
      m: 10 + Math.floor(r() * 16), sp: (0.1 + r() * 0.4) * (i % 2 ? -1 : 1), g: Math.floor(r() * 48), ph: r() * TAU });
  }
  return L;
}
function pathSigil(c, L, x, y, R, t, spin, rot = 0) {
  for (const l of L) {
    const rr = R * l.r, a0 = l.ph + rot + t * l.sp * spin;
    if (rr < 1) continue;
    switch (l.k) {
      case 'ring': c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU); break;
      case 'ring2': c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU); c.moveTo(x + rr * 0.95, y); c.arc(x, y, rr * 0.95, 0, TAU); break;
      case 'ticks':
        for (let k = 0; k < l.m * 2; k++) { const a = a0 + k * Math.PI / l.m, ln = k % 4 === 0 ? 0.1 : 0.045, ca = Math.cos(a), sa = Math.sin(a); c.moveTo(x + ca * rr, y + sa * rr); c.lineTo(x + ca * rr * (1 - ln), y + sa * rr * (1 - ln)); }
        c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU); break;
      case 'glyphs': {
        const s = Math.min(rr * 0.09, rr * TAU / l.m * 0.3);
        for (let k = 0; k < l.m; k++) { const a = a0 + k * TAU / l.m; pathGlyph(c, GLYPHS[(l.g + k) % 48], x + Math.cos(a) * (rr - s * 1.6), y + Math.sin(a) * (rr - s * 1.6), s, a + Math.PI / 2); }
        c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU);
        const r2 = rr - s * 3.2; if (r2 > 1) { c.moveTo(x + r2, y); c.arc(x, y, r2, 0, TAU); }
        break;
      }
      case 'poly':
        for (let k = 0; k <= l.n; k++) { const a = a0 + k * TAU / l.n; if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        break;
      case 'star': {
        const n = Math.max(5, l.n), st = n === 12 ? 5 : n === 8 ? 3 : 2, g = gcd(n, st);
        for (let s0 = 0; s0 < g; s0++) for (let k = 0; k <= n / g; k++) { const a = a0 + ((s0 + k * st) % n) * TAU / n; if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        break;
      }
      case 'rose': { // girih rosette: an n-point star whose points open into kite petals around an inner polygon
        const n = l.n, ri = rr * 0.6, rc2 = rr * 0.36, P = (a, q) => [x + Math.cos(a) * q, y + Math.sin(a) * q];
        for (let k = 0; k < n; k++) {
          const a = a0 + k * TAU / n, h = Math.PI / n, L0 = P(a - h, ri), T = P(a, rr), R0 = P(a + h, ri), C0 = P(a, rc2), C1 = P(a + 2 * h, rc2);
          c.moveTo(L0[0], L0[1]); c.lineTo(T[0], T[1]); c.lineTo(R0[0], R0[1]); c.lineTo(C0[0], C0[1]); c.lineTo(L0[0], L0[1]); c.moveTo(C0[0], C0[1]); c.lineTo(C1[0], C1[1]);
        }
        break;
      }
      case 'hexa':
        for (const f of [1, 0.88]) for (let s0 = 0; s0 < 2; s0++) for (let k = 0; k <= 3; k++) { const a = a0 + s0 * Math.PI / 3 + k * TAU / 3, px = x + Math.cos(a) * rr * f, py = y + Math.sin(a) * rr * f; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
        break;
      case 'orbs':
        for (let k = 0; k < l.n; k++) { const a = a0 + k * TAU / l.n, ox = x + Math.cos(a) * rr, oy = y + Math.sin(a) * rr, orr = R * 0.045; c.moveTo(ox + orr, oy); c.arc(ox, oy, orr, 0, TAU); }
        break;
      case 'spokes':
        for (let k = 0; k < l.n * 2; k++) { const a = a0 + k * Math.PI / l.n, ca = Math.cos(a), sa = Math.sin(a); c.moveTo(x + ca * rr * 0.55, y + sa * rr * 0.55); c.lineTo(x + ca * rr, y + sa * rr); }
        break;
      case 'arcs':
        for (let k = 0; k < l.n; k++) { const a = a0 + k * TAU / l.n; c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); c.arc(x, y, rr, a, a + TAU / l.n * 0.62); }
        break;
    }
  }
}
// how strong the soft halo around bright lines is: Işıma in Ayar, 0.55 gives the old look
function haloK() { return 0.35 + 1.2 * S.bloom; }
function glowStroke(c, col, alpha, w) {
  c.strokeStyle = col;
  c.globalAlpha = Math.min(1, alpha * 0.22 * haloK()); c.lineWidth = w * 3.2; c.stroke();
  c.globalAlpha = Math.min(1, alpha); c.lineWidth = w; c.stroke();
}
// seal colours: a fiery orange spell of sparks, or the particle colours
function sealCols() { return S.mcol ? [magicCol[0], magicCol[1], '#ffffff'] : ['#ff6a12', '#ffae3a', '#fff1c4']; }
// three passes: a wide ember glow, a burning line and a hot white core that flickers a little
function fireStroke(c, cols, alpha, w) {
  const fl = 0.84 + Math.random() * 0.16;
  c.strokeStyle = cols[0]; c.globalAlpha = Math.min(1, alpha * 0.2 * fl * haloK()); c.lineWidth = w * 4.6; c.stroke();
  c.strokeStyle = cols[1]; c.globalAlpha = Math.min(1, alpha * 0.72 * fl); c.lineWidth = w * 1.7; c.stroke();
  c.strokeStyle = cols[2]; c.globalAlpha = Math.min(1, alpha * 0.9); c.lineWidth = w * 0.7; c.stroke();
}

// The player's rings: an Islamic feel without any real words. Bands of invented, meaningless
// calligraphy-like strokes (nesih-like flowing, kufi-like square), star-lattice and rumi vine bands,
// and girih rosettes. No letters or fonts are used, so no band can ever spell a word.
const HAT_LW = [0.085, 0.075, 0.045, 0.055];
const hatCache = new Map(); let hatKey = '', hatBudget = 2;
// strokes for one band in local units: u along the band, v across it (+ is outward), band height 1
function hatStrokes(st, sd, Cu) {
  const r = rng(sd * 6151 + st * 97 + 3), S = [], F = [];
  const ln = (...p) => { const a = []; for (let i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]); S.push(a); };
  const curve = (f, a, b, n = 14) => { const a2 = []; for (let i = 0; i <= n; i++) { const q = a + (b - a) * i / n; a2.push(f(q)); } S.push(a2); };
  const dia = (u, v, s) => F.push([[u, v + s], [u + s * 0.8, v], [u, v - s], [u - s * 0.8, v]]);
  const ring = (u, v, rr) => curve(q => [u + Math.cos(q) * rr, v + Math.sin(q) * rr], 0, TAU, 16);
  const rose = (u, v, rr) => { ring(u, v, rr * 0.45); for (let k = 0; k < 8; k++) { const q = k * TAU / 8; dia(u + Math.cos(q) * rr, v + Math.sin(q) * rr, rr * 0.22); } };
  let u = 0.3;
  if (st === 0) { // flowing strokes on a baseline, groups split by small rosettes
    const b = -0.12;
    while (u < Cu - 1.2) {
      const n = 2 + Math.floor(r() * 4);
      for (let k = 0; k < n && u < Cu - 1.2; k++) {
        const t = r(); let w;
        if (t < 0.24) { w = 0.3; ln(u, b, u + w, b); curve(q => [u + 0.12 + Math.sin(q * 1.4) * 0.05, b + q * 0.55], 0, 1, 8); curve(q => [u + 0.12 - (1 - Math.cos(q)) * 0.1, 0.43 + Math.sin(q) * 0.07], 0, Math.PI * 1.3, 8); }
        else if (t < 0.42) { w = 0.26; curve(q => [u + q * w, b + Math.sin(q * Math.PI) * 0.15], 0, 1, 8); }
        else if (t < 0.58) { w = 0.6; curve(q => [u + 0.3 - Math.cos(q) * 0.3, b - Math.sin(q) * 0.3], 0, Math.PI, 14); curve(q => [u + 0.6 + q * 0.12, b + q * 0.2], 0, 1, 4); }
        else if (t < 0.72) { w = 0.32; ln(u, b, u + w, b); ring(u + 0.16, b + 0.11, 0.1); }
        else if (t < 0.86) { w = 0.9; curve(q => [u + q * w, b + (1 - Math.cos(q * Math.PI)) * 0.2 + Math.sin(q * TAU) * 0.06], 0, 1, 18); }
        else { w = 0.35 + r() * 0.35; ln(u, b, u + w, b); }
        if (r() < 0.38) { const m = 1 + Math.floor(r() * 3), up = r() < 0.6, vv = up ? 0.3 : -0.4; for (let j = 0; j < m; j++) dia(u + w * 0.5 + (j - (m - 1) / 2) * 0.11, vv + (j === 2 ? 0.1 : 0), 0.045); }
        if (r() < 0.22) ln(u + w * 0.3, 0.36, u + w * 0.3 + 0.13, 0.44);
        u += w;
      }
      u += 0.18; if (r() < 0.3) { rose(u + 0.2, 0.05, 0.16); u += 0.45; } u += 0.15;
    }
  } else if (st === 1) { // square, angular strokes on a straight line
    const b = -0.32;
    while (u < Cu - 1) {
      const n = 3 + Math.floor(r() * 4), u0 = u;
      for (let k = 0; k < n && u < Cu - 1; k++) {
        const t = r(); let w = 0.22;
        if (t < 0.3) { const hh = 0.35 + r() * 0.35; ln(u, b, u, b + hh, u + 0.09, b + hh); }
        else if (t < 0.5) { ln(u, b, u, b + 0.24, u + 0.22, b + 0.24, u + 0.22, b); w = 0.3; }
        else if (t < 0.68) { ln(u, b, u, b + 0.16, u + 0.14, b + 0.16, u + 0.14, b + 0.32, u + 0.28, b + 0.32); w = 0.34; }
        else if (t < 0.84) { ln(u, b, u, b + 0.62, u + 0.22, b + 0.62, u + 0.22, b + 0.4); w = 0.32; }
        else { ln(u, b, u, b + 0.5); ln(u + 0.12, b, u + 0.12, b + 0.5, u + 0.24, b + 0.5); w = 0.28; }
        u += w + 0.06;
      }
      ln(u0, b, u, b); u += 0.35; if (r() < 0.35) { dia(u, 0.05, 0.1); u += 0.3; }
    }
  } else if (st === 2) { // star lattice: crossing lines with small eight-point stars
    const cw = 1.1, n = Math.max(4, Math.round(Cu / cw)), k0 = Cu / n; u = 0;
    ln(0, 0.46, Cu, 0.46); ln(0, -0.46, Cu, -0.46);
    for (let i = 0; i < n; i++) {
      const x = i * k0; ln(x, 0.46, x + k0 / 2, -0.46, x + k0, 0.46); ln(x, -0.46, x + k0 / 2, 0.46, x + k0, -0.46);
      const sx = x + k0 / 4, s = 0.17; for (const cx of [sx, sx + k0 / 2]) { const P = []; for (let j = 0; j <= 8; j++) { const q = j * 3 * TAU / 8; P.push([cx + Math.cos(q) * s, Math.sin(q) * s]); } S.push(P); }
    }
  } else { // rumi vine: a wave with curling tendrils and small leaves
    const per = 1.5, n = Math.max(3, Math.round(Cu / per)), p = Cu / n;
    curve(q => [q, Math.sin(q / p * TAU) * 0.16], 0, Cu, Math.round(Cu * 10));
    for (let i = 0; i < n * 2; i++) {
      const x0 = (i + 0.25) * p / 2 + p / 4, sgn = i % 2 ? -1 : 1, y0 = Math.sin(x0 / p * TAU) * 0.16;
      curve(q => { const rr = 0.24 * (1 - q / (TAU * 1.25)); return [x0 + 0.24 + Math.cos(Math.PI + q * sgn) * rr * 1.1 - 0.02, y0 + sgn * 0.15 + Math.sin(Math.PI + q) * rr * sgn]; }, 0, TAU * 1.15, 18);
      if (r() < 0.5) { const lx = x0 - 0.18, ly = y0 - sgn * 0.2; curve(q => [lx + Math.cos(q) * 0.1, ly + Math.sin(q) * 0.045 * sgn], 0, TAU, 10); }
    }
  }
  return { S, F, used: Math.max(u, 1) };
}
// one band drawn once into its own canvas and cached by style, seed, size and colours
function hatRing(st, sd, fs, sc) {
  const ck = sc.join(); if (ck !== hatKey) { hatCache.clear(); hatKey = ck; }
  const key = st + '|' + sd + '|' + fs; let cv = hatCache.get(key);
  if (cv) return cv;
  if (hatBudget <= 0) return null; hatBudget--;
  const D = isMobile ? 640 : 1024; cv = document.createElement('canvas'); cv.width = cv.height = D;
  const g = cv.getContext('2d'), rc = D / 2 * 0.86, h = fs * rc * 1.15; cv.rc = rc;
  const Cu = TAU * rc / h, o = hatStrokes(st, sd, Cu), k = st >= 2 ? 1 : Cu / (o.used + 0.3);
  const P = (u, v, du = 0, dv = 0) => { const a = -Math.PI / 2 - (u + du) * k * h / rc, rr = rc + (v + dv) * h; return [D / 2 + Math.cos(a) * rr, D / 2 + Math.sin(a) * rr]; };
  const trace = (du, dv) => {
    g.beginPath();
    for (const s of o.S) {
      for (let i = 0; i < s.length; i++) {
        const p = s[i];
        if (!i) { const q = P(p[0], p[1], du, dv); g.moveTo(q[0], q[1]); continue; }
        const pr = s[i - 1], len = Math.hypot((p[0] - pr[0]) * k, p[1] - pr[1]), m = Math.max(1, Math.ceil(len * h / 5));
        for (let j = 1; j <= m; j++) { const q = P(pr[0] + (p[0] - pr[0]) * j / m, pr[1] + (p[1] - pr[1]) * j / m, du, dv); g.lineTo(q[0], q[1]); }
      }
    }
  };
  const fill = () => { g.beginPath(); for (const f of o.F) f.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  const lw = HAT_LW[st] * h, nib = st === 0 ? 0.045 : 0;
  g.shadowColor = sc[0]; g.shadowBlur = h * 0.4; g.strokeStyle = g.fillStyle = sc[1]; g.lineWidth = lw;
  trace(0, 0); g.stroke(); if (nib) { trace(nib, nib); g.stroke(); } fill();
  g.shadowBlur = 0; g.globalAlpha = 0.5; g.strokeStyle = g.fillStyle = sc[2]; g.lineWidth = lw * 0.45;
  trace(0, 0); g.stroke(); fill();
  hatCache.set(key, cv); return cv;
}
function drawSigilText(c, L, x, y, R, t, spin, rot, alpha, sc) {
  if (alpha < 0.004) return;
  for (const l of L) {
    if (l.k !== 'hat') continue;
    const rr = R * l.r; if (rr < 10) continue;
    const cv = hatRing(l.st, l.sd, l.fs, sc); if (!cv) continue;
    const s = rr / cv.rc, d = cv.width * s;
    c.save(); c.globalAlpha = Math.min(1, alpha * (0.9 + Math.random() * 0.1)); c.translate(x, y); c.rotate(l.ph + rot + t * l.sp * spin);
    c.drawImage(cv, -d / 2, -d / 2, d, d); c.restore();
  }
}
// a seal: an outer band of invented strokes, a girih rosette, an inner band or orbs and a small eight-point star
function makeSeal(sd, rich = 1) {
  const r = rng(sd * 104729 + 7), dir = () => (r() < 0.5 ? -1 : 1), A = [0, 1, 3][sd % 3];
  const L = [{ k: 'ring', r: 1, sp: 0, ph: 0 }, { k: 'hat', r: 0.92, st: A, sd: sd % 5, fs: 0.09, sp: (0.18 + r() * 0.25) * dir(), ph: r() * TAU }, { k: 'ring', r: 0.845, sp: 0, ph: 0 },
    { k: r() < 0.5 ? 'ticks' : 'arcs', r: 0.82, m: 24 + Math.floor(r() * 4) * 6, n: 12, sp: (0.2 + r() * 0.3) * dir(), ph: r() * TAU },
    { k: 'rose', r: 0.76, n: [8, 10, 12][Math.floor(r() * 3)], sp: (0.15 + r() * 0.3) * dir(), ph: -Math.PI / 2 }, { k: 'ring', r: 0.44, sp: 0, ph: 0 }];
  if (rich > 1.15) L.push({ k: 'hat', r: 0.335, st: 2, sd: 1, fs: 0.17, sp: (0.5 + r() * 0.4) * dir(), ph: r() * TAU }, { k: 'ring', r: 0.25, sp: 0, ph: 0 });
  else L.push({ k: 'orbs', r: 0.31, n: 8, sp: (0.6 + r() * 0.5) * dir(), ph: r() * TAU });
  L.push({ k: 'star', r: 0.19, n: 8, sp: (0.8 + r() * 0.6) * dir(), ph: -Math.PI / 2 }, { k: 'ring', r: 0.07, sp: 0, ph: 0 });
  return L;
}
// the big mandala between two open hands; the shield seal sits inside it
const MANDALA_L = [
  { k: 'ring', r: 1, sp: 0, ph: 0 }, { k: 'hat', r: 0.935, st: 0, sd: 7, fs: 0.068, sp: 0.18, ph: 0 }, { k: 'ring', r: 0.875, sp: 0, ph: 0 },
  { k: 'ticks', r: 0.865, m: 48, sp: -0.3, ph: 0 }, { k: 'hat', r: 0.8, st: 2, sd: 2, fs: 0.065, sp: -0.24, ph: 0.4 }, { k: 'ring2', r: 0.745, sp: 0, ph: 0 },
  { k: 'orbs', r: 0.665, n: 12, sp: 0.45, ph: 0 }, { k: 'arcs', r: 0.6, n: 12, sp: -0.4, ph: 0 },
  { k: 'hat', r: 0.52, st: 3, sd: 4, fs: 0.09, sp: 0.33, ph: 1.1 }, { k: 'ring', r: 0.465, sp: 0, ph: 0 }
];
const seals = [0, 1, 2].map(k => ({ L: k === 2 ? MANDALA_L : makeSeal(k + 1, 1), a: 0, x: 0, y: 0, t: k * 3, sz: 1, em: 0 }));
// the shield that opens in front of an open hand: a flowing band, a twelve-fold rosette, a square band inside
const SHIELD_L = [
  { k: 'ring', r: 1, sp: 0, ph: 0 }, { k: 'hat', r: 0.925, st: 0, sd: 11, fs: 0.085, sp: 0.32, ph: 0 }, { k: 'ring', r: 0.855, sp: 0, ph: 0 },
  { k: 'ticks', r: 0.84, m: 36, sp: -0.5, ph: 0 }, { k: 'rose', r: 0.79, n: 12, sp: -0.35, ph: -Math.PI / 2 }, { k: 'ring', r: 0.46, sp: 0, ph: 0 },
  { k: 'hat', r: 0.355, st: 1, sd: 3, fs: 0.15, sp: -0.9, ph: 0 }, { k: 'ring', r: 0.27, sp: 0, ph: 0 },
  { k: 'star', r: 0.2, n: 8, sp: 1.2, ph: -Math.PI / 2 }, { k: 'orbs', r: 0.2, n: 8, sp: 1.2, ph: -Math.PI / 2 }, { k: 'ring', r: 0.09, sp: 0, ph: 0 }
];
const SH_R = 0.62; // shield radius as a share of the shape radius, same for particles and overlay
const shield = { a: 0, t: 0, em: 0, tipEm: 0 };
const AMB = [];
function ambInit() {
  AMB.length = 0;
  for (let i = 0; i < 7; i++) AMB.push({ L: makeSeal(40 + i, 1.3), x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, r: 0.22 + Math.random() * 0.45, vx: (Math.random() - 0.5) * 0.012, vy: (Math.random() - 0.5) * 0.012, t: Math.random() * 50 });
}
// sparks: short glowing streaks that cool from white to orange to red
const SPK_MAX = isMobile ? 700 : 1400;
function addSpark(x, y, vx, vy, life, g = 1) { if (FX.sparks.length < SPK_MAX) FX.sparks.push({ x, y, vx, vy, t: 0, life, g, w: (Math.random() - 0.5) * 7 }); }
function emitRing(o, x, y, R, rate, dt, spin = 1) {
  o.em = Math.min(40, (o.em || 0) + dt * rate * S.sparks);
  while (o.em >= 1) {
    o.em--;
    const a = Math.random() * TAU, sp = R * (0.8 + Math.random() * 1.6) + 30 * fxPr;
    addSpark(x + Math.cos(a) * R, y + Math.sin(a) * R, (-Math.sin(a) * spin + Math.cos(a) * 0.35) * sp, (Math.cos(a) * spin + Math.sin(a) * 0.35) * sp, 0.25 + Math.random() * 0.5, 1);
  }
}
// burst of light, shake and sparks for big moments
function fxBurst(x, y, pw = 0.5) {
  if (S.shake) FX.shake = Math.max(FX.shake, 0.2 + pw * 0.55);
  FX.flash = Math.max(FX.flash, 0.12 + 0.35 * pw);
  const sx = toSX(x), sy = toSY(y), n = Math.round((40 + 90 * pw) * Math.max(0.35, S.sparks)), v = Math.min(W, H) * fxPr * (0.6 + pw);
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random() * 0.7); addSpark(sx, sy, Math.cos(a) * s, Math.sin(a) * s, 0.35 + Math.random() * 0.5, 1); }
  buzz(Math.round(15 + 35 * pw));
}
// short vibrations where the phone supports them (Android); iPhone browsers ignore this and stay silent
function buzz(p) { if (S.shake && navigator.vibrate && !document.hidden) { try { navigator.vibrate(p); } catch (e) {} } }

// portals: draw a circle in the air with one finger; inside you see another sky
const portals = [];
let lastPortal = -1e9;
function spawnPortal(x, y, r) {
  if (portals.length >= 5) portals.shift();
  const st = []; for (let k = 0; k < 46; k++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()); st.push(Math.cos(a) * d, Math.sin(a) * d, 0.4 + Math.random() * 1.2); }
  portals.push({ x, y, r: Math.max(0.4 * worldScale, Math.min(2.4 * worldScale, r * 1.1)), t0: time, life: 8, L: makeSeal((Math.random() * 1e6) | 0, 1), em: 0, st, hue: Math.random() < 0.5 ? '#7ab8ff' : '#c08aff', closed: false });
  portalSound(); if (S.shake) FX.shake = Math.max(FX.shake, 0.35); ctl.energy = Math.max(ctl.energy, 1.1); buzz(30);
  signature(x, y, '#9fc8ff');
}
function detectCircle(now) {
  if (now - lastPortal < 1400 || hLen < 20) return;
  let n = 0, sx = 0, sy = 0, idx = hHead;
  for (let k = 0; k < hLen; k++) { const t = hT[idx]; if (now - t > 1100 || t < lastPortal) break; sx += hX[idx]; sy += hY[idx]; n++; idx = (idx - 1 + HIST) % HIST; }
  if (n < 18) return;
  const cx = sx / n, cy = sy / n; let mr = 0, m2 = 0, sweep = 0, pa = null; idx = hHead;
  for (let k = 0; k < n; k++) {
    const dx = hX[idx] - cx, dy = hY[idx] - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    mr += r; m2 += r * r;
    if (pa !== null) { const d = a - pa; sweep += Math.atan2(Math.sin(d), Math.cos(d)); }
    pa = a; idx = (idx - 1 + HIST) % HIST;
  }
  mr /= n; const sd = Math.sqrt(Math.max(0, m2 / n - mr * mr));
  if (mr > 0.3 * worldScale && sd / mr < 0.3 && Math.abs(sweep) > 5.2) { lastPortal = now; spawnPortal(cx, cy, mr); }
}

// ---------------------------------------------------------------- game v8: waves, bosses, power-ups, a super meter and three modes
const GMODES = {
  adv: { name: 'Macera', desc: 'Dalga dalga mühürler gelir, her beşinci dalgada bir boss çıkar. Üç canın var.' },
  time: { name: 'Zamana karşı', desc: '90 saniyede en yüksek skoru yap. Altın mühürler ve kum saatleri süre kazandırır.' },
  surv: { name: 'Hayatta kal', desc: 'Karanlık küreler hiç durmaz ve gittikçe hızlanır. Kalkanınla dayan.' },
  daily: { name: 'Günlük', desc: 'Bugün herkes aynı dalgaları ve aynı bossu görür. Günün ilk denemesi resmidir, her gün oynayıp serini koru.' },
  rune: { name: 'Rün Ustası', desc: 'Mühürler yalnızca üstlerindeki işaret havaya çizilince kırılır. Süre dolmadan çiz.' }
};
const BADGES = [['boss1', 'İlk boss'], ['k10', '10 kombo'], ['k25', '25 kombo'], ['w5', '5. dalga'], ['w10', '10. dalga'],
  ['block20', '20 engelleme'], ['t5000', 'Zamanda 5.000'], ['s120', '2 dakika hayatta'], ['pw5', '5 güçlendirme'], ['super', 'İlk süper güç'], ['rune10', '10 rün kırıldı'], ['bind', 'İlk bağlama'], ['spell5', '5 büyünün hepsi'], ['r3000', 'Rünlerde 3.000']];
const PWR = {
  slow: { n: 'Zaman yavaşladı', c: '#7ab8ff', g: 'Z', d: 6 },
  x2: { n: 'Çift puan', c: '#ffd54a', g: '×2', d: 10 },
  life: { n: '+1 can', c: '#7dffb0', g: '+', d: 0 },
  power: { n: 'Güç arttı', c: '#ff6a3a', g: 'G', d: 8 },
  nova: { n: 'Süpernova', c: '#ffffff', g: 'N', d: 0 },
  mana: { n: 'Mana doldu', c: '#c08aff', g: 'M', d: 0 },
  sand: { n: '+5 saniye', c: '#ffe6a0', g: '⧗', d: 0 }
};
const BOSSES = ['Gölge Mührü', 'Boşluk Bekçisi', 'Kızıl Göz', 'Kadim Çark', 'Yıldız Yiyen'];
const game = { on: false, mode: 'adv', phase: 'off', cd: 0, lastCd: 4, score: 0, best: 0, best0: 0, combo: 0, maxCombo: 0, comboT: -9, wave: 1, level: 1, quota: 0, spawned: 0,
  broke: 0, blocked: 0, lives: 3, lostWave: false, targets: [], bolts: [], pows: [], spawnT: 0.6, pops: [], t: 0, timeLeft: 0, mana: 0, manaTold: false,
  fx: { slow: 0, x2: 0, power: 0 }, boss: null, banner: null, newBadges: [], nPow: 0, paused: false, breakT: 0, lastTick: 99 };
let sheetOpen = false;
function bestOf(m) { try { return +localStorage.getItem('kf-best-' + m) || (m === 'adv' ? +localStorage.getItem('kf-best') || 0 : 0); } catch (e) { return 0; } }
function badgesHave() { try { return JSON.parse(localStorage.getItem('kf-badges') || '[]'); } catch (e) { return []; } }
game.best = bestOf('adv');
const RANKS = [[300, 'Çırak'], [1000, 'Kalfa'], [2500, 'Usta'], [5000, 'Üstat'], [10000, 'Büyücü'], [Infinity, 'Yüce Büyücü']];
function rankOf(s) { return RANKS.find(r => s < r[0])[1]; }
function hideGameOver() { const g = $('#gameOver'); if (g) g.classList.remove('show'); }
function hideGameMenu() { const g = $('#gameStart'); if (g) g.classList.remove('show'); }
function showGameMenu() {
  const g = $('#gameStart'); if (!g) return;
  $('#gmList').innerHTML = Object.keys(GMODES).map(k => `<button data-m="${k}"><b>${GMODES[k].name}</b><span>${GMODES[k].desc}</span><i>En iyi ${bestOf(k).toLocaleString('tr-TR')}</i></button>`).join('');
  const have = badgesHave();
  $('#gmBadges').textContent = `Rozetler ${have.length}/${BADGES.length}` + (have.length ? ': ' + BADGES.filter(b => have.includes(b[0])).map(b => b[1]).join(', ') : '');
  hideGameOver(); g.classList.add('show'); game.phase = 'menu';
}
function gameToggle(on) {
  if (game.phase === 'play' && game.score > game.best0) { try { localStorage.setItem('kf-best-' + game.mode, String(game.score)); } catch (e) {} }
  game.on = on;
  document.body.classList.toggle('game', on); const b = $('#bGame'); if (b) b.classList.toggle('on', on);
  game.targets.length = 0; game.pops.length = 0; game.bolts.length = 0; game.pows.length = 0; game.boss = null; game.banner = null; game.paused = false;
  hideGameOver(); hideGameMenu();
  if (on) showGameMenu();
  else { game.phase = 'off'; msg('Oyun kapandı.', false, 1800); }
}
function gameStart(mode = game.pick || game.mode) {
  game.pick = GMODES[mode] ? mode : 'adv'; game.daily = false; GR = Math.random;
  game.mode = game.pick === 'daily' ? 'adv' : game.pick;
  Object.assign(game, { phase: 'count', cd: 3.2, lastCd: 4, score: 0, combo: 0, maxCombo: 0, comboT: -9, wave: 1, level: 1, quota: 0, spawned: 0, broke: 0, blocked: 0,
    lives: game.mode === 'time' ? 0 : 3, lostWave: false, spawnT: 0.8, t: 0, timeLeft: game.mode === 'time' ? 90 : 0, mana: 0, manaTold: false,
    fx: { slow: 0, x2: 0, power: 0 }, boss: null, banner: null, newBadges: [], nPow: 0, paused: false, breakT: 0, lastTick: 99, runes: 0, inv: 0, recTold: false, autoP: false, tipSeen: {} });
  rune.cd = {}; rune.arrows.length = 0; rune.fx.length = 0;
  if (game.pick === 'daily') dailyStart();
  game.best = game.best0 = bestOf(game.pick);
  game.targets.length = 0; game.pops.length = 0; game.bolts.length = 0; game.pows.length = 0; hideGameOver(); hideGameMenu();
  if (game.daily) banner('Günlük #' + dayNo(), game.dailyOfficial ? 'Bugünün resmi denemesi' : 'Antrenman, resmi skor değişmez'); else banner(GMODES[game.mode].name, game.mode === 'adv' ? 'Mühürleri kır, mor kürelere kalkan tut' : game.mode === 'time' ? '90 saniye' : game.mode === 'rune' ? (camOn ? 'İşareti parmağınla havaya çiz' : 'İşareti ekranda parmağınla çiz') : 'Ne kadar dayanabilirsin?');
}
function banner(txt, sub = '', col = '') { game.banner = { txt, sub, col, t: 0 }; }
function earn(id) {
  const have = badgesHave(); if (have.includes(id)) return;
  have.push(id); try { localStorage.setItem('kf-badges', JSON.stringify(have)); } catch (e) {}
  const b = BADGES.find(x => x[0] === id); if (!b) return;
  game.newBadges.push(b[1]); gamePop(0, -halfH * 0.55, 'Rozet: ' + b[1], '#ffd54a', true);
  [659.25, 783.99, 987.77].forEach((f, k) => bell(f, 0.08, 1.1, k * 0.07));
  const un = PALETTES.find(p => p.need === have.length);
  if (un) { setTimeout(() => gamePop(0, -halfH * 0.7, 'Yeni renk açıldı: ' + un.name, '#fff1c4', true), 900); document.querySelectorAll('#palGrid button').forEach(bt => { const q = PALETTES[+bt.dataset.i]; if (q.need && have.length >= q.need && bt.classList.contains('lock')) { bt.classList.remove('lock'); bt.lastChild.textContent = q.name; } }); }
}
function gameOver() {
  game.phase = 'over'; game.bolts.length = 0;
  const best = Math.max(game.best0, game.score);
  try { localStorage.setItem('kf-best-' + (game.daily ? 'daily' : game.mode), String(best)); } catch (e) {}
  if (game.mode === 'time' && game.score >= 5000) earn('t5000');
  if (game.mode === 'rune' && game.score >= 3000) earn('r3000');
  const g = $('#gameOver');
  if (g) {
    $('#goT').textContent = game.mode === 'time' ? 'Süre doldu' : 'Oyun bitti';
    $('#goScore').textContent = game.score.toLocaleString('tr-TR');
    $('#goRank').textContent = rankOf(game.score) + ' · ' + GMODES[game.mode].name;
    $('#goBest').textContent = game.score > game.best0 ? 'Yeni rekor!' : 'En iyi skor: ' + best.toLocaleString('tr-TR');
    const st = [[game.mode === 'adv' ? 'Dalga' : 'Süre', game.mode === 'adv' ? game.wave : Math.floor(game.t) + ' sn'], ['Kırılan', game.broke], game.mode === 'rune' ? ['Rünle kırılan', game.runes || 0] : ['Engellenen', game.blocked], ['En iyi kombo', game.maxCombo]];
    $('#goStats').innerHTML = st.map(s => `<span><b>${s[1]}</b>${s[0]}</span>`).join('');
    $('#goBadges').textContent = game.newBadges.length ? 'Yeni rozet: ' + game.newBadges.join(', ') : '';
    const sb = $('#goShare'); if (sb) sb.style.display = 'none';
    if (game.daily) dailyOver();
    g.classList.add('show');
  }
  overSound();
}
function loseLife(x, y) {
  game.inv = time + 1.3; game.combo = 0; FX.red = 0.8; fxBurst(x, y, 0.7); lifeSound(); game.lostWave = true; buzz([60, 40, 90]);
  if (game.mode === 'time') { game.timeLeft -= 5; gamePop(x, y, '−5 sn', '#ff5a6a', true); return; }
  game.lives--; gamePop(x, y, 'can kaybı', '#ff5a6a', true);
  if (game.lives <= 0) gameOver();
}
function waveStart(n) {
  game.wave = n; game.level = n; game.spawned = 0; game.lostWave = false; game.breakT = 0;
  if (n === 5) earn('w5'); if (n === 10) earn('w10');
  if (n % 5 === 0) { game.quota = 0; spawnBoss(n); }
  else { game.quota = 6 + 2 * n; banner('Dalga ' + n, n % 5 === 4 ? 'Sıradaki dalgada boss var' : ''); }
}
function waveClear() {
  const bonus = Math.round((50 + (game.lostWave ? 0 : 100)) * game.wave * (game.fx.x2 > 0 ? 2 : 1));
  game.score += bonus; banner('Dalga ' + game.wave + ' tamam', (game.lostWave ? '' : 'Kusursuz! ') + '+' + bonus.toLocaleString('tr-TR'));
  if (game.lives < 3) { game.lives++; gamePop(0, halfH * 0.05, '+1 can', '#7dffb0'); }
  levelSound(); game.breakT = 3.6; FX.flash = Math.max(FX.flash, 0.35);
}
function spawnTarget(Lv, kind) {
  const auto = !kind, r = GR(), surv = game.mode === 'surv', tm = game.mode === 'time';
  if (!kind) {
    const pDark = surv ? Math.min(0.55, 0.3 + 0.03 * Lv) : Lv >= 2 ? Math.min(0.35, 0.12 + 0.03 * Lv) : 0;
    const pArmor = Lv >= 3 ? 0.14 : 0, pSplit = Lv >= 2 ? 0.12 : 0, pSwift = Lv >= 4 ? 0.1 : 0, pGold = tm ? 0.2 : game.broke > 3 ? 0.1 : 0;
    let acc = pDark; kind = r < acc ? 'dark' : r < (acc += pArmor) ? 'armor' : r < (acc += pSplit) ? 'split' : r < (acc += pSwift) ? 'swift' : r < (acc += pGold) ? 'gold' : 'seal';
  }
  const sp = (0.25 + 0.08 * Math.min(Lv, 12)) * worldScale * (kind === 'gold' ? 1.8 : kind === 'swift' ? 3 : kind === 'dark' ? 0.45 : 1), a = GR() * TAU;
  const base = (0.36 + GR() * 0.2) * worldScale;
  const rr = kind === 'gold' ? base * 0.75 : kind === 'swift' ? base * 0.5 : kind === 'dark' ? 0.2 * worldScale : kind === 'split' ? base * 1.15 : base;
  const PB = playBox(); let sx0 = 0, sy0 = 0;
  for (let k = 0; k < 6; k++) {
    sx0 = (GR() * 1.5 - 0.75) * halfW; sy0 = PB.y0 + GR() * (PB.y1 - PB.y0);
    if (Math.hypot(sx0 - ctl.cx, sy0 - ctl.cy) > 1.4 * worldScale + rr && game.targets.every(o => Math.hypot(o.x - sx0, o.y - sy0) > o.r + rr)) break;
  }
  const T = { x: sx0, y: sy0, r: rr, r1: 0.95 * worldScale, hp: kind === 'split' ? 1.4 : 1, age: 0,
    life: kind === 'dark' ? Math.max(4.5, 8.5 - 0.3 * Lv) : kind === 'swift' ? 6 : 15, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kind, armor: kind === 'armor' ? 1 : 0,
    L: makeSigil((GR() * 1e6) | 0, kind === 'split' ? 0.8 : 0.55), hit: 0, wob: 0, ph: GR() * TAU };
  if (auto) runeAssign(T, Lv);
  game.targets.push(T);
  if (game.phase === 'play') { if (kind === 'dark') tip('dark', T.x, T.y - T.r * 2.4, '#d58aff'); else if (kind === 'armor') tip('armor', T.x, T.y - T.r * 2, '#9fd8ff'); }
  return T;
}
function spawnBoss(n) {
  const k = (n / 5 - 1) | 0;
  game.boss = { x: 0, y: halfH * 1.3, r: 1.25 * worldScale, hp: 1, armor: 0, phase: 1, age: 0, atkT: 2.5, wob: 0, hit: 0, n, tough: 1 + 0.45 * k,
    name: BOSSES[k % BOSSES.length], L: makeSigil(900 + k * 7, 1.8), L2: makeSigil(1300 + k * 3, 1.1), shots: 0 };
  banner(game.boss.name, 'Dalga ' + n + ' · boss', '#ff5a6a'); bossSound(); FX.red = 0.4; if (S.shake) FX.shake = Math.max(FX.shake, 0.6);
}
function fireBolt(B, spread) {
  const tx = ctl.cx, ty = ctl.cy;
  for (let s = -spread; s <= spread; s++) {
    const a = Math.atan2(ty - B.y, tx - B.x) + s * 0.35, sp = (1.1 + 0.08 * B.n) * worldScale;
    game.bolts.push({ x: B.x + Math.cos(a) * B.r * 0.6, y: B.y + Math.sin(a) * B.r * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 0.16 * worldScale, hp: 0.5, age: 0, hit: 0 });
  }
  boltSound(); tip('bolt', 0, -halfH * 0.15, '#ff7a9a');
}
function dropPower(x, y, type) {
  if (!type) {
    const tm = game.mode === 'time', pool = tm ? ['sand', 'sand', 'x2', 'power', 'slow', 'nova', 'mana'] : ['slow', 'x2', 'life', 'power', 'nova', 'mana', 'x2', 'power'];
    type = pool[(GR() * pool.length) | 0];
    if (type === 'life' && game.lives >= 5) type = 'x2';
  }
  game.pows.push({ x, y, type, age: 0, life: 9, ph: GR() * TAU }); tip('pow', x, y + 0.7 * worldScale, PWR[type].c);
}
function takePower(P) {
  const d = PWR[P.type]; game.nPow++; if (game.nPow >= 5) earn('pw5'); buzz(20);
  if (d.d) game.fx[P.type] = d.d;
  if (P.type === 'life') game.lives = Math.min(5, game.lives + 1);
  if (P.type === 'sand') game.timeLeft += 5;
  if (P.type === 'mana') game.mana = 1;
  if (P.type === 'nova') { for (const T of game.targets) { T.armor = 0; T.hp -= 0.8; } if (game.boss) { game.boss.armor = 0; game.boss.hp -= 0.06 / game.boss.tough; } fxBurst(P.x, P.y, 1); boom(0.5, 70); }
  gamePop(P.x, P.y + 0.3 * worldScale, d.n, d.c, true); powerSound(); fxBurst(P.x, P.y, 0.35);
}
// short tips the first few times something new shows up, worded for the hand or the touch screen
const TIPS = {
  dark: ['Mor küreye açık elinle kalkan tut', 'Mor küreye iki parmakla kalkan tut'],
  armor: ['Zırhı yumruğunu sıkıp açarak kır', 'Zırhı basılı tutup bırakarak kır'],
  pow: ['Elini simgenin üstüne götür', 'Parmağını simgenin üstüne götür'],
  bolt: ['Atışlara açık elinle kalkan tut', 'Atışları iki parmakla engelle ya da hızlı kes'],
  rune: ['Bu işareti işaret parmağınla havaya çiz', 'Bu işareti ekranda parmağınla çiz'],
  super: ['Süper güç hazır: yumruğunu sık ve aç', 'Süper güç hazır: basılı tut ve bırak']
};
function tip(id, x, y, col = '#ffe0a0') {
  if (!game.tipSeen) game.tipSeen = {}; if (game.tipSeen[id]) return; game.tipSeen[id] = 1;
  let n = {}; try { n = JSON.parse(localStorage.getItem('kf-tips') || '{}') || {}; } catch (e) {}
  if ((n[id] || 0) >= 3) return; n[id] = (n[id] || 0) + 1; try { localStorage.setItem('kf-tips', JSON.stringify(n)); } catch (e) {}
  gamePop(x, y, TIPS[id][camOn ? 0 : 1], col, true, 3.2);
}
// the part of the screen the seals may use: below the score, above the spell bar
function playBox() {
  const h = (fxc && fxc.height) || H * fxPr || 1, wpp = 2 * halfH / h, pr = fxPr || 1;
  const y1 = Math.min(halfH * 0.72, halfH - 92 * pr * wpp), y0 = Math.max(-halfH * 0.72, -halfH + (game.boss ? 132 : 92) * pr * wpp);
  return y1 - y0 > 1.2 * worldScale ? { y0, y1 } : { y0: -0.6 * worldScale, y1: 0.6 * worldScale };
}
function gamePop(x, y, txt, col = '#ffffff', big = false, life = 0) { game.pops.push({ x, y, t: 0, txt, col, big, life }); if (game.pops.length > 24) game.pops.shift(); }
function addMana(v) {
  game.mana = Math.min(1, game.mana + v);
  if (game.mana >= 1 && !game.manaTold) { game.manaTold = true; gamePop(0, -halfH * 0.35, TIPS.super[camOn ? 0 : 1], '#c08aff', true, 2.6); swell([440, 659.25], 0.1, 1); }
}
function superPower(x, y) {
  game.mana = 0; game.manaTold = false; earn('super');
  for (const T of game.targets) { T.armor = 0; T.hp -= 1.6; }
  for (const b of game.bolts) { game.score += 10; addSpark(toSX(b.x), toSY(b.y), 0, 0, 0.4, 0); }
  game.bolts.length = 0;
  if (game.boss) { game.boss.armor = 0; game.boss.hp -= 0.2 / game.boss.tough; game.boss.wob = 1; }
  FX.flash = 1; if (S.shake) FX.shake = 1; FX.slow = Math.max(FX.slow, 0.35); fxBurst(x, y, 1.2);
  banner('Yıldız Fırtınası', '', '#c08aff'); superSound();
}
// a burst (fist release, clap, space) cracks armour and hurts everything near it; with a full mana bar it becomes the super power
function gameNova(x, y, pw = 1) {
  if (!gamePlaying()) return;
  if (game.mana >= 1 && pw >= 0.5) { superPower(x, y); return; }
  const rr = (1.3 + 1.2 * pw) * worldScale;
  for (const T of game.targets) {
    if (Math.hypot(T.x - x, T.y - y) > rr + T.r) continue;
    if (T.runeOnly) { T.wob = 1; continue; }
    if (T.armor > 0) { T.armor = 0; glass(0.3, 900); gamePop(T.x, T.y + T.r, 'zırh kırıldı', '#9fd8ff'); }
    T.hp -= 0.45 * pw;
  }
  const B = game.boss;
  if (B && Math.hypot(B.x - x, B.y - y) < rr + B.r) { if (B.armor > 0) { B.armor = Math.max(0, B.armor - 0.5 * pw); glass(0.3, 700); } else B.hp -= 0.05 * pw / B.tough; B.wob = 1; }
}
function gameTick(dt) {
  if (!game.on) return;
  if (sheetOpen || game.paused) {
    if (game.phase === 'play') {
      game.comboT += dt; for (const k in rune.cd) rune.cd[k] += dt;
      if (game.autoP && !sheetOpen && camOn && performance.now() - lastHandT < 150) { game.paused = false; game.autoP = false; game.inv = time + 1; gamePop(0, 0, 'Devam', '#ffffff', true); }
    }
    return;
  }
  if (game.phase === 'play' && camOn && performance.now() - lastHandT > 1800) { game.paused = true; game.autoP = true; return; }
  if (game.banner) { game.banner.t += dt; if (game.banner.t > 2.6) game.banner = null; }
  if (game.phase === 'count') {
    game.cd -= dt; const n = Math.ceil(game.cd);
    if (n !== game.lastCd) { game.lastCd = n; if (n > 0) bell(440, 0.1, 0.5); }
    if (game.cd <= 0) { game.phase = 'play'; bell(220, 0.22, 2.4); crackle(0.15, 0.6, 30, 1); if (game.mode === 'adv') waveStart(1); }
    return;
  }
  if (game.phase !== 'play') return;
  game.t += dt;
  const fxs = game.fx; for (const k in fxs) if (fxs[k] > 0) fxs[k] = Math.max(0, fxs[k] - dt);
  const sf = fxs.slow > 0 ? 0.4 : 1, dm = fxs.power > 0 ? 2 : 1, adv = game.mode === 'adv';
  const Lv = adv ? game.wave : 1 + Math.floor(game.t / 20); game.level = Lv;
  if (game.mode === 'time') {
    game.timeLeft -= dt;
    const s = Math.ceil(game.timeLeft); if (s <= 5 && s !== game.lastTick && s > 0) { game.lastTick = s; bell(880, 0.08, 0.3); }
    if (game.timeLeft <= 0) { game.timeLeft = 0; gameOver(); return; }
  }
  if (game.mode === 'surv' && game.t >= 120) earn('s120');
  const ts = game.targets;
  // spawning: waves in the adventure, a steady stream in the other modes
  if (adv) {
    if (game.breakT > 0) { game.breakT -= dt; if (game.breakT <= 0) waveStart(game.wave + 1); }
    else if (!game.boss && game.spawned < game.quota) {
      if ((game.spawnT -= dt) <= 0 && ts.length < Math.min(2 + Lv, 7)) { spawnTarget(Lv); game.spawned++; game.spawnT = Math.max(0.45, 1.5 - Lv * 0.08); }
    } else if (!game.boss && !ts.length) waveClear();
  } else if ((game.spawnT -= dt) <= 0 && ts.length < (game.mode === 'rune' ? Math.min(2 + Lv, 6) : Math.min(3 + Lv, game.mode === 'surv' ? 9 : 8))) {
    spawnTarget(Lv); game.spawnT = game.mode === 'rune' ? Math.max(1.1, 2.7 - Lv * 0.12) : Math.max(0.35, (game.mode === 'surv' ? 1.3 : 1.1) - Lv * 0.07);
  }
  // which targets the fast particles are passing through
  const B = game.boss, bl = game.bolts; let fr = 0;
  for (const T of ts) T.hit = 0; for (const b of bl) b.hit = 0; if (B) B.hit = 0;
  if (ts.length || B || bl.length) {
    const n = Math.min(count, 2400), st = Math.max(1, (count / n) | 0), v0 = 2.2 * worldScale;
    for (let k = 0, i = 0; k < n; k++, i += st) {
      const j = i * 3, dz = CAM_Z - pos[j + 2]; if (dz < 1) continue;
      if (Math.abs(vel[j]) + Math.abs(vel[j + 1]) + Math.abs(vel[j + 2]) < v0) continue;
      const q = CAM_Z / dz, sx = pos[j] * q, sy = pos[j + 1] * q;
      for (const T of ts) { const dx = sx - T.x, dy = sy - T.y; if (dx * dx + dy * dy < T.r * T.r) T.hit++; }
      for (const b of bl) { const dx = sx - b.x, dy = sy - b.y; if (dx * dx + dy * dy < b.r * b.r * 2.2) b.hit++; }
      if (B) { const dx = sx - B.x, dy = sy - B.y; if (dx * dx + dy * dy < B.r * B.r) B.hit++; }
    }
    fr = st / Math.max(1, count);
  }
  const shOn = modeKey === 'shield', shR = SH_R * R * ctl.scale, mOn = modeKey === 'sigil', mR = R * ctl.scale * 1.3;
  let hitAny = false; const PBX = playBox();
  for (let m = ts.length - 1; m >= 0; m--) {
    const T = ts[m], tsf = T.bind > 0 ? 0 : sf; if (T.bind > 0) T.bind -= dt; T.age += dt * tsf;
    if (T.kind === 'swift' && tsf) { T.ph += dt * 3 * tsf; T.vy += Math.cos(T.ph) * worldScale * 2.4 * dt; }
    T.x += T.vx * dt * tsf; T.y += T.vy * dt * tsf;
    if (T.wh > 0) { T.wh -= dt; const dx = T.whx - T.x, dy = T.why - T.y, k = Math.min(1, dt * 2.2); T.x += dx * k - dy * dt * 1.8; T.y += dy * k + dx * dt * 1.8; }
    if (Math.abs(T.x) > halfW * 0.85) T.vx = -Math.abs(T.vx) * Math.sign(T.x);
    if (T.y > PBX.y1) T.vy = -Math.abs(T.vy); else if (T.y < PBX.y0) T.vy = Math.abs(T.vy);
    if (T.kind === 'dark') T.r = 0.2 * worldScale + (T.r1 - 0.2 * worldScale) * Math.min(1, T.age / T.life);
    const frac = T.hit * fr;
    T.wob = Math.min(1, frac * 12); if (frac > 0.002) hitAny = true;
    if (T.runeOnly) { /* only the drawn rune breaks it */ }
    else if (T.armor > 0) T.armor -= frac * 3 * dt * dm;
    else T.hp -= frac * (T.kind === 'gold' ? 11 : T.kind === 'dark' ? 9 : T.kind === 'swift' ? 18 : 15) * dt * dm;
    if (!T.runeOnly) for (const P of portals) { if (Math.hypot(T.x - P.x, T.y - P.y) < P.r) { T.armor -= dt * 2; T.hp -= dt * 1.4; } }
    if (mOn && !T.runeOnly && Math.hypot(T.x - ctl.cx, T.y - ctl.cy) < mR) { T.armor -= dt * 1.5; T.hp -= dt * 0.9; }
    if (shOn && !T.runeOnly && Math.hypot(T.x - ctl.cx, T.y - ctl.cy) < shR + T.r * 0.6) {
      if (T.kind === 'dark') { ts.splice(m, 1); breakTarget(T, true); continue; }
      T.hp -= dt * 2.2; T.wob = 1;
    }
    if (T.armor < 0) T.armor = 0;
    if (T.hp <= 0) { ts.splice(m, 1); breakTarget(T, false); }
    else if (T.age > T.life) {
      ts.splice(m, 1);
      if (T.kind === 'dark' || T.runeOnly) { loseLife(T.x, T.y); if (game.phase !== 'play') return; }
      else { game.combo = 0; gamePop(T.x, T.y, 'kaçtı', 'rgba(255,255,255,0.6)'); }
    } else if (T.kind === 'dark' && T.age / T.life > 0.72 && time - snd.warnT > 0.55) { snd.warnT = time; boom(0.1, 60); }
  }
  // boss: drifts at the top, fires dark bolts at your hand, grows a new armour shell at each third of its life
  if (B) {
    const bsf = B.bind > 0 ? 0 : sf; if (B.bind > 0) B.bind -= dt;
    B.age += dt * bsf; B.wob *= Math.exp(-dt * 6);
    const ty = Math.min(halfH * 0.42, PBX.y1 - B.r * 0.35) + Math.sin(B.age * 0.8) * Math.min(0.12 * halfH, 0.3 * worldScale);
    B.x = Math.sin(B.age * 0.45) * halfW * 0.45; B.y += (ty - B.y) * (1 - Math.exp(-dt * 1.5));
    const frac = B.hit * fr; if (frac > 0.002) { hitAny = true; B.wob = Math.max(B.wob, Math.min(1, frac * 10)); }
    if (B.armor > 0) B.armor = Math.max(0, B.armor - frac * 1.1 * dt * dm);
    else B.hp -= frac * 2.6 * dt * dm / B.tough;
    for (const P of portals) if (Math.hypot(B.x - P.x, B.y - P.y) < P.r + B.r) { if (B.armor > 0) B.armor = Math.max(0, B.armor - dt * 0.5); else B.hp -= dt * 0.03 / B.tough; }
    if (mOn && Math.hypot(B.x - ctl.cx, B.y - ctl.cy) < mR + B.r) { if (B.armor > 0) B.armor = Math.max(0, B.armor - dt * 0.4); else B.hp -= dt * 0.025 / B.tough; }
    const ph = B.hp > 0.66 ? 1 : B.hp > 0.33 ? 2 : 3;
    if (ph > B.phase) { B.phase = ph; B.armor = 1; banner(B.name, 'Zırh yenilendi, patlamayla kır', '#9fd8ff'); bossSound(); for (let k = 0; k < ph; k++) spawnTarget(Lv, 'dark').x = B.x + (k - 0.5) * worldScale; }
    if (B.y < halfH * 0.9 && (B.atkT -= dt * bsf) <= 0) {
      B.shots++; B.tel = false; hitstop(0.03); fireBolt(B, B.phase >= 3 ? 1 : 0);
      if (B.phase >= 2 && B.shots % 3 === 0) spawnTarget(Lv, B.phase >= 3 && GR() < 0.5 ? 'swift' : 'dark').x = B.x;
      B.atkT = Math.max(0.9, 2.3 - 0.35 * B.phase - 0.04 * B.n);
    }
    if (B.hp <= 0) bossDown(B);
  }
  // bolts: blocked by the shield, broken by particles, or they cost a life when they reach your hand
  for (let m = bl.length - 1; m >= 0; m--) {
    const b = bl[m], bs = b.bind > 0 ? 0 : sf; if (b.bind > 0) b.bind -= dt; b.age += dt * bs;
    const dx = ctl.cx - b.x, dy = ctl.cy - b.y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(b.vx, b.vy);
    if (bs) { b.vx += (dx / d * sp - b.vx) * dt * 0.8; b.vy += (dy / d * sp - b.vy) * dt * 0.8; }
    b.x += b.vx * dt * bs; b.y += b.vy * dt * bs;
    b.hp -= b.hit * fr * 8 * dt * dm;
    if (shOn && d < shR + b.r) { bl.splice(m, 1); blockBolt(b); continue; }
    if (b.hp <= 0) { bl.splice(m, 1); game.score += 5; fxBurst(b.x, b.y, 0.2); crackle(0.08, 0.1, 6); continue; }
    if (d < 0.42 * worldScale) { bl.splice(m, 1); if (time < game.inv) { fxBurst(b.x, b.y, 0.2); continue; } loseLife(b.x, b.y); if (game.phase !== 'play') return; continue; }
    if (b.age > 7) bl.splice(m, 1);
  }
  // power-ups drift down; move your hand over one to take it
  for (let m = game.pows.length - 1; m >= 0; m--) {
    const P = game.pows[m]; P.age += dt; P.y -= 0.15 * worldScale * dt; P.x += Math.sin(P.age * 1.3 + P.ph) * 0.1 * worldScale * dt;
    if (Math.hypot(P.x - ctl.cx, P.y - ctl.cy) < 0.75 * worldScale) { game.pows.splice(m, 1); takePower(P); continue; }
    if (P.age > P.life) game.pows.splice(m, 1);
  }
  if (game.combo > 0 && time - game.comboT > 2.6) game.combo = 0;
  if (!game.recTold && game.best0 > 0 && game.score > game.best0) { game.recTold = true; gamePop(0, halfH * 0.05, 'Yeni rekor!', '#ffd54a', true, 2); [783.99, 987.77, 1174.66].forEach((f, k) => bell(f, 0.07, 1, k * 0.08)); }
  if (hitAny && time - snd.hitT > 0.09) { snd.hitT = time; crackle(0.06, 0.04, 2); }
}
function mult() { return Math.min(game.combo, 10) * (1 + 0.2 * (game.level - 1)) * (game.fx.x2 > 0 ? 2 : 1); }
function blockBolt(b) {
  if (time - MV.shieldT < 0.35) mvParry(b, 'kusursuz blok');
  game.blocked++; game.combo = time - game.comboT < 2.6 ? game.combo + 1 : 1; game.comboT = time; game.maxCombo = Math.max(game.maxCombo, game.combo);
  if (game.combo === 10) earn('k10'); if (game.combo === 25) earn('k25');
  const pts = Math.round(15 * Math.max(1, mult())); game.score += pts; addMana(0.1);
  gamePop(b.x, b.y, 'engellendi +' + pts, '#d58aff'); glass(0.2, 1400); boom(0.12, 160); fxBurst(b.x, b.y, 0.3);
  if (game.blocked >= 20) earn('block20');
}
function bossDown(B) {
  game.boss = null; buzz([40, 30, 40, 30, 120]);
  const pts = Math.round(1000 * (B.n / 5) * (game.fx.x2 > 0 ? 2 : 1)); game.score += pts; earn('boss1');
  banner(B.name + ' yenildi!', '+' + pts.toLocaleString('tr-TR'), '#ffd54a');
  FX.flash = 1; FX.slow = Math.max(FX.slow, 0.5); if (S.shake) FX.shake = 1; hitstop(0.12); gmDuck(1);
  shock(B.x, B.y, B.r * 3, '#ffd54a', 0.9); shock(B.x, B.y, B.r * 5, '#ff8a2a', 1.3);
  for (let k = 0; k < 4; k++) setTimeout(() => fxBurst(B.x + (Math.random() - 0.5) * B.r, B.y + (Math.random() - 0.5) * B.r, 1), k * 160);
  superSound(); dropPower(B.x - 0.6 * worldScale, B.y); dropPower(B.x + 0.6 * worldScale, B.y, 'life');
  game.bolts.length = 0; game.lives = Math.min(5, game.lives + 1);
}
function breakTarget(T, blocked) {
  game.combo = time - game.comboT < 2.6 ? game.combo + 1 : 1; game.comboT = time; game.maxCombo = Math.max(game.maxCombo, game.combo);
  if (game.combo === 10) earn('k10'); if (game.combo === 25) earn('k25');
  const base = T.runeBroke ? 40 : T.kind === 'gold' ? 30 : T.kind === 'swift' ? 35 : T.kind === 'armor' ? 25 : T.kind === 'split' ? 15 : T.kind === 'dark' ? (blocked ? 30 : 20) : 10;
  const pts = Math.round(base * Math.max(1, mult()));
  game.score += pts; game.broke++; if (blocked) game.blocked++;
  addMana(blocked ? 0.1 : 0.06);
  if (game.score > game.best) game.best = game.score;
  const col = T.kind === 'gold' ? '#ffd54a' : T.kind === 'dark' ? '#d58aff' : T.kind === 'armor' ? '#9fd8ff' : T.kind === 'swift' ? '#7dffb0' : '#ffffff';
  gamePop(T.x, T.y, (blocked ? 'engellendi +' : '+') + pts, col, T.kind === 'gold' || T.kind === 'swift' || blocked);
  if (game.combo === 5 || game.combo === 10 || game.combo === 15 || game.combo === 25) gamePop(T.x, T.y - T.r * 1.6, game.combo + ' kombo!', '#ffae3a', true);
  if (T.kind === 'split') for (let k = 0; k < 2; k++) { const c = spawnTarget(game.level, 'seal'); c.x = T.x + (k ? 1 : -1) * T.r * 0.6; c.y = T.y; c.r = T.r * 0.5; c.vx = (k ? 1 : -1) * 0.9 * worldScale; c.life = 8; }
  if (game.mode === 'time' && T.kind === 'gold') { game.timeLeft += 2; gamePop(T.x, T.y - T.r, '+2 sn', '#ffe6a0'); }
  if (T.kind === 'gold' ? GR() < 0.6 : GR() < 0.1) dropPower(T.x, T.y);
  const rr = T.r * 2.2;
  for (let i = 0; i < count; i++) {
    const j = i * 3, dx = pos[j] - T.x, dy = pos[j + 1] - T.y, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1, q = (10 + PA[i] * 14) * worldScale / d; vel[j] += dx * q; vel[j + 1] += dy * q; vel[j + 2] += (PB[i] - 0.5) * 10 * worldScale; }
  }
  fxBurst(T.x, T.y, T.kind === 'gold' || blocked ? 0.8 : 0.45); FX.slow = Math.max(FX.slow, 0.06);
  shock(T.x, T.y, T.r * 2.4, T.rune ? RUNES[T.rune].c : col, 0.45);
  if (T.kind === 'gold' || T.kind === 'swift' || blocked) hitstop(0.045);
  if (T.kind === 'dark') { boom(0.3, 70); crackle(0.18, 0.5, 30, 2); }
  else glass(0.22, T.kind === 'gold' ? 2400 : T.kind === 'swift' ? 3000 : 1800);
  chime(Math.min(12, game.combo - 1 + (T.kind === 'gold' ? 3 : 0)), 0.22);
}

function fxDraw(dt, now) {
  if (!fx) return;
  const c = fx, w = fxc.width, h = fxc.height, m = S.magic, lw = Math.max(1, 1.15 * fxPr), sc = sealCols();
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h);
  FX.shake *= Math.exp(-dt * 7);
  FX.shake = Math.min(1, FX.shake);
  if (S.shake && FX.shake > 0.02) { const a = FX.shake * FX.shake * Math.min(W, H) * 0.03; stageEl.style.transform = `translate(${((Math.random() - 0.5) * a).toFixed(1)}px,${((Math.random() - 0.5) * a).toFixed(1)}px) scale(1.03)`; fxShaking = true; }
  else if (fxShaking) { stageEl.style.transform = ''; fxShaking = false; }
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round'; hatBudget = 2;
  // faint seals drifting in deep space
  if (m > 0.01 && S.space > 0.01) {
    c.beginPath();
    const na = Math.min(AMB.length, Math.round(2 + 5 * m));
    for (let i = 0; i < na; i++) {
      const A = AMB[i]; A.x += A.vx * dt; A.y += A.vy * dt; A.t += dt;
      if (A.x > 1.4) A.x = -1.4; if (A.x < -1.4) A.x = 1.4; if (A.y > 1.4) A.y = -1.4; if (A.y < -1.4) A.y = 1.4;
      pathSigil(c, A.L, (0.5 + A.x * 0.5) * w, (0.5 + A.y * 0.5) * h, A.r * Math.min(w, h), A.t, 0.35);
    }
    glowStroke(c, S.mcol ? magicCol[1] : '#ff9a3a', 0.07 * m * (0.4 + 0.6 * S.space), lw);
    for (let i = 0; i < na; i++) { const A = AMB[i]; drawSigilText(c, A.L, (0.5 + A.x * 0.5) * w, (0.5 + A.y * 0.5) * h, A.r * Math.min(w, h), A.t, 0.35, 0, 0.11 * m * (0.4 + 0.6 * S.space), sc); }
  }
  // the open hand's shield (also shown while you tune the magic settings)
  const shT = (modeKey === 'shield' || now < FX.preview) && m > 0.01 ? 1 : 0;
  shield.a += (shT - shield.a) * (1 - Math.exp(-dt * (shT ? 7 : 4)));
  if (shield.a > 0.01) {
    shield.t += dt * (1 + ctl.energy * 1.2);
    const x = toSX(ctl.cx), y = toSY(ctl.cy), Rr = toSL(SH_R * R * ctl.scale) * (0.6 + 0.4 * shield.a), rot = -ctl.shAng;
    const g = c.createRadialGradient(x, y, 0, x, y, Rr); g.addColorStop(0, sc[1]); g.addColorStop(0.7, sc[0]); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.07 * m * shield.a; c.fillStyle = g; c.beginPath(); c.arc(x, y, Rr, 0, TAU); c.fill();
    c.beginPath(); pathSigil(c, SHIELD_L, x, y, Rr, shield.t, 1, rot);
    fireStroke(c, sc, 0.9 * m * shield.a, lw);
    drawSigilText(c, SHIELD_L, x, y, Rr, shield.t, 1, rot, 0.9 * m * shield.a, sc);
    if (shield.a > 0.5) emitRing(shield, x, y, Rr, 120 * m, dt, 1);
  }
  // a seal around each hand (or the touch point); an open hand shows its shield instead
  const list = [];
  if (camOn) for (let k = 0; k < 2; k++) { const hh = hands[k]; list.push({ on: hh.present, x: hh.x, y: hh.y, g: hh.g, s: size0 ? Math.max(0.5, Math.min(2.2, hh.size / size0)) : 1, hh }); }
  else list.push({ on: touch.active || now < kb.until, x: ctl.cx, y: ctl.cy, g: modeKey === 'fist' ? 'fist' : modeKey, s: 1 });
  for (let k = 0; k < 2; k++) {
    const sl = seals[k], q = list[k] || { on: false }, hideForShield = modeKey === 'shield', tgt = q.on && m > 0.01 && !hideForShield ? 1 : 0;
    sl.a += (tgt - sl.a) * (1 - Math.exp(-dt * (tgt ? 5 : 3)));
    if (q.on) { sl.x = q.x; sl.y = q.y; }
    // sparks rising from the fingertips of an open hand
    if (q.on && q.hh && q.g === 'palm' && m > 0.01) {
      const tp = q.hh.tips; q.hh.tipEm = Math.min(20, (q.hh.tipEm || 0) + dt * 60 * S.sparks);
      while (q.hh.tipEm >= 1) { q.hh.tipEm--; const f = (Math.random() * 5) | 0; addSpark(toSX(tp[f * 2]), toSY(tp[f * 2 + 1]), (Math.random() - 0.5) * 60 * fxPr, -(40 + Math.random() * 90) * fxPr, 0.3 + Math.random() * 0.4, 0.15); }
    }
    if (sl.a < 0.01) continue;
    const fist = q.g === 'fist', open = q.g === 'palm' || q.g === 'sigil';
    const szT = (fist ? 0.42 - 0.12 * ctl.charge : open ? 1.15 : 0.8) * (q.s || 1);
    sl.sz += (szT - sl.sz) * (1 - Math.exp(-dt * 6));
    sl.t += dt * (fist ? 3 + 6 * ctl.charge : 1 + ctl.energy * 1.5);
    const x = toSX(sl.x), y = toSY(sl.y), Rr = toSL(0.95 * worldScale * sl.sz);
    c.beginPath(); pathSigil(c, sl.L, x, y, Rr, sl.t, 1);
    fireStroke(c, sc, 0.5 * m * sl.a * (fist ? 0.8 + 0.7 * ctl.charge : 1), lw * 0.9);
    drawSigilText(c, sl.L, x, y, Rr, sl.t, 1, 0, 0.6 * m * sl.a, sc);
    if (fist && ctl.charge > 0.05) {
      c.beginPath(); c.arc(x, y, Rr * 1.14, -Math.PI / 2, -Math.PI / 2 + TAU * ctl.charge); fireStroke(c, sc, 0.9 * sl.a, lw * 1.5);
      // energy pulled in from all around while the fist charges
      sl.em = Math.min(20, sl.em + dt * 50 * (0.3 + ctl.charge) * S.sparks);
      while (sl.em >= 1) { sl.em--; const a = Math.random() * TAU, d = Rr * (2.2 + Math.random()); addSpark(x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 3.2, -Math.sin(a) * d * 3.2, 0.28, 0); }
    }
  }
  // the big mandala between two open hands
  {
    const sl = seals[2], tgt = modeKey === 'sigil' && m > 0.01 ? 1 : 0;
    sl.a += (tgt - sl.a) * (1 - Math.exp(-dt * (tgt ? 4 : 3)));
    if (sl.a > 0.01) {
      sl.t += dt * (1 + ctl.energy * 2);
      const x = toSX(ctl.cx), y = toSY(ctl.cy), Rr = toSL(R * ctl.scale * 1.3);
      c.beginPath(); pathSigil(c, sl.L, x, y, Rr, sl.t, 1);
      fireStroke(c, sc, 0.75 * m * sl.a, lw * 1.05);
      drawSigilText(c, sl.L, x, y, Rr, sl.t, 1, 0, 0.8 * m * sl.a, sc);
      c.beginPath(); pathSigil(c, SHIELD_L, x, y, Rr * 0.42, -sl.t * 1.3, 1);
      fireStroke(c, sc, 0.6 * m * sl.a, lw * 0.9);
      drawSigilText(c, SHIELD_L, x, y, Rr * 0.42, -sl.t * 1.3, 1, 0, 0.65 * m * sl.a, sc);
      if (sl.a > 0.5) emitRing(sl, x, y, Rr, 170 * m, dt, -1);
    }
  }
  // portals
  for (let i = portals.length - 1; i >= 0; i--) {
    const P = portals[i], age = time - P.t0;
    if (age > P.life) { portals.splice(i, 1); continue; }
    if (!P.closed && P.life - age < 0.6) { P.closed = true; portalClose(); }
    const o = Math.min(1, age / 0.5), op = 1 - Math.pow(1 - o, 3) * (1 - o) + Math.sin(o * Math.PI) * 0.12, cl = Math.min(1, (P.life - age) / 0.6);
    const x = toSX(P.x), y = toSY(P.y), Rr = toSL(P.r) * op * cl;
    if (Rr < 2) continue;
    c.globalCompositeOperation = 'source-over';
    const g = c.createRadialGradient(x, y, 0, x, y, Rr); g.addColorStop(0, 'rgba(4,3,14,0.78)'); g.addColorStop(0.85, 'rgba(8,5,22,0.6)'); g.addColorStop(1, 'rgba(8,5,22,0)');
    c.globalAlpha = cl; c.fillStyle = g; c.beginPath(); c.arc(x, y, Rr, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter';
    // the other sky seen through the portal
    c.fillStyle = P.hue; c.globalAlpha = 0.75 * cl; c.beginPath();
    const ra = age * 0.25, ca = Math.cos(ra), sa = Math.sin(ra);
    for (let k = 0; k < P.st.length; k += 3) { const px = (P.st[k] * ca - P.st[k + 1] * sa) * Rr * 0.9, py = (P.st[k] * sa + P.st[k + 1] * ca) * Rr * 0.9, s = P.st[k + 2] * fxPr; c.moveTo(x + px + s, y + py); c.arc(x + px, y + py, s, 0, TAU); }
    c.fill();
    c.beginPath(); pathSigil(c, P.L, x, y, Rr * 0.82, age, 1.2); glowStroke(c, sc[1], 0.3 * cl, lw);
    drawSigilText(c, P.L, x, y, Rr * 0.82, age, 1.2, 0, 0.45 * cl, sc);
    c.beginPath();
    for (let k = 0; k < 160; k++) {
      const a = k / 160 * TAU + age * 2.6 + Math.random() * 0.05, r0 = Rr * (0.96 + Math.random() * 0.08), ln = Rr * (0.03 + Math.random() * 0.15), cA = Math.cos(a), sA = Math.sin(a);
      c.moveTo(x + cA * r0, y + sA * r0); c.lineTo(x + cA * r0 - sA * ln + cA * ln * 0.25, y + sA * r0 + cA * ln + sA * ln * 0.25);
    }
    fireStroke(c, sc, cl, lw * 1.1);
    emitRing(P, x, y, Rr, 130 * cl, dt, 1);
  }
  // flying sparks, drawn in three heat colours
  if (FX.sparks.length) {
    const p0 = new Path2D(), p1 = new Path2D(), p2 = new Path2D();
    for (let i = FX.sparks.length - 1; i >= 0; i--) {
      const s = FX.sparks[i]; s.t += dt;
      if (s.t > s.life) { FX.sparks[i] = FX.sparks[FX.sparks.length - 1]; FX.sparks.pop(); continue; }
      const d = Math.exp(-dt * 2.5), ca = Math.cos(s.w * dt), sa = Math.sin(s.w * dt), ox = s.vx; s.vx = (ox * ca - s.vy * sa) * d; s.vy = (ox * sa + s.vy * ca) * d + 260 * fxPr * dt * s.g; s.x += s.vx * dt; s.y += s.vy * dt;
      const u = s.t / s.life, p = u < 0.3 ? p0 : u < 0.65 ? p1 : p2;
      p.moveTo(s.x, s.y); p.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
    }
    c.lineWidth = lw * 1.2;
    c.globalAlpha = 0.95; c.strokeStyle = sc[2]; c.stroke(p0);
    c.globalAlpha = 0.85; c.strokeStyle = sc[1]; c.stroke(p1);
    c.globalAlpha = 0.6; c.strokeStyle = sc[0]; c.stroke(p2);
  }
  // game: targets, boss, bolts, power-ups, score pops and the HUD
  if (game.on && game.phase !== 'menu' && game.phase !== 'off') {
    for (const T of game.targets) {
      const fade = Math.min(1, T.age / 0.4) * (T.kind !== 'dark' && T.age > T.life - 0.6 ? Math.max(0, (T.life - T.age) / 0.6) : 1);
      const Rr = toSL(T.r) * fade; if (Rr < 2) continue;
      const jx = (Math.random() - 0.5) * T.wob * Rr * 0.15, jy = (Math.random() - 0.5) * T.wob * Rr * 0.15, x = toSX(T.x) + jx, y = toSY(T.y) + jy;
      if (T.kind === 'dark') {
        const u = T.age / T.life, warn = u > 0.72 ? 0.5 + 0.5 * Math.sin(time * 18) : 0;
        c.globalCompositeOperation = 'source-over';
        const g = c.createRadialGradient(x, y, 0, x, y, Rr); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.7, 'rgba(30,0,40,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(x, y, Rr, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter';
        c.beginPath(); pathSigil(c, T.L, x, y, Rr, -time * 0.9, 1.5 + T.wob * 4); glowStroke(c, '#b84aff', 0.8, lw);
        c.beginPath(); c.arc(x, y, Rr * 1.08, 0, TAU); glowStroke(c, warn ? '#ff3a4a' : '#7a2aff', 0.5 + 0.5 * warn, lw * (1.2 + warn));
        c.beginPath(); c.arc(x, y, Rr * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, T.hp)); glowStroke(c, '#ffffff', 0.5, lw * 1.3);
        continue;
      }
      const col = T.kind === 'gold' ? '#ffd54a' : T.kind === 'swift' ? '#7dffb0' : sc[1];
      const g = c.createRadialGradient(x, y, 0, x, y, Rr); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.25 + 0.3 * T.wob; c.fillStyle = g; c.beginPath(); c.arc(x, y, Rr, 0, TAU); c.fill();
      if (T.kind === 'swift') { c.beginPath(); c.moveTo(x, y); c.lineTo(x - toSL(T.vx) * 0.25, y + toSL(T.vy) * 0.25); glowStroke(c, '#7dffb0', 0.5, lw * 3); }
      const fc = T.kind === 'gold' ? ['#ffb000', '#ffd54a', '#fff6d0'] : T.kind === 'swift' ? ['#00c870', '#7dffb0', '#eafff2'] : sc;
      c.beginPath(); pathSigil(c, T.L, x, y, Rr, time * 0.6 + T.age, 1.5 + T.wob * 5); fireStroke(c, fc, 0.85, lw * 0.9);
      if (T.kind === 'split') { c.beginPath(); c.moveTo(x, y - Rr * 0.9); c.lineTo(x, y + Rr * 0.9); c.moveTo(x + Rr * 0.95, y); c.arc(x, y, Rr * 0.95, 0, TAU); fireStroke(c, fc, 0.7, lw); }
      if (T.armor > 0) {
        c.beginPath();
        for (let k = 0; k <= 6; k++) { const a = k * TAU / 6 + time * 0.4, px = x + Math.cos(a) * Rr * 1.18, py = y + Math.sin(a) * Rr * 1.18; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
        glowStroke(c, '#9fd8ff', 0.5 + 0.5 * T.armor, lw * 2.2);
      }
      c.beginPath(); c.arc(x, y, Rr * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, T.hp / (T.kind === 'split' ? 1.4 : 1))); glowStroke(c, '#ffffff', 0.55, lw * 1.4);
    }
    const B = game.boss;
    if (B) {
      const Rr = toSL(B.r), jx = (Math.random() - 0.5) * B.wob * Rr * 0.06, x = toSX(B.x) + jx, y = toSY(B.y);
      c.globalCompositeOperation = 'source-over';
      const g = c.createRadialGradient(x, y, 0, x, y, Rr * 1.1); g.addColorStop(0, 'rgba(0,0,0,0.92)'); g.addColorStop(0.75, 'rgba(40,0,20,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(x, y, Rr * 1.1, 0, TAU); c.fill();
      c.globalCompositeOperation = 'lighter';
      const bc = ['#b0002a', '#ff3a5a', '#ffd0d8'];
      c.beginPath(); pathSigil(c, B.L, x, y, Rr, B.age * (0.6 + 0.3 * B.phase), 1 + B.wob * 3); fireStroke(c, bc, 0.9, lw * 1.1);
      c.beginPath(); pathSigil(c, B.L2, x, y, Rr * 0.55, -B.age * 1.2 * B.phase, 1); fireStroke(c, bc, 0.75, lw);
      // the eye in the middle watches your hand
      const ea = Math.atan2(-(toSY(ctl.cy) - y), toSX(ctl.cx) - x), ex = x + Math.cos(ea) * Rr * 0.08, ey = y - Math.sin(ea) * Rr * 0.08;
      c.beginPath(); c.ellipse(ex, ey, Rr * 0.05, Rr * 0.13, 0, 0, TAU); glowStroke(c, '#ffe0a0', 0.95, lw * 1.6);
      if (B.armor > 0) {
        c.beginPath();
        for (let k = 0; k <= 8; k++) { const a = k * TAU / 8 + time * 0.3, px = x + Math.cos(a) * Rr * 1.12, py = y + Math.sin(a) * Rr * 1.12; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
        glowStroke(c, '#9fd8ff', 0.4 + 0.6 * B.armor, lw * 2.6);
      }
    }
    for (const b of game.bolts) {
      const x = toSX(b.x), y = toSY(b.y), Rr = toSL(b.r);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - toSL(b.vx) * 0.22, y + toSL(b.vy) * 0.22); glowStroke(c, '#ff3a6a', 0.7, lw * 3);
      c.beginPath(); c.arc(x, y, Rr, 0, TAU); glowStroke(c, '#ff7a9a', 0.95, lw * 2);
      c.beginPath(); c.arc(x, y, Rr * 0.45, 0, TAU); glowStroke(c, '#ffffff', 0.8, lw * 1.5);
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const font = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
    for (const P of game.pows) {
      const d = PWR[P.type], x = toSX(P.x), y = toSY(P.y), Rr = 22 * fxPr * (1 + 0.08 * Math.sin(P.age * 5)), fl = P.life - P.age < 2 ? 0.5 + 0.5 * Math.sin(P.age * 20) : 1;
      c.globalCompositeOperation = 'lighter';
      c.beginPath(); c.arc(x, y, Rr, 0, TAU); glowStroke(c, d.c, 0.9 * fl, lw * 2);
      c.beginPath(); c.arc(x, y, Rr * 1.35, P.age * 2, P.age * 2 + 4); glowStroke(c, d.c, 0.5 * fl, lw);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = fl; c.fillStyle = d.c; c.font = `800 ${Math.round(17 * fxPr)}px ${font}`; c.fillText(d.g, x, y + fxPr);
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = game.pops.length - 1; i >= 0; i--) {
      const p = game.pops[i], pl = p.life || 1.3; p.t += dt; if (p.t > pl) { game.pops.splice(i, 1); continue; }
      const px = Math.max(90 * fxPr, Math.min(w - 90 * fxPr, toSX(p.x))), py = toSY(p.y) - p.t * (p.life ? 14 : 46) * fxPr;
      c.globalAlpha = Math.min(1, (pl - p.t) * 2, p.t * 8 + 0.3); c.font = `800 ${Math.round((p.big ? 22 : 17) * fxPr)}px ${font}`;
      c.lineWidth = 4 * fxPr; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.strokeText(p.txt, px, py);
      c.fillStyle = p.col; c.fillText(p.txt, px, py);
    }
    const top = 44 * fxPr, cx0 = w / 2;
    c.globalAlpha = 0.95; c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(28 * fxPr)}px ${font}`; c.fillText(game.score.toLocaleString('tr-TR'), cx0, top);
    c.globalAlpha = 0.62; c.font = `600 ${Math.round(12 * fxPr)}px ${font}`;
    const left = Math.max(0, game.quota - game.spawned) + game.targets.length;
    const sub = game.mode === 'adv' ? (game.boss ? `dalga ${game.wave} · boss` : game.breakT > 0 ? `dalga ${game.wave} tamam` : `dalga ${game.wave} · ${left} mühür`) : game.mode === 'surv' ? `${Math.floor(game.t / 60)}:${String(Math.floor(game.t % 60)).padStart(2, '0')} · seviye ${game.level}` : `seviye ${game.level}`;
    c.fillText(`${sub} · en iyi ${Math.max(game.best, game.score).toLocaleString('tr-TR')}`, cx0, top + 23 * fxPr);
    const sideY = top - 6 * fxPr, lx0 = Math.max(26 * fxPr, w * 0.045), rx1 = w - Math.max(26 * fxPr, w * 0.045);
    if (game.mode === 'time') {
      const tl = Math.max(0, Math.ceil(game.timeLeft)), low = tl <= 10;
      c.textAlign = 'left'; c.globalAlpha = 1; c.fillStyle = low ? '#ff6a7a' : sc[2];
      c.font = `800 ${Math.round((low ? 24 + 3 * Math.max(0, Math.sin(time * 9)) : 21) * fxPr)}px ${font}`; c.fillText(tl + ' sn', lx0, sideY + 2 * fxPr);
    } else {
      c.globalCompositeOperation = 'lighter';
      const nl = Math.max(3, game.lives), bl2 = time < (game.inv || 0) ? (Math.sin(time * 30) > 0 ? 1 : 0.25) : 1;
      for (let k = 0; k < nl; k++) {
        const lx = lx0 + 8 * fxPr + k * 22 * fxPr, on = k < game.lives;
        c.beginPath(); c.arc(lx, sideY, 6.5 * fxPr, 0, TAU); c.moveTo(lx + 3 * fxPr, sideY); c.arc(lx, sideY, 3 * fxPr, 0, TAU);
        if (on) fireStroke(c, sc, 0.95 * bl2, lw); else glowStroke(c, '#ffffff', 0.18, lw);
      }
    }
    // mana bar on the right, the power-ups that are running under it
    const bw = Math.min(120 * fxPr, w * 0.24), bh = 5 * fxPr, full = game.mana >= 1, mx = rx1 - bw;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.25; c.fillStyle = '#ffffff'; c.fillRect(mx, sideY - bh / 2, bw, bh);
    c.globalAlpha = full ? 0.75 + 0.25 * Math.sin(time * 8) : 0.9; c.fillStyle = full ? '#e0b0ff' : '#a070ff'; c.fillRect(mx, sideY - bh / 2, bw * game.mana, bh);
    c.textAlign = 'right'; c.globalAlpha = full ? 0.95 : 0.55; c.fillStyle = full ? '#e0b0ff' : '#c9b8e8'; c.font = `700 ${Math.round(11 * fxPr)}px ${font}`;
    c.fillText(full ? 'süper güç hazır' : 'mana', rx1, sideY + 13 * fxPr);
    c.textAlign = 'center';
    const act = Object.keys(game.fx).filter(k => game.fx[k] > 0);
    act.forEach((k, n) => {
      const d = PWR[k], ax = rx1 - 11 * fxPr - n * 30 * fxPr, ay = sideY + 36 * fxPr;
      c.globalAlpha = 0.9; c.fillStyle = d.c; c.font = `800 ${Math.round(12 * fxPr)}px ${font}`; c.fillText(d.g, ax, ay);
      c.globalCompositeOperation = 'lighter'; c.beginPath(); c.arc(ax, ay, 11 * fxPr, -Math.PI / 2, -Math.PI / 2 + TAU * game.fx[k] / d.d); glowStroke(c, d.c, 0.8, lw); c.globalCompositeOperation = 'source-over';
    });
    let yy = top + 48 * fxPr;
    if (game.combo > 1 && time - game.comboT < 2.6) {
      const mm = mult();
      c.globalAlpha = 0.95; c.fillStyle = sc[1]; c.font = `800 ${Math.round(16 * fxPr)}px ${font}`; c.fillText(`${game.combo} kombo · ×${mm % 1 ? mm.toFixed(1) : mm}`, cx0, yy);
      c.globalAlpha = 0.5; c.fillRect(cx0 - 40 * fxPr, yy + 11 * fxPr, 80 * fxPr * Math.max(0, 1 - (time - game.comboT) / 2.6), 2 * fxPr);
    }
    if (B) {
      const by = h - 104 * fxPr, bw2 = Math.min(w * 0.6, 420 * fxPr);
      c.globalAlpha = 0.9; c.fillStyle = '#ffd0d8'; c.font = `700 ${Math.round(13 * fxPr)}px ${font}`; c.fillText(B.name, cx0, by - 14 * fxPr);
      c.globalAlpha = 0.3; c.fillStyle = '#ffffff'; c.fillRect(cx0 - bw2 / 2, by - 4 * fxPr, bw2, 8 * fxPr);
      c.globalAlpha = 0.95; c.fillStyle = '#ff3a5a'; c.fillRect(cx0 - bw2 / 2, by - 4 * fxPr, bw2 * Math.max(0, B.hp), 8 * fxPr);
      if (B.armor > 0) { c.fillStyle = '#9fd8ff'; c.globalAlpha = 0.8; c.fillRect(cx0 - bw2 / 2, by + 6 * fxPr, bw2 * B.armor, 3 * fxPr); }
      c.globalAlpha = 0.4; c.fillStyle = '#ffffff'; for (const q of [1 / 3, 2 / 3]) c.fillRect(cx0 - bw2 / 2 + bw2 * q - fxPr, by - 4 * fxPr, 2 * fxPr, 8 * fxPr);
    }
    if (game.banner) {
      const bn = game.banner, a = Math.min(1, bn.t * 4) * Math.min(1, (2.6 - bn.t) * 2), s = 1 + 0.15 * Math.max(0, 1 - bn.t * 3);
      c.globalAlpha = Math.max(0, a); c.fillStyle = bn.col || sc[2]; c.font = `800 ${Math.round(38 * s * fxPr)}px ${font}`; c.fillText(bn.txt, cx0, h * 0.4);
      if (bn.sub) { c.globalAlpha = Math.max(0, a) * 0.85; c.fillStyle = '#ffffff'; c.font = `600 ${Math.round(16 * fxPr)}px ${font}`; c.fillText(bn.sub, cx0, h * 0.4 + 34 * fxPr); }
    }
    if (game.phase === 'count') {
      const nn = Math.ceil(game.cd), fr = game.cd - Math.floor(game.cd);
      c.globalAlpha = Math.min(1, fr * 2); c.fillStyle = sc[2]; c.font = `800 ${Math.round((70 + 30 * fr) * fxPr)}px ${font}`;
      c.fillText(nn > 0 ? String(nn) : '', cx0, h / 2 + 40 * fxPr);
    }
    if ((sheetOpen || game.paused) && game.phase === 'play') {
      c.globalAlpha = 0.35; c.fillStyle = '#000000'; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.95; c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(24 * fxPr)}px ${font}`; c.fillText(game.autoP ? 'Elini göremiyorum' : 'Duraklatıldı', cx0, h / 2);
      c.globalAlpha = 0.75; c.font = `600 ${Math.round(14 * fxPr)}px ${font}`;
      c.fillText(sheetOpen ? 'Menüyü kapatınca sürer' : game.autoP ? 'Elini kameraya göster, oyun kendiliğinden sürer' : 'Devam etmek için ekrana dokun ya da Esc', cx0, h / 2 + 30 * fxPr);
    }
    c.globalCompositeOperation = 'lighter';
  }
  arcanaDraw(dt, now);
  // flash (white for power, red when a life is lost)
  if (FX.flash > 0.01) {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = Math.min(1, FX.flash) * (RM ? 0.14 : 0.3); c.fillStyle = g; c.fillRect(0, 0, w, h);
    FX.flash *= Math.exp(-dt * 5);
  }
  if (FX.red > 0.01) {
    c.globalCompositeOperation = 'source-over';
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, 'rgba(255,20,50,0.9)');
    c.globalAlpha = FX.red * 0.5; c.fillStyle = g; c.fillRect(0, 0, w, h);
    FX.red *= Math.exp(-dt * 3);
  }
  if (game.on && game.phase === 'play' && game.mode !== 'time' && game.lives === 1 && !game.paused) {
    c.globalCompositeOperation = 'source-over';
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, 'rgba(255,20,50,0.9)');
    c.globalAlpha = 0.1 + 0.08 * Math.max(0, Math.sin(time * 5.5)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- arcana v9: runes drawn in the air, five spells, finger slashes, hitstop, shock rings and the game's own drum music
const RUNES = {
  v: { n: 'Bağ Halkaları', d: 'V çiz: her şey birkaç saniye donar', c: '#ff4a5a', cd: 10, p: [-0.5, 0.5, 0, -0.5, 0.5, 0.5] },
  a: { n: 'Alev Okları', d: 'Ters V çiz: mühürlere alev okları uçar', c: '#ff9a2a', cd: 6, p: [-0.5, -0.5, 0, 0.5, 0.5, -0.5] },
  z: { n: 'Şimşek Zinciri', d: 'Z çiz: şimşek beş mühre sıçrar, zırhı kırar', c: '#7ad8ff', cd: 7, p: [-0.5, 0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5] },
  h: { n: 'Ateş Kesiği', d: 'Hızlı yatay çizgi: o hizayı boydan boya keser', c: '#ffd54a', cd: 5, p: [-0.5, 0, 0.5, 0] },
  i: { n: 'Işık Sütunu', d: 'Hızlı dikey çizgi: o hizada ışık yükselir, zırhı kırar', c: '#7dffb0', cd: 5, p: [0, 0.5, 0, -0.5] },
  s: { n: 'Rüzgâr Girdabı', d: 'Ters Z çiz: girdap mühürleri toplar, atışları savurur', c: '#c9b8ff', cd: 8, p: [0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, -0.5] }
};
const RKEY = { q: 'v', e: 'a', x: 'z', h: 'h', j: 'i', u: 's' };
const RK = Object.keys(RUNES), RN = 32, RNEED = { v: 1, a: 1, z: 2, h: 0, i: 0, s: 2 };
// each rune's element, and colours that stay apart for colour blind eyes (Okabe and Ito)
const RUNE_EL = { v: 'ice', a: 'fire', z: 'bolt', h: 'fire', i: 'light', s: 'wind' };
const CVD_COL = { v: '#cc79a7', a: '#e69f00', z: '#56b4e9', h: '#f0e442', i: '#2fd6a0', s: '#ffffff' };
for (const k in RUNES) RUNES[k].c0 = RUNES[k].c;
function applyCvd() { for (const k in RUNES) RUNES[k].c = S.cvd ? CVD_COL[k] : RUNES[k].c0; }
applyCvd();
function rsmp(P, n = RN) {
  const pts = []; for (let i = 0; i + 1 < P.length; i += 2) pts.push([P[i], P[i + 1]]);
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const I = L / (n - 1) || 1, out = [pts[0].slice()]; let D = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d > 0 && D + d >= I) { const u = (I - D) / d, q = [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; out.push(q); pts.splice(i, 0, q); D = 0; }
    else D += d;
  }
  while (out.length < n) out.push(pts[pts.length - 1].slice());
  return out.slice(0, n);
}
function rnorm(pts) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length; const s = Math.max(x1 - x0, y1 - y0) || 1;
  return pts.map(p => [(p[0] - cx) / s, (p[1] - cy) / s]);
}
for (const k of RK) RUNES[k].tpl = rnorm(rsmp(RUNES[k].p));
// guide: the first part of each drawn rune, both ways round, so a half drawn stroke can show the whole rune faintly
function polyCut(p, f) {
  let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  const out = [p[0], p[1]]; let left = L * f;
  for (let i = 2; i < p.length; i += 2) {
    const d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (d >= left) { const u = left / (d || 1); out.push(p[i - 2] + (p[i] - p[i - 2]) * u, p[i - 1] + (p[i + 1] - p[i - 1]) * u); return out; }
    out.push(p[i], p[i + 1]); left -= d;
  }
  return out;
}
function pbox(p) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return [x0, x1, y0, y1]; }
const GUIDE = [];
for (const k of ['v', 'a', 'z', 's']) for (const rev of [false, true]) {
  let p = RUNES[k].p.slice(); if (rev) { const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); p = q; }
  for (const f of [0.5, 0.7, 0.85, 1]) { const cp = polyCut(p, f); GUIDE.push({ k, f, tpl: rnorm(rsmp(cp)), bb: pbox(cp), full: p }); }
}
// best guess for the stroke so far: the rune and its full path placed over the stroke, or null when it is unclear
function runeGuessOf(S2) {
  const rs = rsmp(S2), s = rnorm(rs);
  let best = null, bd = 9, bk2 = 9;
  for (const g of GUIDE) { const d = rdist(s, g.tpl, false); if (d < bd) { if (best && best.k !== g.k) bk2 = bd; bd = d; best = g; } else if (g.k !== best.k && d < bk2) bk2 = d; }
  if (!best || bd > 0.13 || bk2 - bd < 0.025) return null;
  const sb = pbox(S2), gb = best.bb, sw = Math.max(sb[1] - sb[0], sb[3] - sb[2]), gw = Math.max(gb[1] - gb[0], gb[3] - gb[2]) || 1, sc = sw / gw;
  const cx = (sb[0] + sb[1]) / 2, cy = (sb[2] + sb[3]) / 2, gx = (gb[0] + gb[1]) / 2, gy = (gb[2] + gb[3]) / 2, pts = [];
  for (let i = 0; i < best.full.length; i += 2) pts.push(cx + (best.full[i] - gx) * sc, cy + (best.full[i + 1] - gy) * sc);
  return { k: best.k, pts, f: best.f };
}
function rdist(a, b, rev) { let s = 0; for (let i = 0; i < a.length; i++) { const q = b[rev ? b.length - 1 - i : i]; s += Math.hypot(a[i][0] - q[0], a[i][1] - q[1]); } return s / a.length; }
function rshape(r) {
  // straightness and sharp corners of a resampled stroke
  let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
  const ex = r[r.length - 1][0] - r[0][0], ey = r[r.length - 1][1] - r[0][1], st = Math.hypot(ex, ey) / (L || 1);
  let cn = 0, inC = false;
  for (let i = 2; i < r.length - 2; i++) {
    const ax = r[i][0] - r[i - 2][0], ay = r[i][1] - r[i - 2][1], bx = r[i + 2][0] - r[i][0], by = r[i + 2][1] - r[i][1];
    const a = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-9))));
    if (a > 1.05) { if (!inC) cn++; inC = true; } else if (a < 0.6) inC = false;
  }
  return { st, cn, ang: Math.atan2(ey, ex) };
}
function runeRecog(P) {
  const rs = rsmp(P), sh = rshape(rs), s = rnorm(rs);
  let best = null, bd = 9, second = 9;
  for (const k of RK) { const d = Math.min(rdist(s, RUNES[k].tpl, false), rdist(s, RUNES[k].tpl, true)); if (d < bd) { second = bd; bd = d; best = k; } else if (d < second) second = d; }
  if (!(bd < 0.15 && second - bd > 0.03)) return null;
  if (best === 'h' || best === 'i') {
    const a = Math.abs(Math.atan2(Math.sin(sh.ang * 2), Math.cos(sh.ang * 2))) / 2;
    if (!(sh.st > 0.8 && (best === 'h' ? a < 0.33 : a > Math.PI / 2 - 0.33))) return null;
  } else if (!(sh.cn >= RNEED[best] && sh.cn <= RNEED[best] + 1 && sh.st < 0.8)) return null;
  return best;
}
// a rune as a path: world units, y up, centred on x, y
function pathRune(c, k, x, y, s) { const p = RUNES[k].p; for (let i = 0; i < p.length; i += 2) { const px = x + p[i] * s, py = y - p[i + 1] * s; if (i) c.lineTo(px, py); else c.moveTo(px, py); } }
function runeCols(k) { const c = RUNES[k].c; return [c, c, '#ffffff']; }

const rune = { on: false, pts: [], tm: [], ax: 0, ay: 0, at: 0, pk: 0, lowT: 0, chk: 0, ts: 0, t0: 0, lastMove: 0, px: 0, py: 0, sp: 0, portal0: -1e9, trail: [], fl: [], cd: {}, fx: [], waves: [], cuts: [], arrows: [], seen: new Set(), told: false, em: 0, slT: 0 };
function hitstop(s) { FX.stop = Math.max(FX.stop || 0, s); }
function shock(x, y, r, col = '#ffae3a', life = 0.55) { if (rune.waves.length < 28) rune.waves.push({ x, y, r, col, t: 0, life }); }
function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy; let u = l2 ? ((px - x0) * dx + (py - y0) * dy) / l2 : 0; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - x0 - u * dx, py - y0 - u * dy); }
function gamePlaying() { return game.on && game.phase === 'play' && !game.paused && !sheetOpen; }

// the pointing finger (or one finger on the screen) draws a burning line. The rune is read three ways, so a shaky hand never has to freeze:
// while drawing, as soon as the recent stroke matches V, ters V or Z; when the finger slows or rests in a small circle; and when the finger closes
function runeClear(now) { rune.pts = []; rune.tm = []; rune.ts = 0; rune.pk = 0; rune.lowT = 0; rune.guess = null; rune.chg = 0; rune.ax = ctl.cx; rune.ay = ctl.cy; rune.at = now; }
// stop the drawing without a spell: an open hand, a second finger on the screen or the Delete key
function runeCancel(now) {
  if (!rune.on && !rune.pts.length) return;
  const tr = rune.trail; for (let i = 0; i < tr.length; i += 3) { const a = Math.random() * TAU, s = (20 + Math.random() * 60) * fxPr; addSpark(toSX(tr[i].x), toSY(tr[i].y), Math.cos(a) * s, Math.sin(a) * s - 40 * fxPr, 0.4 + Math.random() * 0.3, -0.3); }
  rune.trail.length = 0; rune.on = false; rune.sp = 0; runeClear(now); rune.cancelT = now;
  whoosh(0.12, 0.35, 1800, 500);
}
function handFresh() { return Math.max(hands[0].present ? hands[0].seen : 0, hands[1].present ? hands[1].seen : 0); }
function runeTrack(dt, now) {
  // when the camera loses the hand the point freezes; a frozen point must not read as a finished rune
  const gap = camOn && !touch.active && now >= kb.until ? now - handFresh() : 0;
  if (rune.on && gap > 400) { rune.on = false; rune.sp = 0; runeClear(now); }
  if (gap > 120) { rune.at += dt * 1000; rune.chk = now; while (rune.trail.length && (now - rune.trail[0].t > 550 || rune.trail.length > 160)) rune.trail.shift(); return; }
  const on = modeKey === 'point', x = ctl.cx, y = ctl.cy;
  if (on) {
    if (!rune.on) { rune.on = true; runeClear(now); rune.t0 = now; rune.px = x; rune.py = y; rune.portal0 = lastPortal; rune.chk = now; }
    const d = Math.hypot(x - rune.px, y - rune.py), sp = dt > 0 ? d / dt : 0;
    rune.sp += (sp - rune.sp) * Math.min(1, dt * 10);
    if (now - rune.t0 > 110) {
      const n = rune.pts.length;
      if (!n || Math.hypot(x - rune.pts[n - 2], y - rune.pts[n - 1]) > 0.012 * worldScale) { if (!n) rune.ts = now; rune.pts.push(x, y); rune.tm.push(now); }
      rune.trail.push({ x, y, t: now });
      slashSeg(rune.px, rune.py, x, y, sp);
    }
    rune.px = x; rune.py = y;
    while (rune.tm.length && now - rune.tm[0] > 2600) { rune.tm.shift(); rune.pts.splice(0, 2); }
    if (rune.pts.length) {
      if (Math.hypot(x - rune.ax, y - rune.ay) > 0.14 * worldScale) { rune.ax = x; rune.ay = y; rune.at = now; }
      const ssp = rune.sp / worldScale;
      rune.pk = Math.max(rune.pk * Math.exp(-dt * 0.6), ssp);
      if (rune.pk > 2.2 && ssp < rune.pk * 0.3) rune.lowT += dt * 1000; else rune.lowT = 0;
      if (now - (rune.gT || 0) > 110) { rune.gT = now; runeGuessTick(now); }
      if (now - rune.at > 230) { runeTry(now, true); runeClear(now); }
      else if (now - rune.chk > 80) { rune.chk = now; if (runeTry(now, rune.lowT > 160)) runeClear(now); }
    }
  } else if (rune.on && modeKey === 'shield' && camOn && !touch.active) {
    runeCancel(now); // opening the hand wipes the drawing away
  } else if (rune.on) {
    rune.on = false; rune.sp = 0;
    if (camOn) while (rune.tm.length && now - rune.tm[rune.tm.length - 1] < 170) { rune.tm.pop(); rune.pts.length -= 2; } // drop the curl of the closing finger
    let len = 0; for (let j = 2; j < rune.pts.length; j += 2) len += Math.hypot(rune.pts[j] - rune.pts[j - 2], rune.pts[j + 1] - rune.pts[j - 1]);
    if (!runeTry(now, true) && len > 2.2 * worldScale) runeFizzle();
    runeClear(now);
  }
  while (rune.trail.length && (now - rune.trail[0].t > 550 || rune.trail.length > 160)) rune.trail.shift();
}
// the faint guide and the energy gathering at the fingertip while you draw
function runeGuessTick(now) {
  const P = rune.pts, T = rune.tm, n = T.length; rune.guess = null;
  let i = 0; while (i < n && now - T[i] > 1600) i++;
  if (n - i < 6) return;
  const S2 = P.slice(i * 2); let len = 0;
  for (let j = 2; j < S2.length; j += 2) len += Math.hypot(S2[j] - S2[j - 2], S2[j + 1] - S2[j - 1]);
  rune.chg = Math.min(1, len / (2.6 * worldScale));
  if (len < 0.6 * worldScale) return;
  const g = runeGuessOf(S2); if (g) { rune.guess = g; rune.gLast = g; }
}
// looks at the last 0.7 to 2.6 s of the stroke, longest first, so a Z wins over the line it starts with
function runeTry(now, lines) {
  if (lastPortal > rune.portal0) { rune.portal0 = lastPortal; runeClear(now); return false; }
  const P = rune.pts, T = rune.tm, n = T.length; if (n < 8) return false;
  let prev = -1;
  for (const w of [2600, 1900, 1400, 1000, 700]) {
    let i = 0; while (i < n && now - T[i] > w) i++;
    if (i === prev || n - i < 8) continue; prev = i;
    const S = P.slice(i * 2);
    let len = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let j = 0; j < S.length; j += 2) { if (j) len += Math.hypot(S[j] - S[j - 2], S[j + 1] - S[j - 1]); x0 = Math.min(x0, S[j]); x1 = Math.max(x1, S[j]); y0 = Math.min(y0, S[j + 1]); y1 = Math.max(y1, S[j + 1]); }
    if (len < 1.1 * worldScale || Math.max(x1 - x0, y1 - y0) < 0.8 * worldScale) continue;
    const k = runeRecog(S);
    if (!k) continue;
    if (k === 'h' || k === 'i') { if (!lines || T[n - 1] - T[i] > 1000 || len < 1.6 * worldScale) continue; } // a line has to be a quick flick, so slow aiming never casts
    castRune(k, (x0 + x1) / 2, (y0 + y1) / 2);
    return true;
  }
  return false;
}
function castRune(k, x, y) {
  const R = RUNES[k], g = gamePlaying();
  rune.fl.push({ k, x, y, t: 0 }); if (rune.fl.length > 6) rune.fl.shift();
  let broke = 0;
  if (g) {
    for (const T of game.targets) if (T.rune === k && T.hp > 0) { T.armor = 0; T.hp = 0; T.runeBroke = true; broke++; shock(T.x, T.y, T.r * 3, R.c, 0.6); }
    const B = game.boss;
    if (B && B.rune === k) { B.armor = 0; B.rune = null; B.hp -= 0.08 / B.tough; B.wob = 1; shock(B.x, B.y, B.r * 2.2, R.c, 0.8); gamePop(B.x, B.y - B.r * 1.1, 'zırh çözüldü', R.c, true); broke++; }
    if (broke) { game.runes = (game.runes || 0) + broke; if (game.runes >= 10) earn('rune10'); hitstop(0.07); if (broke >= 3) gamePop(x, y - 0.5 * worldScale, broke + ' mühür birden!', R.c, true); }
  }
  const left = (rune.cd[k] || 0) - time;
  if (left > 0) { if (g && !broke) gamePop(x, y, R.n + ' · ' + Math.ceil(left) + ' sn', 'rgba(255,255,255,0.7)'); runeOkSound(k, broke ? 0.7 : 0.35, g); return; }
  rune.cd[k] = time + (g ? R.cd : 1.2);
  sndAt = x;
  try { SPELL[k](x, y, g); runeOkSound(k, 1, g); } finally { sndAt = null; }
  impact(x, y, RUNE_EL[k], 1.1); buzz(g ? 28 : 18); tutHit('rune');
  ctl.energy = Math.max(ctl.energy, 1.3);
  if (g) { gamePop(x, y + 0.45 * worldScale, R.n, R.c, true); addMana(0.04); rune.seen.add(k); if (rune.seen.size >= 5) earn('spell5'); }
}
function spellHit(T, dmg, strip, el) {
  T.wob = 1; if (el) impact(T.x, T.y, el, 0.5);
  if (T.runeOnly) return;
  if (T.armor > 0) { if (!strip) { T.armor = Math.max(0, T.armor - 0.6); return; } T.armor = 0; gamePop(T.x, T.y + T.r, 'zırh kırıldı', '#9fd8ff'); }
  T.hp -= dmg * (game.fx.power > 0 ? 2 : 1); shock(T.x, T.y, T.r * 2, '#ffe0b0', 0.4);
}
function bossHit(B, dmg, arm, el) {
  B.wob = 1; if (el) impact(B.x, B.y, el, 0.8); shock(B.x, B.y, B.r * 1.4, '#ffe0b0', 0.4);
  if (B.armor > 0) B.armor = Math.max(0, B.armor - arm); else B.hp -= dmg * (game.fx.power > 0 ? 2 : 1) / B.tough;
}
function sparkLine(x0, y0, x1, y1, n, col = 1, up = 0) {
  for (let k = 0; k < n; k++) { const u = Math.random(), x = toSX(x0 + (x1 - x0) * u), y = toSY(y0 + (y1 - y0) * u), a = Math.random() * TAU, s = (60 + Math.random() * 260) * fxPr; addSpark(x, y, Math.cos(a) * s, Math.sin(a) * s - up * fxPr, 0.3 + Math.random() * 0.5, col); }
}
const SPELL = {
  // binding bands: crimson rings lock every seal, bolt and the boss in place
  v(x, y, g) {
    if (g) { let n = 0; for (const T of game.targets) { T.bind = 3.5; if (n++ < 8) impact(T.x, T.y, 'ice', 0.35); } for (const b of game.bolts) b.bind = 3.5; if (game.boss) game.boss.bind = 2.5; earn('bind'); }
    rune.fx.push({ k: 'bind', x, y, t: 0, life: 1.1 });
    FX.slow = Math.max(FX.slow, g ? 0.25 : 1.2); shock(x, y, 2.6 * worldScale, '#ff3a4a', 0.8); bindSound();
  },
  // fire arrows: a fan of homing arrows, one per seal, the rest at the boss
  a(x, y, g) {
    const tg = g ? game.targets.filter(T => !T.runeOnly) : [];
    if (g && game.boss) tg.push(game.boss);
    for (let k = 0; k < 7; k++) { const a = Math.PI / 2 + (k - 3) * 0.3, sp = 7 * worldScale; rune.arrows.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, tg: tg.length ? tg[k % tg.length] : null, t: 0, tr: [] }); }
    arrowSound(); shock(x, y, 1.2 * worldScale, '#ff9a2a');
  },
  // lightning chain: jumps from your finger to the five nearest seals, breaking armour
  z(x, y, g) {
    let cx = ctl.cx, cy = ctl.cy; const pts = [[cx, cy]];
    if (g) {
      const left = game.targets.slice();
      for (let n = 0; n < 5 && left.length; n++) {
        let bi = 0, bd = 1e9; left.forEach((T, i) => { const d = Math.hypot(T.x - cx, T.y - cy); if (d < bd) { bd = d; bi = i; } });
        const T = left.splice(bi, 1)[0]; pts.push([T.x, T.y]); cx = T.x; cy = T.y; spellHit(T, 0.85, true, 'bolt');
      }
      if (game.boss) { pts.push([game.boss.x, game.boss.y]); bossHit(game.boss, 0.05, 0.6, 'bolt'); }
    }
    if (pts.length < 2) for (let n = 0; n < 4; n++) { cx += (Math.random() - 0.5) * 3 * worldScale; cy += (0.6 + Math.random()) * worldScale * (n % 2 ? -1 : 1); pts.push([cx, cy]); }
    rune.fx.push({ k: 'zap', pts, t: 0, life: 0.5 }); FX.flash = Math.max(FX.flash, 0.25); if (S.shake) FX.shake = Math.max(FX.shake, 0.3); zapSound();
  },
  // fire cut: a blade of flame crosses the whole screen at the height you drew it
  h(x, y, g) {
    if (g) {
      const band = 0.5 * worldScale;
      for (const T of game.targets) if (Math.abs(T.y - y) < band + T.r) spellHit(T, 1.1, false, 'fire');
      for (const b of game.bolts) if (Math.abs(b.y - y) < band + b.r) b.hp = 0;
      const B = game.boss; if (B && Math.abs(B.y - y) < band + B.r) bossHit(B, 0.05, 0.5, 'fire');
    }
    rune.fx.push({ k: 'cut', y, t: 0, life: 0.75 }); sparkLine(-halfW, y, halfW, y, Math.round(90 * Math.max(0.4, S.sparks)), 1);
    cutSound(); if (S.shake) FX.shake = Math.max(FX.shake, 0.35);
  },
  // pillar of light: rises where you drew it, breaks armour
  i(x, y, g) {
    if (g) {
      const band = 0.5 * worldScale;
      for (const T of game.targets) if (Math.abs(T.x - x) < band + T.r) spellHit(T, 0.95, true, 'light');
      for (const b of game.bolts) if (Math.abs(b.x - x) < band + b.r) b.hp = 0;
      const B = game.boss; if (B && Math.abs(B.x - x) < band + B.r) bossHit(B, 0.05, 0.8, 'light');
    }
    rune.fx.push({ k: 'pillar', x, t: 0, life: 0.9, em: 0 }); FX.flash = Math.max(FX.flash, 0.2);
    pillarSound(); if (S.shake) FX.shake = Math.max(FX.shake, 0.3);
  },
  // wind vortex: a whirl pulls the seals into a spiral, cuts them and blows the boss's shots away
  s(x, y, g) {
    if (g) {
      const R = 4 * worldScale;
      for (const T of game.targets) if (Math.hypot(T.x - x, T.y - y) < R) { T.wh = 1.3; T.whx = x; T.why = y; spellHit(T, 0.45, false, 'wind'); }
      for (const b of game.bolts) if (Math.hypot(b.x - x, b.y - y) < R) b.hp = 0;
      if (game.boss) bossHit(game.boss, 0.03, 0.3, 'wind');
    }
    rune.fx.push({ k: 'vortex', x, y, t: 0, life: 1.3, em: 0 });
    vortexKick(x, y); windSound(); if (S.shake) FX.shake = Math.max(FX.shake, 0.25);
  }
};
// the particles near the vortex start to spin around it
function vortexKick(x, y) {
  const R = 3.2 * worldScale;
  for (let i = 0; i < count; i++) {
    const j = i * 3, dx = pos[j] - x, dy = pos[j + 1] - y, d = Math.hypot(dx, dy);
    if (d > R || d < 1e-3) continue;
    const f = (1 - d / R) * 10 * worldScale; vel[j] += (-dy / d) * f - dx / d * f * 0.35; vel[j + 1] += (dx / d) * f - dy / d * f * 0.35;
  }
}
// element debris: embers rise, ice shards fall and spin, lightning jitters, wind curls, light floats up
const EL = { fire: ['#ff4a12', '#ffb03a', '#fff1c4'], ice: ['#3a8cff', '#bfeaff', '#ffffff'], bolt: ['#3a6cff', '#9fe6ff', '#ffffff'], wind: ['#6a4aff', '#d6c8ff', '#ffffff'], light: ['#2aff9a', '#c8ffe6', '#ffffff'] };
const EP = [], EP_MAX = isMobile ? 420 : 900;
function elemP(x, y, vx, vy, life, el, straight = false) { if (EP.length < EP_MAX) EP.push({ x, y, vx, vy, t: 0, life, el, r: Math.random() * TAU, s: straight }); }
function impact(wx, wy, el, pw = 1) {
  if (!fx || !EL[el]) return;
  const x = toSX(wx), y = toSY(wy), n = Math.round((12 + 26 * pw) * Math.max(0.35, S.sparks)), v = 230 * fxPr * (0.6 + pw * 0.6);
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random() * 0.8); elemP(x, y, Math.cos(a) * s, Math.sin(a) * s, (el === 'bolt' ? 0.16 : 0.45) + Math.random() * 0.5, el); }
  shock(wx, wy, worldScale * (0.5 + 0.6 * pw), EL[el][1], 0.4);
}
function elemDraw(c, dt, lw) {
  if (!EP.length) return;
  const ps = {}; for (const k in EL) ps[k] = [new Path2D(), new Path2D()];
  const f = fxPr, d = Math.exp(-dt * 2.2);
  for (let i = EP.length - 1; i >= 0; i--) {
    const p = EP[i]; p.t += dt; if (p.t > p.life) { EP[i] = EP[EP.length - 1]; EP.pop(); continue; }
    if (p.s) { /* charge motes fly straight into the fingertip */ }
    else if (p.el === 'fire' || p.el === 'light') { p.vx = p.vx * d + (Math.random() - 0.5) * 320 * f * dt; p.vy = p.vy * d - (p.el === 'fire' ? 330 : 180) * f * dt; }
    else if (p.el === 'ice') { p.vx *= d; p.vy = p.vy * d + 520 * f * dt; p.r += dt * 8; }
    else if (p.el === 'bolt') { p.vx = p.vx * d + (Math.random() - 0.5) * 2600 * f * dt; p.vy = p.vy * d + (Math.random() - 0.5) * 2600 * f * dt; }
    else { const ca = Math.cos(dt * 5), sa = Math.sin(dt * 5), ox = p.vx; p.vx = (ox * ca - p.vy * sa) * d; p.vy = (ox * sa + p.vy * ca) * d; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const pa = ps[p.el][p.t / p.life < 0.5 ? 0 : 1];
    if (p.el === 'ice') { const s = 3.4 * f, ca = Math.cos(p.r) * s, sa = Math.sin(p.r) * s; pa.moveTo(p.x - ca, p.y - sa); pa.lineTo(p.x - sa * 0.4, p.y + ca * 0.4); pa.lineTo(p.x + ca, p.y + sa); pa.lineTo(p.x + sa * 0.4, p.y - ca * 0.4); pa.closePath(); }
    else { pa.moveTo(p.x, p.y); pa.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); }
  }
  const hk = haloK();
  for (const k in ps) { const cl = EL[k]; for (let b = 0; b < 2; b++) { const p = ps[k][b], a = b ? 0.45 : 1; c.strokeStyle = cl[1]; c.globalAlpha = Math.min(1, 0.28 * a * hk); c.lineWidth = lw * 3.4; c.stroke(p); c.strokeStyle = cl[2]; c.globalAlpha = 0.9 * a; c.lineWidth = lw * 1.1; c.stroke(p); } }
}
// a fast pointing finger is a whip of fire: it cuts the seals and bolts it passes through
function slashSeg(x0, y0, x1, y1, sp) {
  if (!gamePlaying() || sp < 5.5 * worldScale) return;
  const dm = game.fx.power > 0 ? 2 : 1; let hit = false;
  for (const T of game.targets) {
    if (time - (T.slT || -9) < 0.3 || segDist(T.x, T.y, x0, y0, x1, y1) > T.r * 1.05) continue;
    T.slT = time; T.wob = 1; hit = true;
    if (T.armor > 0) { T.armor = Math.max(0, T.armor - 0.5); glass(0.15, 1200); }
    else if (!T.runeOnly) T.hp -= 0.55 * dm;
    rune.cuts.push({ x: T.x, y: T.y, dx: x1 - x0, dy: y1 - y0, r: T.r, t: 0 });
    sparkLine(T.x - (x1 - x0) * 0.3, T.y - (y1 - y0) * 0.3, T.x + (x1 - x0) * 0.3, T.y + (y1 - y0) * 0.3, 24, 1);
  }
  for (const b of game.bolts) if (b.hp > 0 && segDist(b.x, b.y, x0, y0, x1, y1) < b.r * 1.6) { b.hp = 0; hit = true; }
  const B = game.boss;
  if (B && time - (B.slT || -9) > 0.25 && segDist(B.x, B.y, x0, y0, x1, y1) < B.r) {
    B.slT = time; B.wob = Math.max(B.wob, 0.6); hit = true;
    if (B.armor > 0) B.armor = Math.max(0, B.armor - 0.08); else B.hp -= 0.012 * dm / B.tough;
    rune.cuts.push({ x: B.x, y: B.y, dx: x1 - x0, dy: y1 - y0, r: B.r * 0.7, t: 0 });
  }
  if (hit && time - rune.slT > 0.08) { rune.slT = time; slashSound(); }
}
// which seals carry a rune: all of them in Rün Ustası, some from wave 2 in the other modes
function runeAssign(T, Lv) {
  if (T.kind === 'dark') return;
  const m = game.mode, pool = m === 'rune' ? RK.slice(0, Lv >= 4 ? 6 : Lv >= 3 ? 5 : Lv >= 2 ? 4 : 3) : RK;
  const p = m === 'rune' ? 1 : m === 'adv' ? (game.wave >= 2 ? 0.28 : 0) : m === 'time' ? 0.2 : 0.15;
  if (GR() >= p) return;
  T.rune = pool[(GR() * pool.length) | 0];
  if (m === 'rune') { T.runeOnly = true; T.life = Math.max(6.5, 13.5 - 0.45 * Lv); T.vx *= 0.6; T.vy *= 0.6; }
  if (game.phase === 'play') tip('rune', T.x, T.y - T.r * 1.8, RUNES[T.rune].c);
}
function arcanaTick() {
  const B = game.boss;
  if (B && game.on) { if (B.armor > 0.05 && !B.rune) B.rune = RK[(Math.random() * RK.length) | 0]; else if (B.armor <= 0) B.rune = null; }
}

// ---- drawing
function arcanaDraw(dt, now) {
  if (!fx) return;
  arcanaTick();
  const c = fx, w = fxc.width, h = fxc.height, lw = Math.max(1, 1.15 * fxPr), sc = sealCols(), m = Math.max(0.25, S.magic);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  // the faint guide: the rune your stroke is turning into, drawn whole and dashed
  { const want = rune.on && rune.guess ? 1 : 0; rune.ga = (rune.ga || 0) + (want - (rune.ga || 0)) * Math.min(1, dt * (want ? 6 : 3));
    const g = rune.guess || rune.gLast;
    if (g && rune.ga > 0.02) {
      c.beginPath(); for (let i = 0; i < g.pts.length; i += 2) { const px = toSX(g.pts[i]), py = toSY(g.pts[i + 1]); if (i) c.lineTo(px, py); else c.moveTo(px, py); }
      c.setLineDash([7 * fxPr, 9 * fxPr]); c.lineDashOffset = -time * 40 * fxPr; glowStroke(c, RUNES[g.k].c, 0.32 * rune.ga * m, lw * 1.5); c.setLineDash([]);
      const ex = toSX(g.pts[g.pts.length - 2]), ey = toSY(g.pts[g.pts.length - 1]); c.beginPath(); c.arc(ex, ey, 5 * fxPr * (1 + 0.25 * Math.sin(time * 8)), 0, TAU); glowStroke(c, RUNES[g.k].c, 0.5 * rune.ga * m, lw * 1.4);
    }
  }
  // charge: while you draw, motes of the guessed element stream into the fingertip
  if (rune.on && rune.chg > 0.15 && rune.trail.length) {
    const hd = rune.trail[rune.trail.length - 1], el = rune.guess ? RUNE_EL[rune.guess.k] : 'fire', hx = toSX(hd.x), hy = toSY(hd.y);
    rune.cem = Math.min(8, (rune.cem || 0) + dt * 55 * rune.chg * Math.max(0.3, S.sparks));
    while (rune.cem >= 1) { rune.cem--; const a = Math.random() * TAU, r = (50 + Math.random() * 40) * fxPr; elemP(hx + Math.cos(a) * r, hy + Math.sin(a) * r, -Math.cos(a) * r / 0.3, -Math.sin(a) * r / 0.3, 0.28, el, true); }
  }
  // the burning line your finger draws
  if (rune.trail.length > 1) {
    const ps = [new Path2D(), new Path2D(), new Path2D()], tr = rune.trail;
    for (let i = 1; i < tr.length; i++) { const age = now - tr[i].t, b = age < 150 ? 0 : age < 330 ? 1 : 2, p = ps[b]; p.moveTo(toSX(tr[i - 1].x), toSY(tr[i - 1].y)); p.lineTo(toSX(tr[i].x), toSY(tr[i].y)); }
    [1, 0.6, 0.28].forEach((a, b) => {
      const p = ps[b], fl = 0.85 + Math.random() * 0.15;
      c.strokeStyle = sc[0]; c.globalAlpha = 0.22 * a * m * fl; c.lineWidth = lw * 10; c.stroke(p);
      c.strokeStyle = sc[1]; c.globalAlpha = 0.8 * a * m * fl; c.lineWidth = lw * 3.4; c.stroke(p);
      c.strokeStyle = sc[2]; c.globalAlpha = 0.95 * a * m; c.lineWidth = lw * 1.3; c.stroke(p);
    });
    const hd = tr[tr.length - 1];
    if (modeKey === 'point' && now - hd.t < 60) {
      rune.em = Math.min(12, rune.em + dt * (30 + Math.min(120, rune.sp / worldScale * 14)) * S.sparks);
      while (rune.em >= 1) { rune.em--; const a = Math.random() * TAU, s = (40 + Math.random() * 160) * fxPr; addSpark(toSX(hd.x), toSY(hd.y), Math.cos(a) * s, Math.sin(a) * s, 0.25 + Math.random() * 0.35, 0.6); }
    }
  }
  // shock rings
  for (let i = rune.waves.length - 1; i >= 0; i--) {
    const q = rune.waves[i]; q.t += dt; const u = q.t / q.life; if (u >= 1) { rune.waves.splice(i, 1); continue; }
    const e = 1 - Math.pow(1 - u, 3); c.beginPath(); c.arc(toSX(q.x), toSY(q.y), Math.max(1, toSL(q.r) * (0.2 + 0.8 * e)), 0, TAU);
    glowStroke(c, q.col, (1 - u) * 0.9, lw * (1 + 3 * (1 - u)));
  }
  // slash marks across the seals you cut
  for (let i = rune.cuts.length - 1; i >= 0; i--) {
    const q = rune.cuts[i]; q.t += dt; if (q.t > 0.3) { rune.cuts.splice(i, 1); continue; }
    const l = Math.hypot(q.dx, q.dy) || 1, ux = q.dx / l, uy = q.dy / l, r = q.r * 1.5, a = 1 - q.t / 0.3;
    c.beginPath(); c.moveTo(toSX(q.x - ux * r), toSY(q.y - uy * r)); c.lineTo(toSX(q.x + ux * r), toSY(q.y + uy * r)); fireStroke(c, ['#ff8a2a', '#ffe08a', '#ffffff'], a, lw * 2.4);
  }
  // spells
  for (let i = rune.fx.length - 1; i >= 0; i--) {
    const q = rune.fx[i]; q.t += dt; const u = q.t / q.life; if (u >= 1) { rune.fx.splice(i, 1); continue; }
    if (q.k === 'bind') {
      const x = toSX(q.x), y = toSY(q.y), Rr = toSL(worldScale * (0.6 + 2.2 * (1 - Math.pow(1 - u, 2))));
      c.beginPath(); for (let k = 0; k < 3; k++) c.ellipse(x, y, Rr, Rr * 0.28, q.t * 2.2 + k * Math.PI / 3, 0, TAU);
      fireStroke(c, ['#8a0018', '#ff3a4a', '#ffd0d0'], (1 - u) * 0.95, lw * 1.6);
      // a ring of frost crystals opens with the bands
      c.beginPath(); for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + q.t * 0.6, r1 = Rr * 0.55, r2 = Rr * 0.8, bx = x + Math.cos(a) * Rr * 0.7, by = y + Math.sin(a) * Rr * 0.7, br = Rr * 0.07;
        c.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
        c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + 0.7) * br, by + Math.sin(a + 0.7) * br); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - 0.7) * br, by + Math.sin(a - 0.7) * br); }
      glowStroke(c, '#bfeaff', (1 - u) * 0.8, lw * 1.1);
    } else if (q.k === 'vortex') {
      const x = toSX(q.x), y = toSY(q.y), R0 = toSL(worldScale * 2.4), a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85, col = RUNES.s.c;
      c.beginPath();
      for (let arm = 0; arm < 4; arm++) for (let k = 0; k <= 26; k++) { const v = k / 26, ang = arm * TAU / 4 + q.t * 5 + v * 4.2, rr = R0 * (0.1 + v * (0.7 + 0.3 * u)), px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr * 0.85; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
      fireStroke(c, ['#5a3aff', col, '#ffffff'], a * 0.9, lw * 1.3);
      q.em = Math.min(20, q.em + dt * 110 * S.sparks);
      while (q.em >= 1) { q.em--; const an = Math.random() * TAU, rr = R0 * (0.3 + Math.random() * 0.7); elemP(x + Math.cos(an) * rr, y + Math.sin(an) * rr, -Math.sin(an) * 260 * fxPr - Math.cos(an) * 120 * fxPr, Math.cos(an) * 260 * fxPr - Math.sin(an) * 120 * fxPr, 0.5, 'wind'); }
    } else if (q.k === 'zap') {
      c.beginPath();
      for (let s = 1; s < q.pts.length; s++) {
        const [ax, ay] = q.pts[s - 1], [bx, by] = q.pts[s], nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
        c.moveTo(toSX(ax), toSY(ay));
        for (let k = 1; k <= 9; k++) { const v = k / 9, j = k < 9 ? (Math.random() - 0.5) * 0.35 * worldScale : 0; c.lineTo(toSX(ax + (bx - ax) * v + nx / nl * j), toSY(ay + (by - ay) * v + ny / nl * j)); }
      }
      const a = (1 - u) * (0.7 + 0.3 * Math.random());
      c.strokeStyle = '#3a8cff'; c.globalAlpha = 0.3 * a; c.lineWidth = lw * 9; c.stroke();
      c.strokeStyle = '#9fe6ff'; c.globalAlpha = 0.85 * a; c.lineWidth = lw * 3; c.stroke();
      c.strokeStyle = '#ffffff'; c.globalAlpha = a; c.lineWidth = lw * 1.2; c.stroke();
    } else if (q.k === 'cut') {
      const y = toSY(q.y), head = Math.min(1, q.t / 0.18), a = q.t < 0.18 ? 1 : 1 - (q.t - 0.18) / (q.life - 0.18);
      const gg = c.createLinearGradient(0, y - 40 * fxPr, 0, y + 40 * fxPr); gg.addColorStop(0, 'rgba(255,140,30,0)'); gg.addColorStop(0.5, 'rgba(255,200,90,0.5)'); gg.addColorStop(1, 'rgba(255,140,30,0)');
      c.globalAlpha = a * 0.7; c.fillStyle = gg; c.fillRect(0, y - 40 * fxPr, w * head, 80 * fxPr);
      c.beginPath(); c.moveTo(0, y); c.lineTo(w * head, y); fireStroke(c, ['#ff6a12', '#ffd54a', '#ffffff'], a, lw * 2.6);
    } else if (q.k === 'pillar') {
      const x = toSX(q.x), bw = toSL(0.5 * worldScale), rise = Math.min(1, q.t / 0.2), a = q.t < 0.2 ? 1 : 1 - (q.t - 0.2) / (q.life - 0.2);
      const gg = c.createLinearGradient(x - bw, 0, x + bw, 0); gg.addColorStop(0, 'rgba(60,255,160,0)'); gg.addColorStop(0.5, 'rgba(200,255,230,0.75)'); gg.addColorStop(1, 'rgba(60,255,160,0)');
      c.globalAlpha = a * 0.75; c.fillStyle = gg; c.fillRect(x - bw, h * (1 - rise), bw * 2, h * rise);
      c.beginPath(); c.moveTo(x, h); c.lineTo(x, h * (1 - rise)); glowStroke(c, '#ffffff', a, lw * 2);
      q.em = Math.min(20, q.em + dt * 140 * S.sparks);
      while (q.em >= 1) { q.em--; addSpark(x + (Math.random() - 0.5) * bw * 1.6, h * Math.random(), (Math.random() - 0.5) * 40 * fxPr, -(200 + Math.random() * 400) * fxPr, 0.4 + Math.random() * 0.4, -0.4); }
    }
  }
  // fire arrows
  for (let i = rune.arrows.length - 1; i >= 0; i--) {
    const q = rune.arrows[i];
    if (game.on && game.phase === 'play' && !gamePlaying()) { c.beginPath(); for (let k = 0; k < q.tr.length; k += 2) { const px = toSX(q.tr[k]), py = toSY(q.tr[k + 1]); if (k) c.lineTo(px, py); else c.moveTo(px, py); } fireStroke(c, ['#ff5a12', '#ffae3a', '#fff1c4'], 0.6, lw * 1.8); continue; }
    q.t += dt;
    let T = q.tg; const alive = T && (T === game.boss || game.targets.includes(T));
    if (!alive && game.on && game.phase === 'play') { T = q.tg = game.targets.filter(o => !o.runeOnly).sort((p, r) => Math.hypot(p.x - q.x, p.y - q.y) - Math.hypot(r.x - q.x, r.y - q.y))[0] || game.boss || null; }
    if (T && q.t > 0.18) { const dx = T.x - q.x, dy = T.y - q.y, d = Math.hypot(dx, dy) || 1, sp = 9 * worldScale; q.vx += (dx / d * sp - q.vx) * Math.min(1, dt * 7); q.vy += (dy / d * sp - q.vy) * Math.min(1, dt * 7);
      if (d < T.r * 0.9) { if (T === game.boss) bossHit(T, 0.03, 0.35, 'fire'); else spellHit(T, 0.7, false, 'fire'); fxBurst(q.x, q.y, 0.25); sndAt = q.x; arrowHitSound(); sndAt = null; rune.arrows.splice(i, 1); continue; } }
    q.x += q.vx * dt; q.y += q.vy * dt; q.tr.push(q.x, q.y); if (q.tr.length > 16) q.tr.splice(0, 2);
    if (q.t > 2.6 || Math.abs(q.x) > halfW * 1.3 || Math.abs(q.y) > halfH * 1.3) { rune.arrows.splice(i, 1); continue; }
    c.beginPath(); for (let k = 0; k < q.tr.length; k += 2) { const px = toSX(q.tr[k]), py = toSY(q.tr[k + 1]); if (k) c.lineTo(px, py); else c.moveTo(px, py); }
    fireStroke(c, ['#ff5a12', '#ffae3a', '#fff1c4'], 0.95, lw * 1.8);
    if (Math.random() < 0.6) addSpark(toSX(q.x), toSY(q.y), (Math.random() - 0.5) * 80 * fxPr, (Math.random() - 0.5) * 80 * fxPr, 0.25, 0.5);
  }
  movesDraw(c, dt, lw);
  elemDraw(c, dt, lw);
  tutDraw(c, now, lw);
  handFxDraw(c, now, lw);
  // runes you just cast, shown big and clean for a moment
  for (let i = rune.fl.length - 1; i >= 0; i--) {
    const q = rune.fl[i]; q.t += dt; if (q.t > 0.75) { rune.fl.splice(i, 1); continue; }
    const u = q.t / 0.75; c.beginPath(); pathRune(c, q.k, toSX(q.x), toSY(q.y), toSL(worldScale * (1 + 0.5 * u))); fireStroke(c, runeCols(q.k), (1 - u) * 0.95, lw * 3);
  }
  // game: runes on the seals and the boss, binding bands, the spell bar
  if (game.on && game.phase !== 'menu' && game.phase !== 'off') {
    for (const T of game.targets) {
      const x = toSX(T.x), y = toSY(T.y), Rr = toSL(T.r) * Math.min(1, T.age / 0.4);
      if (Rr < 2) continue;
      if (T.rune) {
        const warn = T.runeOnly && T.age / T.life > 0.72 ? 0.5 + 0.5 * Math.sin(time * 16) : 1;
        c.beginPath(); pathRune(c, T.rune, x, y, Rr * 0.95); fireStroke(c, runeCols(T.rune), 0.95 * warn, lw * 2.6);
        if (T.runeOnly) { c.beginPath(); c.arc(x, y, Rr * 1.42, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, 1 - T.age / T.life)); glowStroke(c, RUNES[T.rune].c, 0.6, lw * 1.4); }
      }
      if (T.bind > 0) { c.beginPath(); for (let k = 0; k < 3; k++) c.ellipse(x, y, Rr * 1.35, Rr * 0.34, time * 1.6 + k * Math.PI / 3, 0, TAU); fireStroke(c, ['#8a0018', '#ff3a4a', '#ffd0d0'], Math.min(1, T.bind) * 0.9, lw * 1.2);
        c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + T.x, r1 = Rr * 0.9, r2 = Rr * 1.22, bx = x + Math.cos(a) * Rr * 1.08, by = y + Math.sin(a) * Rr * 1.08, br = Rr * 0.12; c.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + 0.7) * br, by + Math.sin(a + 0.7) * br); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - 0.7) * br, by + Math.sin(a - 0.7) * br); }
        glowStroke(c, '#bfeaff', Math.min(1, T.bind) * 0.75, lw); }
    }
    for (const b of game.bolts) if (b.bind > 0) { const x = toSX(b.x), y = toSY(b.y), Rr = toSL(b.r) * 1.8; c.beginPath(); c.ellipse(x, y, Rr, Rr * 0.35, time * 2, 0, TAU); c.ellipse(x, y, Rr, Rr * 0.35, time * 2 + Math.PI / 2, 0, TAU); fireStroke(c, ['#8a0018', '#ff3a4a', '#ffd0d0'], Math.min(1, b.bind), lw); }
    const B = game.boss;
    if (B) {
      const x = toSX(B.x), y = toSY(B.y), Rr = toSL(B.r);
      if (B.rune) { const pu = 0.75 + 0.25 * Math.sin(time * 6); c.beginPath(); pathRune(c, B.rune, x, y + Rr * 0.5, Rr * 0.34); fireStroke(c, runeCols(B.rune), pu, lw * 2.4); }
      if (B.bind > 0) { c.beginPath(); for (let k = 0; k < 3; k++) c.ellipse(x, y, Rr * 1.25, Rr * 0.3, time * 1.2 + k * Math.PI / 3, 0, TAU); fireStroke(c, ['#8a0018', '#ff3a4a', '#ffd0d0'], Math.min(1, B.bind), lw * 1.6); }
    }
    // spell bar: the five runes, each with its cooldown
    const n = RK.length, gap = Math.min(54 * fxPr, w / (n + 1)), y0 = h - 58 * fxPr, r0 = 17 * fxPr;
    RK.forEach((k, j) => {
      const x = w / 2 + (j - (n - 1) / 2) * gap, left = Math.max(0, (rune.cd[k] || 0) - time), ready = left <= 0, col = RUNES[k].c;
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.45; c.fillStyle = '#05040a'; c.beginPath(); c.arc(x, y0, r0 * 1.1, 0, TAU); c.fill();
      c.globalCompositeOperation = 'lighter';
      c.beginPath(); c.arc(x, y0, r0, -Math.PI / 2, -Math.PI / 2 + TAU * (ready ? 1 : 1 - left / RUNES[k].cd)); glowStroke(c, col, ready ? 0.9 : 0.4, lw * 1.4);
      c.beginPath(); pathRune(c, k, x, y0, r0 * 0.95); glowStroke(c, ready ? col : '#ffffff', ready ? 1 : 0.3, lw * 1.6);
    });
  }
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1;
}

// ---- sounds for the runes and spells
function runeOkSound(k, pw = 1, g = true) {
  if (!sndOK()) return;
  const base = { v: 0, a: 3, z: 5, h: 7, i: 10, s: 2 }[k] || 0;
  if (g) [0, 7, 12, 19].forEach((s, j) => bell(293.66 * NOTE(base + s), 0.06 * pw, 1.1, j * 0.05));
  whoosh(0.28 * pw, 0.45, 300, 2800); crackle(0.12 * pw, 0.4, 24, 1);
}
function slashSound() { whoosh(0.3, 0.14, 4600, 1300); crackle(0.09, 0.1, 8, 1); boom(0.08, 180); }
function bindSound() { boom(0.45, 62); crackle(0.18, 0.9, 50, -0.5); swell([110, 146.83, 164.81], 0.12, 1.6); gmDuck(0.5); }
function arrowSound() { for (let k = 0; k < 4; k++) whoosh(0.2, 0.3, 900, 3800, k * 0.07); crackle(0.12, 0.45, 26, 1); }
function arrowHitSound() { crackle(0.1, 0.12, 10, 1); boom(0.09, 150); }
function zapSound() { crackle(0.32, 0.3, 60, 2); zap(0.14); boom(0.22, 120); gmDuck(0.4); }
function cutSound() { whoosh(0.6, 0.45, 5200, 500); boom(0.28, 90); crackle(0.14, 0.4, 24, 1); gmDuck(0.4); }
function windSound() { whirr(0.32, 1.1); whoosh(0.45, 1.0, 300, 2400); whoosh(0.3, 0.8, 2600, 400, 0.25); swell([146.83, 220, 293.66], 0.08, 1.4); gmDuck(0.4); }
function pillarSound() { swell([220, 329.63, 440, 659.25], 0.13, 1.3); boom(0.45, 58); whoosh(0.4, 0.8, 250, 3800); gmDuck(0.5); }

// ---- the game's own music: drums and bass only while you play, faster with each wave, heavier at the boss
const gm = { bus: null, next: 0, step: 0, bar: 0, duck: 0, lt: 0 };
const GM_ROOT = [73.42, 58.27, 65.41, 55], GM_CH = [[293.66, 349.23, 440, 587.33], [233.08, 293.66, 349.23, 466.16], [261.63, 329.63, 392, 523.25], [220, 261.63, 329.63, 440]];
function gmDuck(v) { gm.duck = Math.max(gm.duck, v); }
function gmusTick() {
  const c = snd.ctx; if (!c || c.state !== 'running') return;
  const play = game.on && game.phase === 'play' && !game.paused && !sheetOpen && S.gmus > 0;
  if (!gm.bus) { if (!play) return; gm.bus = c.createGain(); gm.bus.gain.value = 0; gm.bus.connect(snd.bus); const wv = c.createGain(); wv.gain.value = 0.16; gm.bus.connect(wv); wv.connect(snd.revIn); }
  const t = c.currentTime, dtc = Math.min(0.2, t - (gm.lt || t)); gm.lt = t; gm.duck *= Math.exp(-dtc * 2.2);
  gm.bus.gain.setTargetAtTime(play ? S.gmus * 0.55 * (1 - 0.55 * gm.duck) : 0, t, play ? 0.08 : 0.25);
  if (!play) { gm.next = 0; return; }
  const boss = !!game.boss, lv = game.level || 1;
  const bpm = Math.min(120, 96 + 1.4 * Math.min(lv, 12) + (boss ? 8 : 0)), sx = 60 / bpm / 4;
  const layer = boss || game.combo >= 10 ? 3 : lv >= 3 || game.combo >= 5 ? 2 : 1;
  if (!gm.next || gm.next < t) { gm.next = t + 0.06; gm.step = 0; }
  while (gm.next < t + 0.14) { gmStep(gm.step, gm.next, layer, boss, sx); gm.next += sx; gm.step = (gm.step + 1) % 16; if (!gm.step) gm.bar++; }
}
function gmStep(s, t, layer, boss, sx) {
  const ch = gm.bar % 4;
  if (s === 0 || s === 8 || (boss && (s === 4 || s === 12)) || (layer >= 2 && s === 10)) gmDrum(t, s % 8 === 0 ? 0.9 : 0.55, 62, 0.34);
  if (s === 6 || s === 14 || (layer >= 3 && (s === 11 || s === 15))) gmDrum(t, 0.32, s === 14 ? 150 : 185, 0.16);
  if (layer >= 2 && s % 2 === 0) gmShake(t, s % 4 === 2 ? 0.12 : 0.05);
  if (s === 0 || s === 3 || s === 8 || s === 11 || (layer >= 2 && s === 14)) gmBass(t, GM_ROOT[ch] * (s === 11 ? 1.5 : 1), sx * 2.2);
  if (layer >= 3 && s % 2 === 0) gmArp(t, GM_CH[ch][(s / 2 + gm.bar) % 4] * 2, 0.045);
  else if (layer >= 2 && (s === 2 || s === 10)) gmArp(t, GM_CH[ch][(s >> 3) % 4] * 2, 0.04);
}
function gmDrum(t, amp, f, dur) {
  const c = snd.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(gm.bus); o.start(t); o.stop(t + dur + 0.02);
  const s = c.createBufferSource(); s.buffer = snd.nb; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; const g2 = c.createGain();
  g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(amp * 0.35, t + 0.002); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  s.connect(lp); lp.connect(g2); g2.connect(gm.bus); s.start(t, Math.random(), 0.08);
}
function gmShake(t, amp) {
  const c = snd.ctx, s = c.createBufferSource(); s.buffer = snd.nb; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  s.connect(hp); hp.connect(g); g.connect(gm.bus); s.start(t, Math.random(), 0.06);
}
function gmBass(t, f, dur) {
  const c = snd.ctx, lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(220, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g); g.connect(gm.bus);
  for (const [ty, mul, a] of [['triangle', 1, 1], ['sine', 0.5, 0.8]]) { const o = c.createOscillator(), og = c.createGain(); o.type = ty; o.frequency.value = f * mul; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.02); }
}
function gmArp(t, f, amp) {
  const c = snd.ctx, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); g.connect(gm.bus);
  for (const r of [1, 2.01]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * r; const og = c.createGain(); og.gain.value = r > 1 ? 0.3 : 1; o.connect(og); og.connect(g); o.start(t); o.stop(t + 0.32); }
}

// ---------------------------------------------------------------- main loop
let last = 0, lastInteract = performance.now(), idleSkip = false, frameN = 0;
// ---------------------------------------------------------------- hand moves: a real throw, and one power of its own for every gesture
// throw: close the hand, swing and open it (or push the open palm at the screen): a short draw-back, then a comet leaves the hand
// in the swing's direction, as strong as the swing was fast, bends a little toward the seal nearest its line and bursts on impact
const TH = { on: false, fired: false, t: 0, x: 0, y: 0, x0: 0, y0: 0, dx: 0, dy: 1, vx: 0, vy: 0, pw: 0, push: false, tr: [], hits: 0, pierce: 1, lock: null, hitSet: null, blown: false };
const TH_WIND = 0.09;
const MV = { key: 'none', shieldT: -9, rainT: 0, stormT: 0, flapP: 0, flapT: -9, bladeS: -9, beamS: -9, magT: 0, wallS: -9, orb: 0, inflow: 0,
  streaks: [], strikes: [], gusts: [], links: [] };
// fastest swing of the hand in the last 0.4 s, in world units per second
function handVel(now) {
  let best = 0, bx = 0, by = 0, i = hHead;
  for (let n = 0; n < hLen - 2; n++) {
    if (now - hT[i] > 400) break;
    let m = i, k = n;
    while (k < hLen - 1 && hT[i] - hT[m] < 60) { m = (m - 1 + HIST) % HIST; k++; }
    const d = (hT[i] - hT[m]) / 1000;
    if (d > 0.02) { const vx = (hX[i] - hX[m]) / d, vy = (hY[i] - hY[m]) / d, s = Math.hypot(vx, vy); if (s > best) { best = s; bx = vx; by = vy; } }
    i = (i - 1 + HIST) % HIST;
  }
  return [bx, by, best];
}
function throwLaunch(x, y, dx, dy, pw, push = false) {
  if (TH.on && TH.t < 0.3) return;
  if (TH.on) throwEnd();
  const l = Math.hypot(dx, dy) || 1;
  let ux = dx / l, uy = dy / l, lock = null;
  if (gamePlaying()) { // aim help: the seal closest to the line of the throw (the nearest one for a push)
    const cands = game.targets.filter(T => !T.runeOnly); if (game.boss) cands.push(game.boss);
    let bs = 1e9;
    for (const T of cands) {
      const tx = T.x - x, ty = T.y - y, d = Math.hypot(tx, ty) || 1, cs = (tx * ux + ty * uy) / d;
      if (!push && cs < 0.8) continue;
      const s = push ? d : d * (2.2 - 1.2 * cs);
      if (s < bs) { bs = s; lock = T; }
    }
    if (push && lock) { const tx = lock.x - x, ty = lock.y - y, d = Math.hypot(tx, ty) || 1; ux = tx / d; uy = ty / d; }
  }
  if (push && !lock) { const tx = -x * 0.5, ty = halfH * 0.35 - y, d = Math.hypot(tx, ty) || 1; ux = tx / d; uy = ty / d; }
  pw = Math.max(0.15, Math.min(1, pw));
  const sp = (11 + 15 * pw) * worldScale;
  Object.assign(TH, { on: true, fired: false, t: 0, x, y, x0: x, y0: y, dx: ux, dy: uy, vx: ux * sp, vy: uy * sp, pw, push, tr: [], hits: 0, pierce: pw > 0.7 ? 3 : pw > 0.4 ? 2 : 1, lock, hitSet: new Set(), blown: false });
  sndAt = x; whoosh(0.16, 0.1, 380, 1300); whoosh(0.5 + 0.35 * pw, 0.45 + 0.25 * pw, 3600, 190, TH_WIND * 0.8); boom(0.08 + 0.12 * pw, 125); crackle(0.07 + 0.08 * pw, 0.35, 16, 2); sndAt = null;
  buzz(Math.round(12 + 20 * pw)); ctl.energy = 1.5; ctl.charge = 0;
}
function throwTick(dt) {
  if (!TH.on) return;
  TH.t += dt;
  if (TH.t < TH_WIND) { const b = Math.sin(TH.t / TH_WIND * Math.PI) * 0.45 * worldScale; TH.x = TH.x0 - TH.dx * b; TH.y = TH.y0 - TH.dy * b; return; } // draw-back
  if (!TH.fired) { TH.fired = true; TH.x = TH.x0; TH.y = TH.y0; TH.tr.length = 0; if (S.shake) FX.shake = Math.max(FX.shake, 0.1 + 0.2 * TH.pw); }
  const L = TH.lock;
  if (L && (L === game.boss || game.targets.includes(L))) {
    const sp = Math.hypot(TH.vx, TH.vy), tx = L.x - TH.x, ty = L.y - TH.y, d = Math.hypot(tx, ty) || 1, k = Math.min(1, dt * (3 + 5 * TH.pw));
    TH.vx += (tx / d * sp - TH.vx) * k; TH.vy += (ty / d * sp - TH.vy) * k;
  } else { TH.lock = null; TH.vy -= (TH.push ? 0 : 1.4) * worldScale * dt; }
  const dr = Math.exp(-dt * 0.5); TH.vx *= dr; TH.vy *= dr;
  TH.x += TH.vx * dt; TH.y += TH.vy * dt;
  TH.tr.push(TH.x, TH.y); if (TH.tr.length > 30) TH.tr.splice(0, 2);
  if (Math.random() < 0.9) { const a = Math.random() * TAU, s = (30 + Math.random() * 90) * fxPr; addSpark(toSX(TH.x), toSY(TH.y), -TH.vx / halfW * 40 * fxPr + Math.cos(a) * s, TH.vy / halfH * 40 * fxPr + Math.sin(a) * s, 0.25 + Math.random() * 0.3, 0.7); }
  if (gamePlaying()) {
    const hr = (0.35 + 0.3 * TH.pw) * worldScale;
    for (const T of game.targets) { if (TH.hitSet.has(T) || Math.hypot(T.x - TH.x, T.y - TH.y) > T.r + hr) continue; TH.hitSet.add(T); throwHit(T, false); if (TH.hits >= TH.pierce) break; }
    const B = game.boss; if (B && !TH.hitSet.has(B) && TH.hits < TH.pierce && Math.hypot(B.x - TH.x, B.y - TH.y) < B.r + hr) { TH.hitSet.add(B); throwHit(B, true); TH.hits = TH.pierce; }
    for (const b of game.bolts) if (b.hp > 0 && Math.hypot(b.x - TH.x, b.y - TH.y) < b.r + hr) { b.hp = 0; impact(b.x, b.y, 'fire', 0.3); }
  }
  if (TH.hits >= TH.pierce) { TH.blown = true; throwEnd(); return; }
  if (Math.abs(TH.x) > halfW * 0.94 || Math.abs(TH.y) > halfH * 0.94 || TH.t > 1.3) throwEnd();
}
function throwHit(T, isB) {
  TH.hits++; const pw = TH.pw;
  if (isB) bossHit(T, 0.04 + 0.06 * pw, 0.5 + 0.5 * pw, TH.push ? 'light' : 'fire');
  else if (T.runeOnly) T.wob = 1;
  else {
    T.wob = 1;
    if (T.armor > 0) { if (pw > 0.45) { T.armor = 0; gamePop(T.x, T.y + T.r, 'zırh kırıldı', '#9fd8ff'); glass(0.2, 1100); } else T.armor = Math.max(0, T.armor - 0.7); }
    else T.hp -= (0.9 + 1.3 * pw) * (game.fx.power > 0 ? 2 : 1);
    T.kbx = TH.vx * 0.12; T.kby = TH.vy * 0.12; T.kbT = 0.3;
  }
  if (TH.hits === 2) gamePop(T.x, T.y - T.r * 1.5, 'delip geçti', '#ffae3a', true);
  if (TH.hits === 3) { gamePop(T.x, T.y - T.r * 1.5, 'üçünü birden!', '#ffd54a', true); addMana(0.08); }
  throwBlast(T.x, T.y, 0.55 + 0.5 * pw, true);
}
function throwBlast(x, y, pw, hit) {
  const col = sealCols();
  fxBurst(x, y, pw); impact(x, y, TH.push ? 'light' : 'fire', 0.5 + 0.7 * pw);
  shock(x, y, (1 + 1.3 * pw) * worldScale, col[1], 0.55); shock(x, y, (0.45 + 0.5 * pw) * worldScale, '#ffffff', 0.3);
  hitstop(hit ? 0.045 + 0.05 * pw : 0.025); FX.flash = Math.max(FX.flash, 0.08 + 0.14 * pw);
  if (S.shake) FX.shake = Math.max(FX.shake, 0.2 + 0.35 * pw);
  sndAt = x; boom(0.28 + 0.35 * pw, hit ? 56 : 74); crackle(0.14 + 0.1 * pw, 0.5, 34, 1.5); if (hit) glass(0.14, 1500); sndAt = null;
  buzz(hit ? [25, 20, 45] : 22);
  const rr = (1 + 1.1 * pw) * worldScale;
  for (let i = 0; i < count; i++) {
    const j = i * 3, dx = pos[j] - x, dy = pos[j + 1] - y, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1, q = (9 + PA[i] * 16) * worldScale * pw / d; vel[j] += dx * q; vel[j + 1] += dy * q; vel[j + 2] += (PB[i] - 0.5) * 12 * worldScale * pw; }
  }
}
function throwEnd() {
  if (!TH.on) return;
  TH.on = false;
  if (!TH.blown && TH.fired) { const x = Math.max(-halfW * 0.9, Math.min(halfW * 0.9, TH.x)), y = Math.max(-halfH * 0.9, Math.min(halfH * 0.9, TH.y)); throwBlast(x, y, 0.35 + 0.5 * TH.pw, false); }
}

// one power for every gesture: in the game each does its own job, outside it each still shows its own effect
function mvTargets() { return game.targets.filter(T => !T.runeOnly); }
function mvNearest(x, y) { let b = null, bd = 1e9; for (const T of game.targets) { if (T.runeOnly) continue; const d = Math.hypot(T.x - x, T.y - y); if (d < bd) { bd = d; b = T; } } return b || game.boss || null; }
// a dark bolt sent back as a fire arrow at the nearest seal
function mvParry(b, label) {
  const T = mvNearest(b.x, b.y), dx = T ? T.x - b.x : 0, dy = T ? T.y - b.y : 1, d = Math.hypot(dx, dy) || 1, sp = 8 * worldScale;
  rune.arrows.push({ x: b.x, y: b.y, vx: dx / d * sp, vy: dy / d * sp, tg: T, t: 0.2, tr: [] });
  game.score += 10; addMana(0.06); gamePop(b.x, b.y + 0.35 * worldScale, label, '#ffd08a', true);
  sndAt = b.x; bell(1975.5, 0.09, 0.5); whoosh(0.16, 0.16, 4200, 1600); sndAt = null; hitstop(0.04);
}
function meteor() {
  const ws = worldScale, g = gamePlaying();
  let tx = ctl.cx + (Math.random() - 0.5) * 4 * ws, ty = ctl.cy + (Math.random() - 0.5) * 2.4 * ws, T = null;
  if (g) { const c = mvTargets().filter(o => o.age > 0.3); if (c.length) { T = c[(Math.random() * c.length) | 0]; tx = T.x; ty = T.y; } }
  tx = Math.max(-halfW * 0.92, Math.min(halfW * 0.92, tx)); ty = Math.max(-halfH * 0.85, Math.min(halfH * 0.7, ty));
  MV.streaks.push({ x0: tx + (Math.random() - 0.5) * 1.6 * ws, y0: halfH * 1.05, x1: tx, y1: ty, t: 0, life: 0.2 + Math.random() * 0.08, T, hit: false });
}
function strike() {
  const g = gamePlaying();
  let x = (Math.random() - 0.5) * 1.6 * halfW, y = (Math.random() - 0.4) * 1.2 * halfH, T = null, b = null;
  if (g) {
    if (game.bolts.length && Math.random() < 0.5) { b = game.bolts[(Math.random() * game.bolts.length) | 0]; x = b.x; y = b.y; }
    else { const c = mvTargets(); if (c.length) { T = c[(Math.random() * c.length) | 0]; x = T.x; y = T.y; } else if (game.boss) { T = game.boss; x = T.x; y = T.y; } }
  }
  MV.strikes.push({ x0: x + (Math.random() - 0.5) * 2 * worldScale, y0: halfH * 1.05, x1: x, y1: y, t: 0, life: 0.34 });
  if (b) { b.hp = 0; } else if (T) { if (T === game.boss) bossHit(T, 0.025, 0.4, 'bolt'); else spellHit(T, 0.5, true, 'bolt'); } else impact(x, y, 'bolt', 0.4);
  FX.flash = Math.max(FX.flash, 0.1);
  sndAt = x; zap(0.1); crackle(0.12, 0.22, 26, 2); boom(0.1, 95); sndAt = null;
}
function gust() {
  const ws = worldScale, x = ctl.cx, y = ctl.cy;
  MV.gusts.push({ x, y, t: 0, life: 0.6 });
  for (let k = 0; k < 18 * Math.max(0.4, S.sparks); k++) { const side = k % 2 ? 1 : -1, a = (Math.random() - 0.5) * 1.2 + (side > 0 ? 0 : Math.PI), s = (260 + Math.random() * 300) * fxPr; elemP(toSX(x), toSY(y), Math.cos(a) * s, Math.sin(a) * s, 0.5 + Math.random() * 0.3, 'wind'); }
  sndAt = x; whoosh(0.2, 0.32, 360, 1500); sndAt = null;
  if (!gamePlaying()) return;
  const R2 = 4.6 * ws;
  for (const T of game.targets) {
    const dx = T.x - x, dy = T.y - y, d = Math.hypot(dx, dy) || 1; if (d > R2) continue;
    const f = (1 - d / R2) * 7 * ws; T.kbx = dx / d * f; T.kby = dy / d * f; T.kbT = 0.4; T.wob = 1;
    if (!T.runeOnly && T.armor <= 0) T.hp -= 0.12;
  }
  for (const b of game.bolts) if (b.hp > 0 && Math.hypot(b.x - x, b.y - y) < 3.6 * ws) { b.hp = 0; impact(b.x, b.y, 'wind', 0.3); }
  if (game.boss && Math.hypot(game.boss.x - x, game.boss.y - y) < R2) game.boss.wob = Math.max(game.boss.wob, 0.5);
}
function movesTick(dt, now) {
  throwTick(dt);
  const k = modeKey, g = gamePlaying(), ws = worldScale, cx = ctl.cx, cy = ctl.cy;
  if (k !== MV.key) { MV.key = k; if (k === 'shield') MV.shieldT = time; MV.rainT = 0.12; MV.stormT = 0.3; MV.flapP = (tau * 3.2) % TAU; }
  // knock-back from throws and wing gusts
  if (game.on) { const PB = playBox(), mx = halfW * 0.88; for (const T of game.targets) { if (T.kbT > 0) { T.kbT -= dt; const q = Math.max(0, T.kbT) / 0.4; T.x += T.kbx * q * dt; T.y += T.kby * q * dt; } T.x = Math.max(-mx, Math.min(mx, T.x)); T.y = Math.max(PB.y0, Math.min(PB.y1, T.y)); } }
  if (!dt) return;
  if (k === 'rain') { // shooting stars fall on the seals, one after another
    if ((MV.rainT -= dt) <= 0) { MV.rainT = 0.24 + Math.random() * 0.12; meteor(); }
  } else if (k === 'storm') { // lightning strikes the seals and the boss's shots; the whirl drags every seal around the middle
    if ((MV.stormT -= dt) <= 0) { MV.stormT = 0.55 + Math.random() * 0.35; strike(); }
    if (g) { const a = dt * 0.45, ca = Math.cos(a), sa = Math.sin(a); for (const T of game.targets) { const x = T.x, y = T.y; T.x = x * ca - y * sa; T.y = x * sa + y * ca; } }
  } else if (k === 'wings') { // every beat of the wings is a gust that throws the seals back
    const ph = (tau * 3.2) % TAU, q = Math.PI / 2;
    const crossed = (MV.flapP < q && ph >= q) || (MV.flapP > ph && (ph >= q || MV.flapP < q));
    MV.flapP = ph;
    if (crossed && time - MV.flapT > 0.4) { MV.flapT = time; gust(); }
  } else if (k === 'sword' && g) { // the spinning blade ring cuts what it touches and sends dark bolts back
    const Ro = ctl.ringR * ws * 1.05; let cut = false;
    for (const T of game.targets) {
      const d = Math.hypot(T.x - cx, T.y - cy); if (d > Ro + T.r || time - (T.bladeT || -9) < 0.28) continue;
      T.bladeT = time; T.wob = 1; cut = true;
      if (T.runeOnly) continue;
      if (T.armor > 0) T.armor = Math.max(0, T.armor - 0.35); else T.hp -= 0.32 * (game.fx.power > 0 ? 2 : 1);
      const tx = -(T.y - cy), ty = T.x - cx; rune.cuts.push({ x: T.x, y: T.y, dx: tx, dy: ty, r: T.r, t: 0 });
      sparkLine(T.x - tx * 0.15, T.y - ty * 0.15, T.x + tx * 0.15, T.y + ty * 0.15, 14, 1);
    }
    for (let m = game.bolts.length - 1; m >= 0; m--) { const b = game.bolts[m]; if (b.hp > 0 && Math.hypot(b.x - cx, b.y - cy) < Ro + b.r) { game.bolts.splice(m, 1); mvParry(b, 'geri sekti'); } }
    if (game.boss && Math.hypot(game.boss.x - cx, game.boss.y - cy) < Ro + game.boss.r && time - (game.boss.bladeT || -9) > 0.3) { game.boss.bladeT = time; bossHit(game.boss, 0.008, 0.08, null); cut = true; }
    if (cut && time - MV.bladeS > 0.1) { MV.bladeS = time; bell(2349.3 + Math.random() * 300, 0.05, 0.3); whoosh(0.1, 0.1, 4800, 1800); }
  } else if (k === 'wall' && g) { // the wall of light freezes the seals that touch it and soaks up dark bolts as mana
    const Rw = 1.15 * R * ctl.scale;
    for (const T of game.targets) {
      if (Math.hypot(T.x - cx, T.y - cy) > Rw + T.r || time - (T.wallT || -9) < 1.6) continue;
      T.wallT = time; T.bind = Math.max(T.bind || 0, 1.3); T.wob = 1; impact(T.x, T.y, 'ice', 0.4);
      if (time - MV.wallS > 0.12) { MV.wallS = time; glass(0.12, 2600); }
    }
    for (let m = game.bolts.length - 1; m >= 0; m--) {
      const b = game.bolts[m]; if (b.hp <= 0 || Math.hypot(b.x - cx, b.y - cy) > Rw + b.r) continue;
      game.bolts.splice(m, 1); game.score += 8; addMana(0.07); shock(b.x, b.y, 0.7 * ws, '#9fd8ff', 0.4); gamePop(b.x, b.y, 'emildi', '#9fd8ff');
      sndAt = b.x; glass(0.16, 2100); swell([587.33], 0.04, 0.5); sndAt = null;
    }
  } else if (k === 'palm') { // the chosen shape is a magnet: it pulls power-ups in and slowly fills the mana bar
    MV.orb += dt;
    if (g) {
      addMana(0.012 * dt);
      for (const P of game.pows) { const dx = cx - P.x, dy = cy - P.y, d = Math.hypot(dx, dy) || 1; if (d < 7 * ws) { const s = Math.min(d, 3.2 * ws * dt); P.x += dx / d * s; P.y += dy / d * s; MV.links.push(P.x, P.y); } }
      const Rs = R * ctl.scale; for (const T of game.targets) if (!T.runeOnly && Math.hypot(T.x - cx, T.y - cy) < Rs + T.r) { if (T.armor > 0) T.armor -= dt * 0.5; else T.hp -= dt * 0.6; }
    }
  } else if (k === 'beam' && g) { // the beam between two fingertips burns along its whole length
    let hit = false;
    for (const T of game.targets) { if (T.runeOnly || segDist(T.x, T.y, ctl.bx0, ctl.by0, ctl.bx1, ctl.by1) > T.r * 0.9) continue; hit = true; T.wob = 1; if (T.armor > 0) T.armor -= dt * 1.6; else T.hp -= dt * 2.4 * (game.fx.power > 0 ? 2 : 1); }
    for (const b of game.bolts) if (b.hp > 0 && segDist(b.x, b.y, ctl.bx0, ctl.by0, ctl.bx1, ctl.by1) < b.r * 1.4) { b.hp = 0; hit = true; }
    const B = game.boss; if (B && segDist(B.x, B.y, ctl.bx0, ctl.by0, ctl.bx1, ctl.by1) < B.r) { hit = true; B.wob = Math.max(B.wob, 0.4); if (B.armor > 0) B.armor = Math.max(0, B.armor - dt * 0.25); else B.hp -= dt * 0.03 / B.tough; }
    if (hit && time - MV.beamS > 0.16) { MV.beamS = time; crackle(0.07, 0.14, 10, 1); }
  } else if (k === 'two') { // two hands make a well that pulls the seals in; closed fists crush what it holds
    MV.inflow = Math.min(8, MV.inflow + dt * 40 * Math.max(0.3, S.sparks));
    if (g) {
      const Rg = 5 * ws, pull = ctl.fist > 0.5 ? 1.5 : 0.7;
      for (const T of game.targets) { const dx = cx - T.x, dy = cy - T.y, d = Math.hypot(dx, dy); if (d > Rg || d < 1e-3) continue; T.x += dx * pull * dt; T.y += dy * pull * dt; if (ctl.fist > 0.5 && !T.runeOnly && d < 1.2 * ws) { if (T.armor > 0) T.armor -= dt * 0.8; else T.hp -= dt * 0.9; } }
    }
  } else if (k === 'sigil' && g) { // the mandala dissolves the dark bolts that enter it
    const mR = R * ctl.scale * 1.3;
    for (let m = game.bolts.length - 1; m >= 0; m--) { const b = game.bolts[m]; if (b.hp > 0 && Math.hypot(b.x - cx, b.y - cy) < mR) { game.bolts.splice(m, 1); addMana(0.04); game.score += 6; impact(b.x, b.y, 'light', 0.35); } }
  }
  // meteors land
  for (const s of MV.streaks) if (!s.hit && s.t >= s.life) {
    s.hit = true; impact(s.x1, s.y1, 'light', 0.35);
    if (s.T && game.targets.includes(s.T)) spellHit(s.T, 0.32, false, null);
    sndAt = s.x1; bell(1568 + Math.random() * 700, 0.04, 0.35); crackle(0.05, 0.08, 6, 1); sndAt = null;
  }
}
function movesDraw(c, dt, lw) {
  const sc = sealCols(), m = Math.max(0.25, S.magic), ws = worldScale;
  // the throw: hand draws back, then a comet with a burning tail
  if (TH.on) {
    if (!TH.fired) {
      const u = TH.t / TH_WIND, x = toSX(TH.x0), y = toSY(TH.y0);
      c.beginPath(); c.arc(x, y, toSL(ws * (0.9 - 0.6 * u)), 0, TAU); fireStroke(c, sc, 0.9, lw * 2);
    } else if (TH.tr.length >= 4) {
      const p = new Path2D(), tr = TH.tr; p.moveTo(toSX(tr[0]), toSY(tr[1])); for (let i = 2; i < tr.length; i += 2) p.lineTo(toSX(tr[i]), toSY(tr[i + 1]));
      const w = lw * (2 + 4 * TH.pw);
      c.strokeStyle = sc[0]; c.globalAlpha = 0.3 * m; c.lineWidth = w * 4; c.stroke(p);
      c.strokeStyle = sc[1]; c.globalAlpha = 0.85; c.lineWidth = w * 1.6; c.stroke(p);
      c.strokeStyle = sc[2]; c.globalAlpha = 1; c.lineWidth = w * 0.6; c.stroke(p);
      const x = toSX(TH.x), y = toSY(TH.y), r = toSL(ws * (0.28 + 0.25 * TH.pw)) * (0.9 + 0.2 * Math.random());
      const gg = c.createRadialGradient(x, y, 0, x, y, r * 2.2); gg.addColorStop(0, 'rgba(255,255,255,0.95)'); gg.addColorStop(0.3, sc[1]); gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.9; c.fillStyle = gg; c.beginPath(); c.arc(x, y, r * 2.2, 0, TAU); c.fill();
    }
  }
  // shooting stars
  for (let i = MV.streaks.length - 1; i >= 0; i--) {
    const s = MV.streaks[i]; s.t += dt; const u = Math.min(1, s.t / s.life), fade = s.t > s.life ? 1 - (s.t - s.life) / 0.2 : 1;
    if (fade <= 0) { MV.streaks.splice(i, 1); continue; }
    const hx = s.x0 + (s.x1 - s.x0) * u, hy = s.y0 + (s.y1 - s.y0) * u, tu = Math.max(0, u - 0.35);
    c.beginPath(); c.moveTo(toSX(s.x0 + (s.x1 - s.x0) * tu), toSY(s.y0 + (s.y1 - s.y0) * tu)); c.lineTo(toSX(hx), toSY(hy));
    glowStroke(c, '#c8ffe6', 0.9 * fade, lw * 1.6);
    if (s.t <= s.life && Math.random() < 0.7) addSpark(toSX(hx), toSY(hy), (Math.random() - 0.5) * 60 * fxPr, -(40 + Math.random() * 80) * fxPr, 0.3, -0.2);
  }
  // lightning
  for (let i = MV.strikes.length - 1; i >= 0; i--) {
    const s = MV.strikes[i]; s.t += dt; const u = s.t / s.life; if (u >= 1) { MV.strikes.splice(i, 1); continue; }
    c.beginPath(); c.moveTo(toSX(s.x0), toSY(s.y0));
    for (let k = 1; k <= 10; k++) { const v = k / 10, j = k < 10 ? (Math.random() - 0.5) * 0.5 * ws : 0; c.lineTo(toSX(s.x0 + (s.x1 - s.x0) * v + j), toSY(s.y0 + (s.y1 - s.y0) * v)); }
    const a = (1 - u) * (0.6 + 0.4 * Math.random());
    c.strokeStyle = '#3a6cff'; c.globalAlpha = 0.3 * a; c.lineWidth = lw * 8; c.stroke();
    c.strokeStyle = '#9fe6ff'; c.globalAlpha = 0.85 * a; c.lineWidth = lw * 2.6; c.stroke();
    c.strokeStyle = '#ffffff'; c.globalAlpha = a; c.lineWidth = lw * 1.1; c.stroke();
  }
  // wing gusts: two crescents sweep out from the hand
  for (let i = MV.gusts.length - 1; i >= 0; i--) {
    const q = MV.gusts[i]; q.t += dt; const u = q.t / q.life; if (u >= 1) { MV.gusts.splice(i, 1); continue; }
    const x = toSX(q.x), y = toSY(q.y), r = toSL(ws * (0.8 + 3.6 * (1 - Math.pow(1 - u, 2))));
    c.beginPath(); c.arc(x, y, r, -0.9, 0.9); c.moveTo(x - r * Math.cos(0.9), y - r * Math.sin(0.9)); c.arc(x, y, r, Math.PI - 0.9, Math.PI + 0.9);
    fireStroke(c, ['#6a4aff', '#d6c8ff', '#ffffff'], (1 - u) * 0.8, lw * (1 + 2 * (1 - u)));
  }
  // the shape's magnet: thin threads to the power-ups it pulls, and three small moons around the hand
  if (MV.links.length) { c.beginPath(); for (let i = 0; i < MV.links.length; i += 2) { c.moveTo(toSX(ctl.cx), toSY(ctl.cy)); c.lineTo(toSX(MV.links[i]), toSY(MV.links[i + 1])); } c.setLineDash([4 * fxPr, 6 * fxPr]); glowStroke(c, sc[1], 0.5, lw); c.setLineDash([]); MV.links.length = 0; }
  if (modeKey === 'palm' && S.magic > 0.05) {
    const Rr = toSL(R * ctl.scale * 1.2), x = toSX(ctl.cx), y = toSY(ctl.cy);
    for (let k = 0; k < 3; k++) { const a = MV.orb * (1.1 + 0.25 * k) + k * TAU / 3, ox = x + Math.cos(a) * Rr, oy = y + Math.sin(a) * Rr * 0.45; c.beginPath(); c.arc(ox, oy, 3.2 * fxPr, 0, TAU); glowStroke(c, sc[k % 2], 0.85 * m, lw * 2); }
  }
  // two hands: motes stream into the well between them
  if (modeKey === 'two') {
    const x = toSX(ctl.cx), y = toSY(ctl.cy);
    while (MV.inflow >= 1) { MV.inflow--; const a = Math.random() * TAU, r = toSL(ws * (2 + Math.random() * 2.5)); elemP(x + Math.cos(a) * r, y + Math.sin(a) * r, -Math.cos(a) * r / 0.5 - Math.sin(a) * r * 0.8, -Math.sin(a) * r / 0.5 + Math.cos(a) * r * 0.8, 0.45, ctl.fist > 0.5 ? 'fire' : 'wind', true); }
  } else MV.inflow = 0;
}

function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = last ? now - last : 16.7;
  idleSkip = !camOn && !touch.active && now - lastInteract > 45000;
  frameN++;
  if (idleSkip && perf.refresh > 60 ? frameN % 4 : idleSkip ? frameN % 2 : 0) return; // save battery when idle
  last = now;
  const dt = Math.min(rawDt, 50) / 1000, sdt = (FX.slow > 0 ? dt * 0.3 : dt) * (FX.stop > 0 ? 0.05 : 1);
  if (FX.slow > 0) FX.slow -= dt;
  if (FX.stop > 0) FX.stop -= dt;
  detect(now);
  updateControl(dt, now);
  step(sdt, now);
  gameTick(sdt);
  movesTick(sdt, now);
  render();
  fxDraw(dt, now);
  audioTick(dt, now);
  perfTick(now, rawDt);
}

// ---------------------------------------------------------------- input: touch / mouse fallback
function screenToWorld(cx, cy, out) { out[0] = (cx / W * 2 - 1) * halfW; out[1] = (1 - cy / H * 2) * halfH; }
let holdTimer = 0;
function onDown(e) {
  if (e.target.closest && e.target.closest('.bar,.sheet,.intro,.scrim,.menuBtn,.go,.tutBox')) return;
  if (game.paused) { game.paused = false; game.autoP = false; }
  lastInteract = performance.now(); document.body.classList.remove('idle');
  touch.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const now = performance.now();
  if (touch.pts.size === 1) {
    screenToWorld(e.clientX, e.clientY, tmp); touch.x = tmp[0]; touch.y = tmp[1];
    touch.active = true; touch.hold = false; touch.moved = false; touch.downT = now; touch.sx = e.clientX; touch.sy = e.clientY;
    if (now - touch.lastTap < 320) { touch.rainUntil = now + 1800; touch.lastTap = 0; } else touch.lastTap = now;
    clearTimeout(holdTimer); holdTimer = setTimeout(() => { if (touch.active && !touch.moved) touch.hold = true; }, 320);
  } else if (touch.pts.size === 2) {
    if (rune.on && rune.pts.length) runeCancel(now);
    const [a, b] = [...touch.pts.values()];
    touch.pinch0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; touch.scale0 = touch.scale; touch.ang0 = Math.atan2(b.y - a.y, b.x - a.x);
  }
}
function onMove(e) {
  if (!touch.pts.has(e.pointerId)) return;
  touch.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastInteract = performance.now();
  if (touch.pts.size >= 2) {
    const [a, b] = [...touch.pts.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    touch.scale = Math.max(0.3, Math.min(3, touch.scale0 * d / touch.pinch0));
    let da = ang - touch.ang0; da = Math.atan2(Math.sin(da), Math.cos(da)); touch.ang0 = ang;
    ctl.rollV = Math.max(-9, Math.min(9, ctl.rollV - da * 25));
    screenToWorld((a.x + b.x) / 2, (a.y + b.y) / 2, tmp); touch.x = tmp[0]; touch.y = tmp[1];
  } else {
    if (Math.hypot(e.clientX - touch.sx, e.clientY - touch.sy) > 10) touch.moved = true;
    screenToWorld(e.clientX, e.clientY, tmp); touch.x = tmp[0]; touch.y = tmp[1];
  }
}
function onUp(e) {
  const now = performance.now();
  if (touch.pts.size === 1 && touch.active && now - touch.downT < 380 && touch.sy - e.clientY > H * 0.16 && Math.abs(e.clientX - touch.sx) < (touch.sy - e.clientY) * 1.2) {
    const ddx = (e.clientX - touch.sx) / W * 2 * halfW, ddy = (touch.sy - e.clientY) / H * 2 * halfH, sp = Math.hypot(ddx, ddy) / Math.max(0.05, (now - touch.downT) / 1000);
    const s0 = [0, 0]; screenToWorld(touch.sx, touch.sy, s0); throwLaunch(s0[0], s0[1], ddx, ddy, 0.3 + sp / worldScale / 14, false); touch.rainUntil = 0; touch.lastTap = 0;
  }
  touch.pts.delete(e.pointerId);
  if (touch.pts.size === 0 && touch.active) { touch.active = false; touch.hold = false; touch.release = performance.now(); clearTimeout(holdTimer); }
}

// ---------------------------------------------------------------- UI wiring
function closeSheets() { document.querySelectorAll('.sheet.show').forEach(s => s.classList.remove('show')); $('#scrim').classList.remove('show'); document.body.classList.remove('tuning'); sheetOpen = false; }
function toggleSheet(id) {
  const s = $(id), open = s.classList.contains('show'); closeSheets();
  if (!open) { s.classList.add('show'); $('#scrim').classList.add('show'); sheetOpen = true; }
}
// ---------------------------------------------------------------- first run tutorial and hand calibration
// three short steps with pictures only: show the hand, close and open it, draw the V rune. Skippable, replayable from Ayar
const tut = { on: false, step: 0, t0: 0, seen: 0, done: 0, touchMode: false };
const TUT = [
  { ic: '✋', tx: 'Elini kameraya göster', txT: 'Ekrana dokun ve parmağını gezdir' },
  { ic: '✊ ➜ ✋', tx: 'Elini kapat, biraz tut, sonra aç', txT: 'Ekrana basılı tut, sonra bırak' },
  { ic: '☝️', tx: 'Havaya bu şekli çiz', txT: 'Parmağınla bu şekli çiz' }
];
function tutEl() {
  let el = $('#tut');
  if (!el) {
    el = document.createElement('div'); el.id = 'tut'; el.className = 'tut';
    el.innerHTML = '<div class="tutBox"><b class="tutIc"></b><p class="tutTx"></p><div><small class="tutN"></small><button class="ghost tutSkip">Geç</button></div></div>';
    document.body.appendChild(el);
    el.querySelector('.tutSkip').onclick = () => { if (calib.on) calibEnd(true); else tutEnd(true); };
  }
  return el;
}
function tutShow(ic, tx, n, skip = true) {
  const el = tutEl(); el.querySelector('.tutIc').textContent = ic; el.querySelector('.tutTx').textContent = tx;
  el.querySelector('.tutN').textContent = n; el.querySelector('.tutSkip').style.display = skip ? '' : 'none'; el.classList.add('show');
}
function tutHide() { const el = $('#tut'); if (el) el.classList.remove('show'); }
function tutMaybe() { let seen = true; try { seen = !!localStorage.getItem('kf-tut8'); } catch (e) {} if (seen) return false; tutStart(false); return true; }
function tutStart(touchMode) { if (calib.on) return; tut.on = true; tut.step = 0; tut.seen = 0; tut.done = 0; tut.touchMode = touchMode; tutStep(); }
function tutStep() { const s = TUT[tut.step]; tut.t0 = performance.now(); tutShow(s.ic, tut.touchMode ? s.txT : s.tx, (tut.step + 1) + ' / ' + TUT.length); }
function tutNext() {
  bell(587.33 * NOTE(tut.step * 2), 0.07, 0.9); swell([293.66, 440], 0.05, 0.8);
  if (++tut.step >= TUT.length) { tut.on = false; tut.done = performance.now(); tutShow('✨', 'Hazırsın. Diğer şekiller Hareket bölümünde.', '', false); setTimeout(tutHide, 2600); try { localStorage.setItem('kf-tut8', '1'); } catch (e) {} }
  else tutStep();
}
function tutEnd(skipped) { tut.on = false; tutHide(); try { localStorage.setItem('kf-tut8', '1'); } catch (e) {} if (skipped) msg('Tanıtımı Ayar bölümünden yeniden açabilirsin.', false, 2600); }
function tutHit(ev) { if (!tut.on || performance.now() - tut.t0 < 400) return; if ((tut.step === 1 && ev === 'burst') || (tut.step === 2 && ev === 'rune')) tutNext(); }
// drawn on the spell layer every frame: step checks, the dashed V to trace, and the calibration frame
function tutDraw(c, now, lw) {
  const w = fxc.width, h = fxc.height;
  if (calib.on && calib.n) {
    const x0 = calib.x0 * w, x1 = calib.x1 * w, y0 = calib.y0 * h, y1 = calib.y1 * h;
    c.beginPath(); c.rect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0)); glowStroke(c, '#ffd27a', 0.7, lw * 1.6);
    const u = Math.min(1, (now - calib.t0) / CALIB_MS); c.beginPath(); c.arc(w / 2, h * 0.5, 26 * fxPr, -Math.PI / 2, -Math.PI / 2 + TAU * u); glowStroke(c, '#ffffff', 0.8, lw * 2);
  }
  if (!tut.on) return;
  if (tut.step === 0) {
    const ok = tut.touchMode ? touch.active : (hands[0].present || hands[1].present);
    if (ok) { tut.seen += 16; if (tut.seen > 600) tutNext(); } else tut.seen = Math.max(0, tut.seen - 8);
  } else if (tut.step === 2) {
    const s = Math.min(w, h) * 0.17, cx = w / 2, cy = h * 0.42, P = RUNES.v.p;
    c.beginPath(); pathRune(c, 'v', cx, cy, s * 2); c.setLineDash([8 * fxPr, 10 * fxPr]); c.lineDashOffset = -time * 40 * fxPr; glowStroke(c, RUNES.v.c, 0.55, lw * 2); c.setLineDash([]);
    const u = (time * 0.55) % 1, seg = u < 0.5 ? 0 : 2, v = (u < 0.5 ? u : u - 0.5) * 2;
    const px = cx + (P[seg] + (P[seg + 2] - P[seg]) * v) * s * 2, py = cy - (P[seg + 1] + (P[seg + 3] - P[seg + 1]) * v) * s * 2;
    c.beginPath(); c.arc(px, py, 7 * fxPr, 0, TAU); glowStroke(c, '#ffffff', 0.9, lw * 2);
  }
}
const CALIB_MS = 4500;
const calib = { on: false, t0: 0, x0: 1, x1: 0, y0: 1, y1: 0, n: 0 };
function calibSample(x, y) { calib.x0 = Math.min(calib.x0, x); calib.x1 = Math.max(calib.x1, x); calib.y0 = Math.min(calib.y0, y); calib.y1 = Math.max(calib.y1, y); calib.n++; }
function calibStart() {
  if (!camOn) { msg('El ayarı için önce menüdeki El takibi düğmesiyle kamerayı aç.', false, 3500); return; }
  closeSheets(); if (tut.on) tutEnd(false);
  Object.assign(calib, { on: true, t0: performance.now(), x0: 1, x1: 0, y0: 1, y1: 0, n: 0 });
  tutShow('↔ ↕', 'Elini rahatça gidebildiği kadar sağa, sola, yukarı ve aşağı gezdir', 'El ayarı');
  clearTimeout(calib.tm); calib.tm = setTimeout(() => calibEnd(false), CALIB_MS);
}
function calibEnd(cancel) {
  if (!calib.on) return; calib.on = false; clearTimeout(calib.tm); tutHide();
  if (cancel) return;
  if (calib.n < 20) { msg('Elini yeterince göremedim, hassasiyet değişmedi.', true, 3500); return; }
  const ex = Math.max(Math.abs(2 * calib.x0 - 1), Math.abs(2 * calib.x1 - 1)), ey = Math.max(Math.abs(1 - 2 * calib.y0), Math.abs(1 - 2 * calib.y1));
  S.sens = Math.round(Math.max(0.8, Math.min(2, 0.92 / Math.max(0.3, Math.min(ex, ey)))) * 20) / 20;
  hands.forEach(hh => { hh.fx.reset(); hh.fy.reset(); hh.ftx.reset(); hh.fty.reset(); });
  save(); if (uiSync) uiSync(); bell(659.25, 0.08, 1.1);
  msg('El ayarı kaydedildi. Hassasiyet %' + Math.round(S.sens * 100) + '. Ayar bölümünden değiştirebilirsin.', false, 3600);
}
let uiSync = null;
const HAND_LBL = { both: 'Eller: ikisi de', one: 'Eller: yalnızca biri', right: 'Eller: yalnızca sağ', left: 'Eller: yalnızca sol' };
function markRuneIcons() { const ks = ['v', 'a', 'z', 'h', 'i', 's']; document.querySelectorAll('.gmRunes svg path').forEach((pth, j) => { if (ks[j]) pth.style.stroke = RUNES[ks[j]].c; }); }

function buildUI() {
  $('#shapeGrid').innerHTML = SHAPES.map((s, i) => `<button data-i="${i}">${s.name}</button>`).join('');
  $('#palGrid').innerHTML = PALETTES.map((p, i) => `<button data-i="${i}"${p.need && badgesHave().length < p.need ? ' class="lock"' : ''}><i style="background:conic-gradient(${p.c.concat(p.c[0]).join(',')})"></i>${p.need && badgesHave().length < p.need ? '🔒 ' : ''}${p.name}</button>`).join('');
  $('#typeGrid').innerHTML = PTYPES.map((n, i) => `<button data-i="${i}">${n}</button>`).join('');
  const markShape = () => {
    const cur = S.morph ? morph.cur : -1;
    document.querySelectorAll('#shapeGrid button').forEach(b => { const i = +b.dataset.i; b.classList.toggle('on', S.shapes.includes(i)); b.classList.toggle('now', i === cur); });
    $('#shapeName').textContent = S.morph ? SHAPES[morph.cur].name : S.shapes.length > 1 ? 'Karışım' : SHAPES[S.shape].name;
    const m = $('#bSmix'); m.classList.toggle('on', S.smix); m.textContent = S.smix ? 'Şekil karışımı açık' : 'Şekil karışımı kapalı';
    const o = $('#bMorph'); o.classList.toggle('on', S.morph); o.textContent = S.morph ? 'Otomatik dönüşüm açık' : 'Otomatik dönüşüm kapalı';
  };
  const markPal = () => {
    document.querySelectorAll('#palGrid button').forEach(b => b.classList.toggle('on', S.pals.includes(+b.dataset.i)));
    document.querySelectorAll('#typeGrid button').forEach(b => b.classList.toggle('on', S.types.includes(+b.dataset.i)));
    const m = $('#bMix'); m.classList.toggle('on', !!S.mix); m.textContent = S.mix ? 'Karışım modu açık' : 'Karışım modu kapalı';
  };
  const pick = (key, i) => {
    if (key === 'pals' && PALETTES[i].need && badgesHave().length < PALETTES[i].need) { msg(PALETTES[i].name + ' ' + PALETTES[i].need + ' rozetle açılır. Şu an ' + badgesHave().length + ' rozetin var.', false, 3000); return; }
    let a = S[key];
    if (!S.mix) a = [i];
    else if (a.includes(i)) { if (a.length > 1) a = a.filter(x => x !== i); }
    else a = a.concat(i);
    S[key] = a; if (key === 'pals') S.palette = a[0];
    applyPalette(); markPal(); save();
  };
  const shuffle = (n, k) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };
  $('#typeGrid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick('types', +b.dataset.i); });
  $('#bMix').onclick = () => { S.mix = !S.mix; applyPalette(); markPal(); save(); msg(S.mix ? 'Birden çok tür ve renk seçebilirsin.' : 'Tek tür ve tek renk.', false, 2000); };
  $('#bRandom').onclick = () => { S.mix = true; S.types = shuffle(PTYPES.length, 2 + (Math.random() * 2 | 0)); S.pals = shuffle(PALETTES.length, 8).filter(i => !PALETTES[i].need || badgesHave().length >= PALETTES[i].need).slice(0, 2 + (Math.random() * 2 | 0)); S.palette = S.pals[0]; applyPalette(); markPal(); save(); whoosh(0.35, 0.7, 500, 2600); crackle(0.1, 0.5, 20, 1); };
  $('#bGame').onclick = () => { closeSheets(); gameToggle(!game.on); };
  markShape(); markPal();
  $('#shapeGrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
    if (!S.smix) setShape(i);
    else { let a = S.shapes; if (a.includes(i)) { if (a.length > 1) a = a.filter(x => x !== i); } else a = a.concat(i).slice(-6); S.shapes = a; S.shape = a[0]; morph.cur = i; save(); lastF.fill(-1); ctl.energy = Math.max(ctl.energy, 0.9); whoosh(0.3, 0.6, 500, 2000); }
    markShape();
  });
  $('#bSmix').onclick = () => { S.smix = !S.smix; if (!S.smix) S.shapes = S.shapes.slice(0, 1); S.shape = S.shapes[0]; save(); markShape(); msg(S.smix ? 'Birden çok şekle dokun, hepsi iç içe döner.' : 'Tek şekil.', false, 2000); };
  $('#bSrand').onclick = () => { S.smix = true; S.shapes = shuffle(SHAPES.length, 2 + (Math.random() * 2 | 0)); S.shape = S.shapes[0]; morph.cur = S.shape; save(); lastF.fill(-1); ctl.energy = Math.max(ctl.energy, 1); markShape(); whoosh(0.35, 0.7, 500, 2600); crackle(0.1, 0.5, 20, 1); };
  $('#bMorph').onclick = () => { S.morph = !S.morph; morph.t = 0; morph.cur = S.shapes[0]; lastF.fill(-1); save(); markShape(); msg(S.morph ? (S.shapes.length > 1 ? 'Seçtiğin şekiller sırayla birbirine dönüşür.' : 'Bütün şekiller sırayla birbirine dönüşür.') : 'Otomatik dönüşüm kapandı.', false, 2200); };
  $('#palGrid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick('pals', +b.dataset.i); });
  window.__markShape = markShape;

  // settings: each slider says what it does, shows its value, and the sheet fades away while you drag so you see the effect live
  const pct = v => Math.round(v * 100) + '%', offPct = v => v > 0 ? Math.round(v * 100) + '%' : 'Kapalı';
  const FMT = { bloom: offPct, density: v => Math.round(v).toLocaleString('tr-TR'), size: pct, glow: pct, speed: pct, magic: offPct, sparks: offPct, space: offPct, vol: offPct, music: offPct, gmus: offPct, sens: pct, flow: pct, mirror: offPct };
  const sets = [...document.querySelectorAll('#shSet .set')];
  const syncSliders = () => sets.forEach(lb => { const k = lb.dataset.k, inp = lb.querySelector('input'), v = k === 'density' && !renderer ? Math.min(S.density, 3000) : +S[k]; inp.value = v; lb.querySelector('b').textContent = FMT[k](v); });
  let tuneT = 0, prevT = 0;
  const tuneOn = lb => { clearTimeout(tuneT); document.body.classList.add('tuning'); sets.forEach(x => x.classList.toggle('active', x === lb)); };
  const tuneOff = () => { clearTimeout(tuneT); tuneT = setTimeout(() => { document.body.classList.remove('tuning'); sets.forEach(x => x.classList.remove('active')); }, 900); };
  sets.forEach(lb => {
    const k = lb.dataset.k, inp = lb.querySelector('input');
    inp.addEventListener('pointerdown', () => tuneOn(lb));
    inp.addEventListener('input', () => {
      tuneOn(lb);
      S[k] = +inp.value; lb.querySelector('b').textContent = FMT[k](S[k]);
      const now = performance.now();
      if (k === 'density') { if (!renderer) S.density = Math.min(S.density, 3000); spawnTo(S.density); count = Math.min(S.density, MAX); perf.lastChange = now; }
      if (k === 'vol') { setVolume(S.vol); if (now - prevT > 260) { prevT = now; whoosh(0.3, 0.35, 900, 2600); crackle(0.12, 0.3, 14, 1); } }
      if (k === 'music') setMusic(S.music);
      if (k === 'magic' || k === 'sparks') FX.preview = now + 1600;
      if (k === 'speed' || k === 'size' || k === 'glow') ctl.energy = Math.max(ctl.energy, 0.6);
      if (k === 'bloom') { bloomAuto = true; bloomOffs = 0; ctl.energy = Math.max(ctl.energy, 0.6); FX.preview = now + 1600; }
      if (k === 'sens' && camOn) hands.forEach(h => { h.fx.reset(); h.fy.reset(); h.ftx.reset(); h.fty.reset(); });
      save();
    });
    for (const ev of ['change', 'pointerup', 'pointercancel', 'touchend']) inp.addEventListener(ev, tuneOff);
  });
  syncSliders(); uiSync = syncSliders;
  if (!renderer) $('#shSet [data-k=density] input').max = 3000;
  const markToggles = () => { $('#bMcol').textContent = S.mcol ? 'Büyü rengi: parçacıklarla aynı' : 'Büyü rengi: ateş turuncusu'; $('#bShake').textContent = S.shake ? 'Sarsıntı ve titreşim açık' : 'Sarsıntı ve titreşim kapalı'; $('#bShake').classList.toggle('on', !!S.shake);
    const bh = $('#bHand'); if (bh) { bh.textContent = HAND_LBL[S.hand]; bh.classList.toggle('on', S.hand !== 'both'); }
    const bc = $('#bCvd'); if (bc) { bc.textContent = S.cvd ? 'Renk dostu büyü renkleri açık' : 'Renk dostu büyü renkleri kapalı'; bc.classList.toggle('on', S.cvd); }
    const bs = $('#bSilent'); if (bs) { bs.textContent = S.silent ? 'Sessiz modda da çal: açık' : 'Sessiz modda da çal: kapalı'; bs.classList.toggle('on', S.silent); }
    const bgh = $('#bGhost'); if (bgh) { bgh.textContent = S.ghost ? 'Hayalet el açık' : 'Hayalet el kapalı'; bgh.classList.toggle('on', S.ghost); }
    const bd = $('#bDebug'); if (bd) { bd.textContent = S.debug ? 'Performans göstergesi açık' : 'Performans göstergesi kapalı'; bd.classList.toggle('on', !!S.debug); }
    markRuneIcons(); };
  if ($('#bSilent')) $('#bSilent').onclick = () => { S.silent = !S.silent; save(); markToggles(); setAudioSession(); msg(S.silent ? 'iPhone sessiz moddayken de ses çalar. Bu sırada başka uygulamadaki müzik durur.' : 'Sessiz anahtar sesi kapatır, başka uygulamadaki müzik çalmaya devam eder.', false, 3600); };
  if ($('#bGhost')) $('#bGhost').onclick = () => { S.ghost = !S.ghost; save(); markToggles(); };
  if ($('#bDebug')) $('#bDebug').onclick = () => { S.debug = !S.debug; save(); markToggles(); hudTick(); };
  $('#bMcol').onclick = () => { S.mcol = S.mcol ? 0 : 1; save(); markToggles(); FX.preview = performance.now() + 1600; };
  $('#bShake').onclick = () => { S.shake = !S.shake; save(); markToggles(); if (S.shake) fxBurst(ctl.cx, ctl.cy, 0.4); };
  if ($('#bHand')) $('#bHand').onclick = () => { const o = ['both', 'one', 'right', 'left']; S.hand = o[(o.indexOf(S.hand) + 1) % o.length]; save(); markToggles();
    msg(S.hand === 'both' ? 'İki el de takip edilir.' : S.hand === 'one' ? 'Yalnızca kameraya en yakın el takip edilir.' : 'Yalnızca ' + (S.hand === 'right' ? 'sağ' : 'sol') + ' elin takip edilir.', false, 2400); };
  if ($('#bCvd')) $('#bCvd').onclick = () => { S.cvd = !S.cvd; applyCvd(); save(); markToggles(); msg(S.cvd ? 'Büyü renkleri renk körlüğünde de ayırt edilebilen renklere geçti. Görünüm bölümünde Renk dostu paleti de var.' : 'Büyü renkleri eski haline döndü.', false, 3200); };
  if ($('#bCalib')) $('#bCalib').onclick = () => calibStart();
  if ($('#bTut')) $('#bTut').onclick = () => { closeSheets(); tutStart(!camOn); };
  markToggles();

  $('#bCam').onclick = async () => { closeSheets(); if (camOn) { camPause(); msg('El takibi kapandı.', false, 1800); } else await startCamera(); };
  $('#bMenu').onclick = () => { const open = document.body.classList.toggle('menu'); if (!open) closeSheets(); };
  $('#bShape').onclick = () => toggleSheet('#shShape');
  $('#bPal').onclick = () => toggleSheet('#shPal');
  $('#bSet').onclick = () => toggleSheet('#shSet');
  $('#bHelp').onclick = () => toggleSheet('#shHelp');
  $('#scrim').addEventListener('pointerdown', closeSheets);
  const fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  $('#bFs').onclick = () => {
    if (!fsOK) { msg('iPhone’da tam ekran için Paylaş > Ana Ekrana Ekle ile aç.', false, 4500); return; }
    const d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (p && p.catch) p.catch(() => {}); }
  };
  $('#bReset').onclick = () => {
    S = { ...DEF }; if (RM) { S.shake = false; S.bloom = 0.3; } bloomAuto = true; bloomOffs = 0; applyCvd(); fixLooks(); fixShapes(); save(); syncSliders(); markToggles(); applyPalette(); markPal(); setShape(0); markShape();
    count = Math.min(S.density, renderer ? MAX : 3000); ctl.roll = 0; ctl.rollV = 0; touch.scale = 1; scatter(); setVolume(S.vol); setMusic(S.music); msg('Ayarlar varsayılana döndü.', false, 1500);
  };
  $('#goAgain').onclick = () => { hideGameOver(); gameStart(game.pick); };
  $('#goModes').onclick = () => showGameMenu();
  $('#goClose').onclick = () => gameToggle(false);
  $('#gmList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) gameStart(b.dataset.m); });
  $('#gmClose').onclick = () => gameToggle(false);
  $('#goCam').onclick = async () => { $('#intro').classList.add('hide'); const ok = await startCamera(); if (ok && !tut.on) setTimeout(() => { if (!localStorage.getItem('kf-help7')) { toggleSheet('#shHelp'); try { localStorage.setItem('kf-help7', '1'); } catch (e) {} } }, 400); };
  $('#goTouch').onclick = () => { $('#intro').classList.add('hide'); msg('Sürükle, basılı tut, çift dokun.', false, 3000); };

  addEventListener('pointerdown', onDown, { passive: true });
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  const KEYS = { '1': 'shield', '2': 'rain', '3': 'throw', '4': 'wall', '5': 'wings', '6': 'storm', '7': 'fist', '8': 'sigil', k: 'shield', m: 'sigil', r: 'rain', t: 'throw', b: 'wall', w: 'wings', f: 'storm', g: 'sword', y: 'fist' };
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    lastInteract = performance.now(); document.body.classList.remove('idle');
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { setShape((S.shape + (e.key === 'ArrowRight' ? 1 : SHAPES.length - 1)) % SHAPES.length); markShape(); }
    else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { nova(); fxBurst(ctl.cx, ctl.cy, 0.6); releaseSound(0.6); } }
    else if (e.key === '9' || e.key.toLowerCase() === 'p') { if (!e.repeat) spawnPortal(ctl.cx + (Math.random() - 0.5) * 2 * worldScale, ctl.cy + (Math.random() - 0.5) * 1.4 * worldScale, (0.7 + Math.random() * 0.6) * worldScale); }
    else if (e.key === '0') { if (!e.repeat) gameToggle(!game.on); }
    else if (e.key === 'Escape') { if (game.on && game.phase === 'play') { game.paused = !game.paused; game.autoP = false; } else if (game.on && (game.phase === 'menu' || game.phase === 'over')) gameToggle(false); }
    else if (e.key === 'Enter' && game.on && (game.phase === 'menu' || game.phase === 'over')) { e.preventDefault(); gameStart(); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { runeCancel(performance.now()); }
    else if (RKEY[e.key.toLowerCase()]) { if (!e.repeat) castRune(RKEY[e.key.toLowerCase()], ctl.cx, ctl.cy); }
    else { const k = KEYS[e.key.toLowerCase()]; if (k === 'throw') { if (!e.repeat) throwLaunch(ctl.cx, ctl.cy, (Math.random() - 0.5) * 0.6, 1, 0.8, true); } else if (k) { kb.key = k; kb.until = performance.now() + (e.repeat ? 400 : 2600); } }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
  setInterval(() => { if (!camOn && performance.now() - lastInteract > 8000 && $('#intro').classList.contains('hide')) document.body.classList.add('idle'); }, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && landmarker && camOn) { HT.lost = HT.lost || false; lastVideoTime = -1; } if (stream) stream.getVideoTracks().forEach(t => { t.enabled = !document.hidden; }); if (document.hidden) { last = 0; chargeStop(); if (game.on && game.phase === 'play') game.paused = true; if (snd.ctx) snd.ctx.suspend().catch(() => {}); } else if (snd.ctx && (S.vol > 0 || S.music > 0)) audioUnlock(); });
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, audioUnlock, { capture: true, passive: true });
}

function setShape(i) {
  S.shape = i; S.shapes = [i]; morph.cur = i; morph.t = 0; save(); lastF.fill(-1); ctl.energy = Math.max(ctl.energy, 0.9);
  whoosh(0.35, 0.7, 500, 2000);
}
function scatter() { for (let i = 0; i < MAX * 3; i++) vel[i] += (Math.random() - 0.5) * 18 * worldScale; }
function spawnTo(n) {
  // new particles appear around the current centre instead of a stale position
  for (let i = count; i < Math.min(n, MAX); i++) {
    const j = i * 3; pos[j] = ctl.cx + (Math.random() - 0.5) * 0.5; pos[j + 1] = ctl.cy + (Math.random() - 0.5) * 0.5; pos[j + 2] = (Math.random() - 0.5) * 0.5;
    vel[j] = (Math.random() - 0.5) * 6; vel[j + 1] = (Math.random() - 0.5) * 6; vel[j + 2] = (Math.random() - 0.5) * 6;
  }
}

function onResize() {
  computeView(); updateVideoScale();
  if (renderer) { camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); }
  else if (ctx2d) resize2D();
  fxResize();
}
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 250));
addEventListener('pagehide', e => { if (!e.persisted) stopCamera(); });


// ---------------------------------------------------------------- v22: gesture feedback, personal gestures, spell book, daily run, health overlay
let GR = Math.random; // the game's dice: seeded in the daily run so everyone gets the same waves
function seedRng(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return rng(h >>> 0); }
function dayKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayNo() { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 1)) / 864e5) + 1; }
function lsGet(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

// one gesture list for the spell book, the practice and the teaching
const GESTS = [
  { k: 'shield', g: 'palm', ic: '✋', n: 'Kalkan', how: 'Elini aç, avucun kameraya baksın.' },
  { k: 'point', g: 'point', ic: '☝️', n: 'Akış ve rün', how: 'Yalnızca işaret parmağını uzat. Havada çiz.' },
  { k: 'fist', g: 'fist', ic: '✊', n: 'Güç topla', how: 'Yumruğunu sık, tut, sonra aç: patlama.' },
  { k: 'sword', g: 'sword', ic: '✌️', n: 'Bıçak halkası', how: 'İşaret ve orta parmak birlikte.' },
  { k: 'wings', g: 'three', ic: '🖖', n: 'Kanatlar', how: 'İşaret, orta ve yüzük parmağı açık, başparmak kapalı.' },
  { k: 'wall', g: 'ok', ic: '👌', n: 'Bariyer', how: 'Başparmakla işaret parmağının ucunu birleştir.' },
  { k: 'rain', g: 'thumb', ic: '👍', n: 'Yağmur', how: 'Yumruk, yalnızca başparmak yukarı.' },
  { k: 'storm', g: 'shaka', ic: '🤙', n: 'Fırtına', how: 'Başparmak ve serçe parmak açık.' },
  { k: 'palm', g: 'rock', ic: '🤘', n: 'Şekil mıknatısı', how: 'İşaret ve serçe parmak açık.' },
  { k: 'sigil', g: '', ic: '🙌', n: 'Mandala', how: 'İki elini birden aç.' },
  { k: 'beam', g: '', ic: '👉👈', n: 'Işın', how: 'İki elinle de işaret et.' },
  { k: 'two', g: '', ic: '🤲', n: 'Çekim kuyusu', how: 'İki el, başka bir şekil. Yumrukla ez, çevirerek döndür.' }
];
const GNAME = {}; for (const x of GESTS) if (x.g) GNAME[x.g] = x.ic + ' ' + x.n;
const GST = lsGet('kf-gstat', {});
let gstT = 0;
function gstat(k) { if (!k || k === 'none') return; GST[k] = (GST[k] || 0) + 1; const n = performance.now(); if (n - gstT > 4000) { gstT = n; lsSet('kf-gstat', GST); } if (PRAC.k === k) pracDone(); }

// a hand pose as numbers that do not depend on which hand, how far, or how it is turned
function handFeat(lm, vw, vh) {
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * vw, (lm[a].y - lm[b].y) * vh, ((lm[a].z || 0) - (lm[b].z || 0)) * vw);
  const hs = Math.max(1, d(0, 9)), f = [];
  for (const [t, m] of [[4, 2], [8, 5], [12, 9], [16, 13], [20, 17]]) f.push(d(0, t) / hs, d(m, t) / hs);
  f.push(d(4, 8) / hs, d(4, 12) / hs, d(8, 12) / hs, d(12, 16) / hs, d(16, 20) / hs, d(4, 17) / hs);
  return f;
}
// gestures the player taught: a few seconds of samples per gesture, read back with the nearest neighbours
const TEACH = { data: lsGet('kf-teach', {}), n: 0, rec: null };
function teachCount() { TEACH.n = 0; for (const k in TEACH.data) TEACH.n += TEACH.data[k].length; }
teachCount();
function teachSample(f) {
  const r = TEACH.rec, now = performance.now();
  if (now > r.until) { teachEnd(); return; }
  if (now - r.last < 60) return; r.last = now;
  (TEACH.data[r.g] = TEACH.data[r.g] || []).push(f.map(v => Math.round(v * 1000) / 1000)); r.n++;
  if (TEACH.data[r.g].length > 40) TEACH.data[r.g].splice(0, TEACH.data[r.g].length - 40);
}
function teachStart(g) {
  if (!camOn) { msg('Öğretmek için önce menüden El takibini aç.', false, 3000); return; }
  closeSheets(); TEACH.rec = { g, until: performance.now() + 3000, last: 0, n: 0 };
  tutShow(GESTS.find(x => x.g === g).ic, (GNAME[g] || g) + ' hareketini yap ve 3 saniye tut. Elini biraz çevir, yaklaştır, uzaklaştır.', 'Öğretiliyor', false);
}
function teachEnd() {
  const r = TEACH.rec; TEACH.rec = null; tutHide(); teachCount(); lsSet('kf-teach', TEACH.data);
  if (r.n < 8) msg('Elini yeterince göremedim, tekrar dene.', true, 3000);
  else { msg((GNAME[r.g] || r.g) + ' öğrenildi. Oyun artık bu hareketi senin elinden tanır.', false, 3200); bell(659.25, 0.09, 1.2); bell(880, 0.07, 1.2, 0.1); }
  bookRender();
}
function knnGesture(f) {
  const best = [];
  for (const g in TEACH.data) for (const v of TEACH.data[g]) {
    let s = 0; for (let i = 0; i < f.length; i++) { const q = f[i] - v[i]; s += q * q; }
    best.push([s, g]);
  }
  if (best.length < 5) return null;
  best.sort((a, b) => a[0] - b[0]);
  const top = best.slice(0, 5), g = top[0][1];
  if (top.filter(x => x[1] === g).length < 4 || Math.sqrt(top[0][0]) > 0.45) return null;
  const other = best.find(x => x[1] !== g);
  if (other && Math.sqrt(top[0][0]) > 0.6 * Math.sqrt(other[0])) return null;
  return g;
}

// practice from the spell book: do the shown gesture, it lights up when it lands
const PRAC = { k: '', t0: 0 };
function pracStart(k) {
  const x = GESTS.find(q => q.k === k); if (!x) return;
  closeSheets(); PRAC.k = k; PRAC.t0 = performance.now();
  tutShow(x.ic, x.n + ': ' + x.how + (camOn ? '' : ' (Kamerasız denemek için El takibini aç.)'), 'Dene', true);
  clearTimeout(PRAC.tm); PRAC.tm = setTimeout(() => { if (PRAC.k === k) { PRAC.k = ''; tutHide(); } }, 12000);
}
function pracDone() {
  const x = GESTS.find(q => q.k === PRAC.k); PRAC.k = ''; clearTimeout(PRAC.tm);
  tutShow('✨', x.n + ' tamam!', '', false); setTimeout(tutHide, 1600);
  [587.33, 739.99, 880].forEach((f, i) => bell(f, 0.08, 1.1, i * 0.08)); fxBurst(ctl.cx, ctl.cy, 0.5);
}
function bookRender() {
  const el = $('#bookList'); if (!el) return;
  el.innerHTML = GESTS.map(x => `<li><b>${x.ic}</b><div><p>${x.n} <small>${(GST[x.k] || 0).toLocaleString('tr-TR')} kez</small></p><span>${x.how}</span></div><div class="bk"><button class="ghost" data-try="${x.k}">Dene</button>${x.g ? `<button class="ghost${TEACH.data[x.g] ? ' on' : ''}" data-teach="${x.g}">${TEACH.data[x.g] ? 'Yeniden öğret' : 'Öğret'}</button>` : ''}</div></li>`).join('');
}
function bookInit() {
  const sh = document.createElement('section'); sh.id = 'shBook'; sh.className = 'sheet';
  sh.innerHTML = `<header>Büyü Kitabı <small>Her hareketi dene. Oyun bir hareketini karıştırıyorsa Öğret'e bas ve 3 saniye göster: o hareket bundan sonra senin elinden tanınır.</small></header><ul id="bookList" class="book"></ul><div class="row"><button id="bTeachClr" class="ghost">Öğretilenleri sil</button></div>`;
  document.body.insertBefore(sh, $('#scrim'));
  const b = document.createElement('button'); b.id = 'bBook'; b.title = 'Büyü Kitabı';
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/></svg><span>Kitap</span>';
  $('#bar').insertBefore(b, $('#bSet'));
  b.onclick = () => { bookRender(); toggleSheet('#shBook'); };
  sh.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.try) pracStart(t.dataset.try); else if (t.dataset.teach) teachStart(t.dataset.teach); });
  $('#bTeachClr').onclick = () => { TEACH.data = {}; teachCount(); lsSet('kf-teach', {}); bookRender(); msg('Öğretilen hareketler silindi, kurallar yine tek başına çalışıyor.', false, 2600); };
}

// what the camera sees, drawn softly; a ring fills while a new gesture is being read; a puff when it falls through
const BONES = [0, 1, 1, 2, 2, 3, 3, 4, 0, 5, 5, 6, 6, 7, 7, 8, 5, 9, 9, 10, 10, 11, 11, 12, 9, 13, 13, 14, 14, 15, 15, 16, 13, 17, 0, 17, 17, 18, 18, 19, 19, 20];
const fizz = [{ c: '', p: 0, t: 0 }, { c: '', p: 0, t: 0 }];
function handFxDraw(c, now, lw) {
  if (camOn) for (let h = 0; h < 2; h++) {
    const hs = hands[h]; if (!hs.present) { fizz[h].c = ''; continue; }
    const fresh = Math.max(0, 1 - (now - hs.seen) / 300), conf = Math.max(0.3, Math.min(1, hs.conf || 0.9));
    if (S.ghost && fresh > 0) {
      const L = hs.lmW; c.beginPath();
      for (let i = 0; i < BONES.length; i += 2) { const a = BONES[i] * 2, b = BONES[i + 1] * 2; c.moveTo(toSX(L[a]), toSY(L[a + 1])); c.lineTo(toSX(L[b]), toSY(L[b + 1])); }
      c.globalAlpha = 0.16 * fresh * conf; c.strokeStyle = magicCol[1]; c.lineWidth = lw * 1.4; c.stroke();
      c.beginPath(); for (const q of [4, 8, 12, 16, 20]) { c.moveTo(toSX(L[q * 2]) + 2.4 * lw, toSY(L[q * 2 + 1])); c.arc(toSX(L[q * 2]), toSY(L[q * 2 + 1]), 2.4 * lw, 0, TAU); }
      c.globalAlpha = 0.3 * fresh * conf; c.fillStyle = magicCol[1]; c.fill();
    }
    // the gesture being read: a ring that fills, with its name
    const F = fizz[h], reading = hs.cand && hs.cand !== hs.g && hs.candN > 0;
    if (reading) {
      const prog = Math.min(1, (now - hs.candT) / 240), x = toSX(hs.x), y = toSY(hs.y), r = toSL(0.62 * worldScale);
      c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * prog);
      c.globalAlpha = 0.55; c.strokeStyle = '#fff1c4'; c.lineWidth = lw * 2.2; c.stroke();
      if (GNAME[hs.cand]) { c.globalAlpha = 0.75 * prog; c.fillStyle = '#fff1c4'; c.font = `${Math.round(12 * fxPr)}px system-ui,sans-serif`; c.textAlign = 'center'; c.fillText(GNAME[hs.cand], x, y - r - 8 * fxPr); }
      F.c = hs.cand; F.p = prog;
    } else {
      if (F.c && F.c !== hs.g && F.p > 0.45 && now - F.t > 900) { // started to read a gesture, then lost it
        F.t = now; const x = toSX(hs.x), y = toSY(hs.y);
        for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, s = (30 + Math.random() * 50) * fxPr; addSpark(x + Math.cos(a) * toSL(0.6 * worldScale), y + Math.sin(a) * toSL(0.6 * worldScale), Math.cos(a) * s, Math.sin(a) * s, 0.35, -0.2); }
        whoosh(0.06, 0.25, 1400, 600);
      }
      F.c = ''; F.p = 0;
    }
  }
  c.globalAlpha = 1;
  // the boss shows its next shot coming
  const B = game.on && game.boss;
  if (B && B.atkT < 0.75 && B.atkT > 0) {
    const u = 1 - B.atkT / 0.75, x = toSX(B.x), y = toSY(B.y), r = toSL(B.r) * (1.9 - 0.8 * u);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.globalAlpha = 0.25 + 0.5 * u; c.strokeStyle = '#ff5a7a'; c.lineWidth = lw * (1.5 + 2.5 * u); c.stroke(); c.globalAlpha = 1;
    if (!B.tel) { B.tel = true; swell([220, 233.08], 0.06, 0.7); whoosh(0.12, 0.7, 300, 1800); }
  } else if (B) B.tel = false;
  // daily run: the ghost of your best try today
  if (game.on && game.daily && game.phase === 'play') {
    const s = Math.floor(game.t); if (s > (game.traceS ?? -1)) { game.traceS = s; game.trace.push(game.score); }
    if (game.ghost && game.ghost.length) {
      const gs = game.ghost[Math.min(game.ghost.length - 1, s)], d = game.score - gs;
      c.globalAlpha = 0.85; c.fillStyle = d >= 0 ? '#7dffb0' : '#ff9a9a'; c.font = `${Math.round(13 * fxPr)}px system-ui,sans-serif`; c.textAlign = 'center';
      c.fillText('Hayalet ' + (d >= 0 ? '+' : '') + d.toLocaleString('tr-TR'), fxc.width / 2, fxc.height - 26 * fxPr); c.globalAlpha = 1;
    }
  }
  // gentle rest reminder after a long stretch with the arms up
  if (camOn && nHands) { FATIG.on += 1 / 60; if (FATIG.on > 540 && now - FATIG.told > 600000) { FATIG.told = now; FATIG.on = 0; msg('Kollarını bir dakika indirip dinlendir. Dirsekler aşağıda, eller göğüs hizasında oynamak daha az yorar.', false, 6000); } }
  else FATIG.on = Math.max(0, FATIG.on - 1 / 30);
}
const FATIG = { on: 0, told: -1e9 };

// the two signature moments: a portal opening and the mandala
function signature(x, y, col) {
  FX.slow = Math.max(FX.slow, 0.4); FX.flash = Math.max(FX.flash, 0.22); shock(x, y, 2.2 * worldScale, col, 0.9);
  const sx = toSX(x), sy = toSY(y);
  for (let k = 0; k < 48; k++) { const a = k / 48 * TAU, s = (90 + Math.random() * 120) * fxPr; addSpark(sx, sy, Math.cos(a) * s, Math.sin(a) * s, 0.7 + Math.random() * 0.4, 0.15); }
  swell([146.83, 220, 293.66, 369.99], 0.09, 1.8); bell(587.33, 0.08, 1.6, 0.05); bell(880, 0.06, 1.6, 0.15);
}

// a failed rune: the line crumbles and says so once in a while
function runeFizzle() {
  const tr = rune.trail; for (let i = 0; i < tr.length; i += 2) { addSpark(toSX(tr[i].x), toSY(tr[i].y), (Math.random() - 0.5) * 40 * fxPr, 20 * fxPr, 0.5, 0.4); }
  whoosh(0.08, 0.4, 900, 300); crackle(0.04, 0.25, 8, -1);
  const n = performance.now(); if (n - (rune.fzT || 0) > 15000) { rune.fzT = n; chip('Rün tanınmadı · daha büyük ve köşeli çiz'); }
}

// health overlay: frame rate, slow frames, hand tracking time and which engine runs it
function hudTick() {
  let el = $('#hud'); const on = S.debug || /[?&]debug/.test(location.search);
  if (!on) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'hud'; el.className = 'hud'; document.body.appendChild(el); }
  el.textContent = `${Math.round(perf.fps)} fps · yavaş kare ${Math.round(perf.p90)} ms · ${count} parçacık · ×${pr.toFixed(2)}${bloomOn() ? ' · ışıma' : ''}${HT.del ? ` · el ${HT.del} ${Math.round(HT.ms)} ms (açılış ${(HT.initMs / 1000).toFixed(1)} sn)` : camOn ? ' · el yükleniyor' : ''}`;
}

// daily: the same seed for everyone today, one official try, a streak, a share card
function dailyStart() {
  game.daily = true; GR = seedRng('drstro-' + dayKey()); game.trace = []; game.traceS = -1;
  const D = lsGet('kf-daily', {}); game.ghost = D.ghostDay === dayKey() ? D.ghost : null;
  game.dailyOfficial = D.offDay !== dayKey();
}
function dailyOver() {
  const D = lsGet('kf-daily', {}), today = dayKey(), y = new Date(); y.setDate(y.getDate() - 1);
  let note = '';
  if (game.dailyOfficial) {
    D.streak = D.offDay === dayKey(y) ? (D.streak || 0) + 1 : 1; D.offDay = today; D.offScore = game.score;
    note = 'Resmi deneme kaydedildi · 🔥 ' + D.streak + ' gün seri';
  } else note = 'Antrenman denemesi · bugünün resmi skoru ' + (D.offScore || 0).toLocaleString('tr-TR');
  if (D.ghostDay !== today || game.score > (D.ghostScore || 0)) { D.ghostDay = today; D.ghost = game.trace; D.ghostScore = game.score; }
  lsSet('kf-daily', D);
  const txt = `Dr. Stro Günlük #${dayNo()} – ${(D.offDay === today ? D.offScore : game.score).toLocaleString('tr-TR')} puan – 🔥 ${D.streak || 1} gün seri`;
  $('#goRank').textContent = 'Günlük #' + dayNo() + ' · ' + note;
  let b = $('#goShare'); if (!b) { b = document.createElement('button'); b.id = 'goShare'; b.className = 'ghost'; $('#goAgain').parentNode.appendChild(b); }
  b.textContent = 'Paylaş'; b.style.display = '';
  b.onclick = async () => { try { if (navigator.share) await navigator.share({ text: txt }); else { await navigator.clipboard.writeText(txt); msg('Sonuç kopyalandı.', false, 1800); } } catch (e) {} };
}

// ---------------------------------------------------------------- boot
// harmless browser notices stay quiet; a real error shows once in plain words and the game keeps running
let errT = -1e9;
function showErr(m) {
  m = String(m || '');
  if (!m || /Script error|ResizeObserver|AbortError|play\(\)|interrupted by|NotAllowedError/i.test(m)) return;
  const t = performance.now(); if (t - errT < 15000) return; errT = t;
  try { msg('Bir şey ters gitti ama oyun devam ediyor. Sorun sürerse sayfayı yenile. (' + m.slice(0, 70) + ')', true, 6000); } catch (_) {}
}
window.addEventListener('error', e => showErr(e.message));
window.addEventListener('unhandledrejection', e => showErr((e.reason && e.reason.message) || e.reason));
(async function boot() {
  bookInit();
  buildUI();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
  fxInit();
  let why = '';
  try { await initGL(); } catch (e) { console.warn('WebGL failed, using Canvas2D', e); why = String(e && e.message || e); init2D(why); }
  applyPalette();
  requestAnimationFrame(loop);
  if (renderer) { setTimeout(glSelfTest, 2500); setTimeout(glSelfTest, 9000); }
  window.__kf = { ctl, S, get count() { return count; }, perf, hands, setShape, touch, game, portals, FX };
})();