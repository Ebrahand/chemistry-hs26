// Module 2: gas in a cylinder with a piston. Boyle (change V at fixed n, T), Charles (change T at fixed n, P),
// Avogadro (change n at fixed P, T). Dots move with speeds ∝ √T; the numbers come from PV = nRT.

import { Plot } from '../assets/plot.js';
import { THREE, View, Swarm, geo, col, mat, onTheme } from '../assets/scene3d.js';
import { R } from './data.js';

const $ = id => document.getElementById(id);
const canvas = $('gl-sim');
const plot = new Plot($('gl-plot'));
const Vin = $('gl-V'), Tin = $('gl-T'), nin = $('gl-n');
const VMAX = 60, P0 = 100, DOTS_PER_MOL = 40;

let mode = 'boyle';
let st = { n: 1, T: 300, V: 24.94 };
const P = () => (st.n * R * st.T) / st.V;   // kPa

/* ---------- particles in a 3D cylinder (radius RC, gas column from BOT up to the piston) ---------- */
const RC = 0.75, BOT = -1.15, HMAX = 2.1, RD = 0.04;
const top = () => BOT + (st.V / VMAX) * HMAX;
let px = [], py = [], pz = [], vx = [], vy = [], vz = [], Tdots = st.T;
function gauss() { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); }
const SIG = 0.32;   // world units/s per component at 300 K
function addDot() {
  const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * (RC - RD);
  px.push(r * Math.cos(a)); pz.push(r * Math.sin(a));
  py.push(BOT + RD + Math.random() * (top() - BOT - 2 * RD));
  const s = SIG * Math.sqrt(st.T / 300);
  vx.push(s * gauss()); vy.push(s * gauss()); vz.push(s * gauss());
}
function syncCount() {
  const N = Math.round(st.n * DOTS_PER_MOL);
  while (px.length < N) addDot();
  px.length = py.length = pz.length = vx.length = vy.length = vz.length = Math.min(px.length, N);
}
function syncTemp() {
  const f = Math.sqrt(st.T / Tdots);
  for (let i = 0; i < vx.length; i++) { vx[i] *= f; vy[i] *= f; vz[i] *= f; }
  Tdots = st.T;
}

function step(dt) {
  const t = top();
  for (let i = 0; i < px.length; i++) {
    px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
    // round wall: reflect the velocity off the wall's normal
    const r = Math.hypot(px[i], pz[i]), lim = RC - RD;
    if (r > lim) {
      const nx = px[i] / r, nz = pz[i] / r, vn = vx[i] * nx + vz[i] * nz;
      if (vn > 0) { vx[i] -= 2 * vn * nx; vz[i] -= 2 * vn * nz; }
      px[i] = nx * lim; pz[i] = nz * lim;
    }
    if (py[i] < BOT + RD) { py[i] = BOT + RD; vy[i] = Math.abs(vy[i]); }
    if (py[i] > t - RD) { py[i] = t - RD; vy[i] = -Math.abs(vy[i]); }
  }
}

const view = new View(canvas, { az: 0.3, el: 0.32, extent: [0.85, 1.35, 0.8] });
// glass wall, base, piston and rod
const wall = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, HMAX + 0.35, 48, 1, true),
  mat('--accent', 'basic', { transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
wall.position.y = BOT + (HMAX + 0.35) / 2;
const rim = (y) => { const g = new THREE.Mesh(new THREE.TorusGeometry(RC, 0.008, 6, 64), mat('--plot-axis', 'basic')); g.rotation.x = Math.PI / 2; g.position.y = y; return g; };
const base = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.03, RC + 0.03, 0.05, 48), mat('--plot-axis', 'lambert'));
base.position.y = BOT - 0.025;
const piston = new THREE.Mesh(new THREE.CylinderGeometry(RC - 0.005, RC - 0.005, 0.1, 48), mat('--text-muted', 'standard', { roughness: 0.5, metalness: 0.3 }));
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 16), mat('--text-muted', 'standard', { roughness: 0.5, metalness: 0.3 }));
view.scene.add(wall, rim(BOT), rim(BOT + HMAX + 0.35), base, piston, rod);
const dots = new Swarm(view, 3 * DOTS_PER_MOL, { geometry: geo.sphereLo });
let cDot = col('--c1');
onTheme(() => { cDot = col('--c1'); draw(); });
const caption = document.createElement('div');
caption.className = 'v3d-caption';
view.wrap.append(caption);

function draw() {
  const t = top(), rodTop = BOT + HMAX + 0.6;
  piston.position.y = t + 0.05;
  rod.position.y = (t + 0.1 + rodTop) / 2; rod.scale.y = Math.max(0.01, rodTop - t - 0.1);
  dots.begin();
  for (let i = 0; i < px.length; i++) dots.put(px[i], py[i], pz[i], RD, cDot);
  dots.end();
  caption.innerHTML = `<strong>P = ${P().toFixed(0)} kPa</strong> · ${(st.T - 273.15).toFixed(0)} °C`;
  view.invalidate();
}

