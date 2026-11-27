// Module 1: toy 3D molecular dynamics. Lennard-Jones particles (reduced units: σ = 1, m = 1, k_B = 1)
// in a box with weak gravity and a velocity-rescaling thermostat. Qualitative only.
// The slider temperature is multiplied by T_SCALE: in 3D the phase changes of the LJ model happen at higher reduced
// temperatures (triple point ≈ 0.69, critical point ≈ 1.31) than in 2D, and this keeps the slider's solid / liquid +
// vapour / gas ranges where the page describes them. Checked headlessly (after 25 000 steps): T 0.5, ε 1 → 16 of 160
// in the vapour; ε 2 → 1; T 0.15 → solid; T 0.9 → 99; T 1.5 → about 80 %.

import { THREE, View, Swarm, glassBox, geo, col, onTheme } from '../assets/scene3d.js';

const N = 160, W = 14, H = 14, D = 8, RC = 2.5, RC2 = RC * RC, DT = 0.004, G = 0.08, TAU = 0.4, T_SCALE = 1.4;
const STEPS_PER_FRAME = 14;

const $ = id => document.getElementById(id);
const canvas = $('md-box');
const epsIn = $('md-eps'), TIn = $('md-T');

let x, y, z, vx, vy, vz, fx, fy, fz, nb, playing = false, started = false;

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function reset() {
  const r = rng(7);
  const F = () => new Float64Array(N);
  x = F(); y = F(); z = F(); vx = F(); vy = F(); vz = F(); fx = F(); fy = F(); fz = F(); nb = new Uint8Array(N);
  // start as close-packed layers on the floor; the temperature then decides what it becomes
  const a = 1.12, cols = Math.floor((W - 1) / a), rows = Math.floor((D - 1) / a), per = cols * rows;
  const T = +TIn.value * T_SCALE;
  for (let i = 0; i < N; i++) {
    const layer = Math.floor(i / per), k = i % per, off = (layer % 2) * a / 2;
    x[i] = 0.6 + (k % cols) * a + off; z[i] = 0.6 + Math.floor(k / cols) * a + off; y[i] = 0.6 + layer * a * 0.82;
    for (const v of [vx, vy, vz]) v[i] = (r() - 0.5) * 2 * Math.sqrt(3 * T);
  }
  forces(+epsIn.value);
  draw();
}

function forces(eps) {
  fx.fill(0); fy.fill(0); fz.fill(0); nb.fill(0);
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j];
      let r2 = dx * dx + dy * dy + dz * dz;
      if (r2 > RC2) continue;
      if (r2 < 2.25) { nb[i]++; nb[j]++; }          // neighbour within 1.5 σ
      if (r2 < 0.64) r2 = 0.64;                       // keep overlapping pairs from exploding
      const ir2 = 1 / r2, ir6 = ir2 * ir2 * ir2;
      const f = 24 * eps * ir2 * ir6 * (2 * ir6 - 1);   // F/r
      fx[i] += f * dx; fy[i] += f * dy; fz[i] += f * dz; fx[j] -= f * dx; fy[j] -= f * dy; fz[j] -= f * dz;
    }
  }
  for (let i = 0; i < N; i++) fy[i] -= G;
}

