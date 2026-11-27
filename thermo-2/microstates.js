// Module 3: molecules moving in a box with a left and a right half. W(n) = C(N, n) microstates for n molecules on the left.

import { sci } from '../assets/format.js';
import { THREE, View, Swarm, glassBox, geo, col, mat, onTheme } from '../assets/scene3d.js';

const $ = id => document.getElementById(id);
const nIn = $('ms-N'), cv = $('ms-box');
const KB = 1.380649e-23;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

function binom(N, k) {
  k = Math.min(k, N - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (N - k + i) / i;
  return Math.round(r) || r;
}
const bigNum = x => x < 1e6 ? x.toLocaleString('en-US').replace(/,/g, ' ') : sci(x, 3);

let P = [], running = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, lastN = -1;
const AR = 1.6, DEPTH = 0.8;   // box width / height, depth / height

function place(allLeft) {
  const N = +nIn.value;
  P = Array.from({ length: N }, () => {
    const d = new THREE.Vector3().randomDirection().multiplyScalar(0.5 + Math.random() * 0.25);
    return { x: (allLeft ? 0.03 + Math.random() * 0.44 : 0.03 + Math.random() * 0.94) * AR, y: 0.05 + Math.random() * 0.9,
      z: (0.05 + Math.random() * 0.9) * DEPTH, vx: d.x, vy: d.y, vz: d.z };
  });
}

function step(dt) {
  for (const p of P) {
    // a little randomness so they mix like real collisions: turn the velocity by a small random angle
    const v = turnV.set(p.vx, p.vy, p.vz), sp = v.length();
    v.add(kick.randomDirection().multiplyScalar(sp * 1.25 * Math.sqrt(dt))).setLength(sp);
    p.vx = v.x; p.vy = v.y; p.vz = v.z;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.x < 0.02) { p.x = 0.02; p.vx = Math.abs(p.vx); }
    if (p.x > AR - 0.02) { p.x = AR - 0.02; p.vx = -Math.abs(p.vx); }
    if (p.y < 0.02) { p.y = 0.02; p.vy = Math.abs(p.vy); }
    if (p.y > 0.98) { p.y = 0.98; p.vy = -Math.abs(p.vy); }
    if (p.z < 0.02) { p.z = 0.02; p.vz = Math.abs(p.vz); }
    if (p.z > DEPTH - 0.02) { p.z = DEPTH - 0.02; p.vz = -Math.abs(p.vz); }
  }
}
const turnV = new THREE.Vector3(), kick = new THREE.Vector3();

// the box in 3D, with a see-through wall marking the two halves
const view = new View(cv, { az: -0.35, el: 0.3, extent: [AR / 2 + 0.05, 0.55, DEPTH / 2] });
glassBox(view, [AR, 1, DEPTH]);
const divider = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, 1), mat('--plot-axis', 'basic', { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
divider.rotation.y = Math.PI / 2;
view.scene.add(divider);
view.label('left half', { at: [-AR / 4, -0.5, DEPTH / 2], cls: 'tick', anchor: 't', dy: 6 });
view.label('right half', { at: [AR / 4, -0.5, DEPTH / 2], cls: 'tick', anchor: 't', dy: 6 });
const balls = new Swarm(view, 60, { geometry: geo.sphere });
let cL = col('--c0'), cR = col('--c1');
onTheme(() => { cL = col('--c0'); cR = col('--c1'); draw(); });
function draw() {
  const r = Math.max(0.025, Math.min(0.06, 0.2 / Math.sqrt(P.length + 4)));
  balls.begin();
  for (const p of P) balls.put(p.x - AR / 2, p.y - 0.5, p.z - DEPTH / 2, r, p.x < AR / 2 ? cL : cR);
  balls.end();
  view.invalidate();
}

function bars(n) {
  const N = P.length, Wn = [];
  for (let k = 0; k <= N; k++) Wn.push(binom(N, k));
  const max = Math.max(...Wn);
  const W = 480, H = 250, l = 30, r = 10, top = 34, bot = 40;
  const bw = (W - l - r) / (N + 1);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  s += `<text x="${l}" y="16" font-size="12" fill="var(--text-muted)">number of microstates W (bar height relative to the tallest)</text>`;
  Wn.forEach((v, k) => {
    const hh = (v / max) * (H - top - bot), x = l + k * bw, y = H - bot - hh;
    s += `<rect x="${x + bw * 0.12}" y="${y}" width="${Math.max(1, bw * 0.76)}" height="${Math.max(hh, 0.8)}" fill="var(${k === n ? '--c0' : '--cB'})"/>`;
    if (N <= 12) s += `<text x="${x + bw / 2}" y="${y - 5}" font-size="12" text-anchor="middle" fill="var(--text)"${k === n ? ' font-weight="700"' : ''}>${v}</text>`;
    const lab = N <= 20 || k === 0 || k === N || k === Math.round(N / 2) || (N <= 40 && k % 5 === 0) || k % 10 === 0;
    if (lab) s += `<text x="${x + bw / 2}" y="${H - bot + 16}" font-size="12" text-anchor="middle" fill="var(--text-muted)">${k}</text>`;
  });
  s += `<line x1="${l}" y1="${H - bot}" x2="${W - r}" y2="${H - bot}" stroke="var(--plot-axis)"/>`;
  s += `<text x="${(W + l) / 2}" y="${H - 6}" font-size="12" text-anchor="middle" fill="var(--text-muted)">molecules in the left half</text>`;
  s += '</svg>';
  $('ms-bars').innerHTML = s;
}

function readout() {
  const N = P.length, n = P.filter(p => p.x < AR / 2).length;
  if (n === lastN && N === bars.N) return;
  lastN = n; bars.N = N;
  bars(n);
  const W = binom(N, n), Wmax = binom(N, Math.floor(N / 2)), total = Math.pow(2, N);
  const rows = [
    ['Now on the left', `${n} of ${N}`],
    ['W for this split', bigNum(W)],
    ['S = k<sub>B</sub> ln W', W === 1 ? '0' : `${sci(KB * Math.log(W), 3)} J/K`],
    ['W for an even split', bigNum(Wmax)],
    ['Chance: all on the left', `1 in ${bigNum(total)}`],
  ];
  $('ms-readout').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('');
  $('ms-note').innerHTML = `All ${N} molecules can be arranged over the two halves in 2<sup>${N}</sup> = ${bigNum(total)} ways. ` +
    `Only one of them has all on the left, while ${bigNum(Wmax)} of them (${(Wmax / total * 100).toPrecision(2)} %) give an even split. ` +
    (n === N ? 'Right now they are all on the left: the lowest-entropy arrangement. Let them move.'
      : Math.abs(n - N / 2) <= Math.max(1, Math.sqrt(N) / 2) ? 'Right now the split is close to even: the state with the most microstates, so the highest entropy.'
      : 'They keep moving at random, so the split drifts towards the middle, where most of the microstates are.');
}

// runs in the view's frame loop, so it pauses while the box is off screen
const tick = dt => { if (!running) return false; step(Math.min(0.05, dt)); draw(); readout(); return true; };

const restart = () => { place(true); lastN = -1; draw(); readout(); if (running) view.animate(tick); };
nIn.addEventListener('input', () => { $('ms-N-out').textContent = nIn.value; restart(); });
$('ms-left').addEventListener('click', restart);
$('ms-pause').addEventListener('click', () => { running = !running; $('ms-pause').textContent = running ? 'Pause' : 'Run'; if (running) view.animate(tick); });
$('ms-N-out').textContent = nIn.value;
$('ms-pause').textContent = running ? 'Pause' : 'Run';
restart();