let playing = true;
const tick = dt => { if (!playing) return false; step(Math.min(0.05, dt)); draw(); return true; };
const kick = () => { if (playing) view.animate(tick); };
$('gl-play').addEventListener('click', () => { playing = !playing; $('gl-play').textContent = playing ? '⏸ Pause' : '▶ Play'; kick(); if (!playing) draw(); });

/* ---------- controls and plot ---------- */
function setMode(m) {
  mode = m;
  $('gl-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
  st = { n: 1, T: 300, V: (1 * R * 300) / P0 };
  Vin.value = st.V; Tin.value = st.T; nin.value = st.n;
  Vin.disabled = m !== 'boyle'; Tin.disabled = m !== 'charles'; nin.disabled = m !== 'avogadro';
  ['V', 'T', 'n'].forEach(k => { $(`gl-${k}-c`).style.opacity = $(`gl-${k}`).disabled ? 0.55 : 1; });
  syncCount(); syncTemp();
  render();
}
function render() {
  const p = P();
  $('gl-V-out').textContent = `${st.V.toFixed(1)} L`;
  $('gl-T-out').textContent = `${st.T.toFixed(0)} K = ${(st.T - 273.15).toFixed(0)} °C`;
  $('gl-n-out').textContent = `${st.n.toFixed(2)} mol`;
  let spec, note;
  if (mode === 'boyle') {
    const k = st.n * R * st.T, pts = [];
    for (let V = 4; V <= VMAX; V += 0.25) pts.push([V, k / V]);
    spec = { x: { min: 0, max: VMAX, label: 'V (L)' }, y: { min: 0, max: k / 5 * 1.05, label: 'P (kPa)' }, series: [{ points: pts, color: '--c0', width: 2 }], markers: [{ x: st.V, y: p, color: '--c0', r: 6 }] };
    note = `n and T fixed. P × V = ${p.toFixed(1)} kPa × ${st.V.toFixed(1)} L = <strong>${(p * st.V).toFixed(0)} kPa L</strong>, whatever the volume. Halve V and the molecules hit the walls twice as often: P doubles.`;
  } else if (mode === 'charles') {
    const k = (st.n * R) / P0, real = [], extra = [];
    for (let t = -273.15; t <= 330; t += 2) (t + 273.15 < 100 ? extra : real).push([t, k * (t + 273.15)]);
    real.unshift(extra[extra.length - 1]);
    spec = { x: { min: -300, max: 330, label: 'T (°C)' }, y: { min: 0, max: 55, label: 'V (L)' },
      series: [{ points: extra, color: '--c1', dash: [5, 4] }, { points: real, color: '--c1', width: 2 }],
      vlines: [{ x: -273.15, color: '--plot-axis', dash: [3, 3] }], markers: [{ x: st.T - 273.15, y: st.V, color: '--c1', r: 6 }],
      texts: [{ x: -273.15, y: 51, text: '−273.15 °C = 0 K', dx: 6, align: 'left', color: '--text-muted' }] };
    note = `n and P = ${P0} kPa fixed. V / T = ${st.V.toFixed(1)} L / ${st.T.toFixed(0)} K = <strong>${(st.V / st.T).toFixed(4)} L/K</strong>. Hotter molecules hit harder, so the piston moves out until the pressure is ${P0} kPa again. The dashed part is extrapolated: every real gas liquefies before it gets there.`;
  } else {
    const k = (R * st.T) / P0;
    spec = { x: { min: 0, max: 2.1, label: 'n (mol)' }, y: { min: 0, max: 55, label: 'V (L)' }, series: [{ points: [[0, 0], [2.1, 2.1 * k]], color: '--c2', width: 2 }], markers: [{ x: st.n, y: st.V, color: '--c2', r: 6 }] };
    note = `T = ${st.T} K and P = ${P0} kPa fixed. V / n = <strong>${(st.V / st.n).toFixed(2)} L/mol</strong>, the same for any gas at this T and P (at 0 °C and 1 atm it would be 22.41 L/mol).`;
  }
  plot.draw(spec);
  $('gl-note').innerHTML = note;
  draw();
}
$('gl-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); });
Vin.addEventListener('input', () => { st.V = +Vin.value; render(); });
Tin.addEventListener('input', () => { st.T = +Tin.value; st.V = (st.n * R * st.T) / P0; Vin.value = st.V; syncTemp(); render(); });
nin.addEventListener('input', () => { st.n = +nin.value; st.V = (st.n * R * st.T) / P0; Vin.value = st.V; syncCount(); render(); });
setMode('boyle');
kick();
