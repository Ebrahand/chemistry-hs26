// Module 1: A ⇌ B with molecules that turn over at random (probability k·dt per step). Amounts and rates against time.

import { Plot } from '../assets/plot.js';
import { sig } from '../assets/format.js';
import { THREE, View, Swarm, glassBox, geo, col, mat, onTheme } from '../assets/scene3d.js';

const $ = id => document.getElementById(id);
const cv = $('dy-box');
const kfIn = $('dy-kf'), krIn = $('dy-kr'), catIn = $('dy-cat');
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const plot = new Plot($('dy-plot'));

const AR = 1.6, N0 = 200, WINDOW = 60, SAMPLE = 0.25, RATE_WIN = 3;   // s
const CAT = 5;
let M = [], t = 0, hist = [], events = [], view = 'n', nextSample = 0;
let running = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEPTH = 0.8;

const mol = isB => ({ B: isB, x: 0.02 + Math.random() * (AR - 0.04), y: 0.02 + Math.random() * 0.96, z: 0.02 + Math.random() * (DEPTH - 0.04),
  d: new THREE.Vector3().randomDirection(), flash: 0, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)) });
const wiggle = new THREE.Vector3();
function start(isB) { M = Array.from({ length: N0 }, () => mol(isB)); t = 0; hist = []; events = []; nextSample = 0; sample(); }
const counts = () => { const nB = M.filter(m => m.B).length; return [M.length - nB, nB]; };
const factor = () => (catIn.checked ? CAT : 1);

function rates() {
  const recent = events.filter(e => e.t > t - RATE_WIN), span = Math.max(1, Math.min(RATE_WIN, t));
  return [recent.filter(e => e.f).length / span, recent.filter(e => !e.f).length / span];
}
function sample() {
  const [nA, nB] = counts(), [rf, rr] = rates();
  hist.push({ t, nA, nB, rf, rr });
  while (hist.length && hist[0].t < t - WINDOW) hist.shift();
}

function step(dt) {
  const kf = +kfIn.value * factor(), kr = +krIn.value * factor();
  for (const m of M) {
    // a random walk in 3D: the direction turns a little every step
    m.d.add(wiggle.randomDirection().multiplyScalar(2.1 * Math.sqrt(dt))).normalize();
    m.x += m.d.x * 0.12 * dt; m.y += m.d.y * 0.12 * dt; m.z += m.d.z * 0.12 * dt;
    if (m.x < 0.015 || m.x > AR - 0.015) { m.d.x = -m.d.x; m.x = Math.min(AR - 0.015, Math.max(0.015, m.x)); }
    if (m.y < 0.015 || m.y > 0.985) { m.d.y = -m.d.y; m.y = Math.min(0.985, Math.max(0.015, m.y)); }
    if (m.z < 0.015 || m.z > DEPTH - 0.015) { m.d.z = -m.d.z; m.z = Math.min(DEPTH - 0.015, Math.max(0.015, m.z)); }
    if (Math.random() < (m.B ? kr : kf) * dt) { events.push({ t, f: !m.B }); m.B = !m.B; m.flash = 0.4; }
    m.flash = Math.max(0, m.flash - dt);
  }
  t += dt;
  while (events.length && events[0].t < t - RATE_WIN) events.shift();
  if (t >= nextSample) { sample(); nextSample = t + SAMPLE; }
}

// the box in 3D: A as balls, B as cubes (so colour is not the only cue); a flash where one has just turned over
const v3 = new View(cv, { az: -0.4, el: 0.3, extent: [AR / 2 + 0.05, 0.55, DEPTH / 2] });
glassBox(v3, [AR, 1, DEPTH]);
const swA = new Swarm(v3, 400, { geometry: geo.sphereLo }), swB = new Swarm(v3, 400, { geometry: geo.cube });
const swF = new Swarm(v3, 400, { material: mat('--good', 'basic', { transparent: true, opacity: 0.3, depthWrite: false }) });
const WHITE = new THREE.Color(1, 1, 1);
let cA = col('--c0'), cB = col('--c1');
onTheme(() => { cA = col('--c0'); cB = col('--c1'); draw(); });
function draw() {
  const r = 0.014;
  swA.begin(); swB.begin(); swF.begin();
  for (const m of M) {
    const x = m.x - AR / 2, y = m.y - 0.5, z = m.z - DEPTH / 2;
    if (m.flash > 0) swF.put(x, y, z, r * 3, WHITE);
    if (m.B) swB.put(x, y, z, r * 1.7, cB, m.q); else swA.put(x, y, z, r, cA);
  }
  swA.end(); swB.end(); swF.end();
  v3.invalidate();
}