function step() {
  const eps = +epsIn.value, T0 = +TIn.value * T_SCALE;
  for (let i = 0; i < N; i++) {
    vx[i] += 0.5 * DT * fx[i]; vy[i] += 0.5 * DT * fy[i]; vz[i] += 0.5 * DT * fz[i];
    x[i] += DT * vx[i]; y[i] += DT * vy[i]; z[i] += DT * vz[i];
    if (x[i] < 0.5) { x[i] = 0.5; vx[i] = Math.abs(vx[i]); }
    if (x[i] > W - 0.5) { x[i] = W - 0.5; vx[i] = -Math.abs(vx[i]); }
    if (y[i] < 0.5) { y[i] = 0.5; vy[i] = Math.abs(vy[i]); }
    if (y[i] > H - 0.5) { y[i] = H - 0.5; vy[i] = -Math.abs(vy[i]); }
    if (z[i] < 0.5) { z[i] = 0.5; vz[i] = Math.abs(vz[i]); }
    if (z[i] > D - 0.5) { z[i] = D - 0.5; vz[i] = -Math.abs(vz[i]); }
  }
  forces(eps);
  let ke = 0;
  for (let i = 0; i < N; i++) {
    vx[i] += 0.5 * DT * fx[i]; vy[i] += 0.5 * DT * fy[i]; vz[i] += 0.5 * DT * fz[i];
    ke += 0.5 * (vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]);
  }
  const T = ke / (1.5 * N);   // 3D: <KE> = 3/2 k_B T per particle
  const lam = Math.sqrt(Math.max(0.5, Math.min(1.5, 1 + (DT / TAU) * (T0 / Math.max(T, 1e-6) - 1))));
  for (let i = 0; i < N; i++) {
    vx[i] *= lam; vy[i] *= lam; vz[i] *= lam;
    const v2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
    if (v2 > 64) { const s = 8 / Math.sqrt(v2); vx[i] *= s; vy[i] *= s; vz[i] *= s; }
  }
}

// the box in 3D (2 world units wide)
const S = 2 / W;
const view = new View(canvas, { az: -0.45, el: 0.3, extent: [1.05, H * S / 2 + 0.05, D * S / 2] });
glassBox(view, [W * S, H * S, D * S]);
const balls = new Swarm(view, N, { geometry: geo.sphereLo });
let cL = col('--c1'), cV = col('--c0');
onTheme(() => { cL = col('--c1'); cV = col('--c0'); draw(); });

function draw() {
  let nVap = 0;
  balls.begin();
  for (let i = 0; i < N; i++) {
    const vap = nb[i] < 3;      // fewer than 3 neighbours within 1.5 σ: in the vapour
    if (vap) nVap++;
    balls.put((x[i] - W / 2) * S, (y[i] - H / 2) * S, (z[i] - D / 2) * S, 0.45 * S, vap ? cV : cL);
  }
  balls.end();
  view.invalidate();
  const eps = +epsIn.value, T = +TIn.value, ratio = T / eps;
  let msg;
  if (nVap > 0.75 * N) msg = 'Almost everything is in the gas phase: the molecules move too fast for the attraction to hold them together.';
  else if (ratio < 0.4) msg = 'Kinetic energy is small compared with the attraction: the molecules settle into a regular, solid-like pattern.';
  else msg = 'A condensed phase at the bottom, with vapour above it. Molecules keep leaving and re-joining it.';
  $('md-note').textContent = started ? `${nVap} of ${N} molecules are in the vapour. ${msg}`
    : 'The molecules start as a layer on the floor. Press Start and see what this temperature does to them.';
}

function sync() {
  $('md-eps-out').textContent = (+epsIn.value).toFixed(2);
  $('md-T-out').textContent = (+TIn.value).toFixed(2);
  $('md-bar-T').style.width = Math.min(100, (+TIn.value / 1.5) * 100) + '%';
  $('md-bar-eps').style.width = Math.min(100, (+epsIn.value / 2.0) * 100) + '%';
  if (!playing) draw();
}

// the simulation runs in the view's frame loop, so it pauses while the box is off screen
const tick = () => { if (!playing) return false; for (let k = 0; k < STEPS_PER_FRAME; k++) step(); draw(); return true; };
function setPlaying(p) {
  playing = p;
  if (p) started = true;
  $('md-play').textContent = p ? '⏸ Pause' : '▶ Start';
  if (p) view.animate(tick);
}

$('md-play').addEventListener('click', () => setPlaying(!playing));
$('md-reset').addEventListener('click', () => { started = playing; reset(); });
epsIn.addEventListener('input', sync);
TIn.addEventListener('input', sync);

reset();
sync();