function drawPlot() {
  const t0 = Math.max(0, t - WINDOW), t1 = Math.max(WINDOW, t);
  const kf = +kfIn.value * factor(), kr = +krIn.value * factor();
  if (view === 'n') {
    const N = M.length, nBeq = N * kf / (kf + kr);
    plot.draw({
      x: { min: t0, max: t1, label: 'time (s)' },
      y: { min: 0, max: Math.max(N0, N) * 1.05, label: 'number of molecules' },
      series: [{ points: hist.map(p => [p.t, p.nA]), color: '--c0' }, { points: hist.map(p => [p.t, p.nB]), color: '--c1' }],
      hlines: [{ y: nBeq, color: '--c1', label: 'B eq.' }, { y: N - nBeq, color: '--c0', label: 'A eq.' }],
    });
    $('dy-legend').innerHTML = '<span><i style="border-color:var(--c0)"></i>A (circles)</span><span><i style="border-color:var(--c1)"></i>B (squares)</span><span>dashed: equilibrium from K</span>';
  } else {
    const ymax = Math.max(5, ...hist.map(p => Math.max(p.rf, p.rr))) * 1.1;
    plot.draw({
      x: { min: t0, max: t1, label: 'time (s)' },
      y: { min: 0, max: ymax, label: 'conversions per second' },
      series: [{ points: hist.map(p => [p.t, p.rf]), color: '--c2' }, { points: hist.map(p => [p.t, p.rr]), color: '--c3' }],
    });
    $('dy-legend').innerHTML = '<span><i style="border-color:var(--c2)"></i>forward A → B, k<sub>f</sub>[A]</span><span><i style="border-color:var(--c3)"></i>reverse B → A, k<sub>r</sub>[B]</span>';
  }
}

let lastUi = 0;
function ui(force) {
  if (!force && performance.now() - lastUi < 250) return;
  lastUi = performance.now();
  drawPlot();
  const [nA, nB] = counts(), [rf, rr] = rates();
  const kf = +kfIn.value * factor(), kr = +krIn.value * factor(), K = kf / kr, Q = nA ? nB / nA : Infinity;
  $('dy-kf-out').textContent = `${(+kfIn.value * factor()).toFixed(2)} s⁻¹`;
  $('dy-kr-out').textContent = `${(+krIn.value * factor()).toFixed(2)} s⁻¹`;
  $('dy-readout').innerHTML = [
    ['A / B now', `${nA} / ${nB}`],
    ['Q = [B]/[A] now', Number.isFinite(Q) ? sig(Q, 3) : '∞'],
    ['K = k<sub>f</sub>/k<sub>r</sub>', `<strong>${sig(K, 3)}</strong>`],
    ['Forward / reverse per s', `${rf.toFixed(1)} / ${rr.toFixed(1)}`],
  ].map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('');
  const near = Math.abs(Math.log((Q || 1e-9) / K)) < 0.25;
  $('dy-note').innerHTML = near
    ? `At equilibrium: about ${rf.toFixed(0)} A turn into B every second, and about as many B turn back. Nothing changes on the whole, yet every molecule keeps switching (the green flashes).`
    : Q < K
      ? `Q &lt; K: there is too little B. The forward rate k<sub>f</sub>[A] beats the reverse rate, so B builds up until [B]/[A] = ${sig(K, 3)}.`
      : `Q &gt; K: there is too much B. The reverse rate wins, and B turns back into A until [B]/[A] = ${sig(K, 3)}.`;
}

// runs in the view's frame loop, so it pauses while the box is off screen
const loop = dt => { if (running) step(Math.min(0.05, dt)); draw(); ui(); return running; };

kfIn.addEventListener('input', () => ui(true));
krIn.addEventListener('input', () => ui(true));
catIn.addEventListener('change', () => ui(true));
$('dy-allA').addEventListener('click', () => { start(false); ui(true); });
$('dy-allB').addEventListener('click', () => { start(true); ui(true); });
$('dy-add').addEventListener('click', () => { for (let i = 0; i < 60; i++) M.push(mol(false)); ui(true); });
$('dy-remove').addEventListener('click', () => {
  const bs = M.filter(m => m.B); const drop = new Set(bs.slice(0, Math.floor(bs.length / 2)));
  M = M.filter(m => !drop.has(m)); ui(true);
});
$('dy-view').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  view = b.dataset.view;
  for (const x of $('dy-view').querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
  ui(true);
});
start(false);
ui(true);
draw();
v3.animate(loop);
// a page that starts paused (reduced motion) still needs a way to run: the start buttons run it
for (const id of ['dy-allA', 'dy-allB']) $(id).addEventListener('click', () => { running = true; v3.animate(loop); });
