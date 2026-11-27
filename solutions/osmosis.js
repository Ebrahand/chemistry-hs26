// Module 4: osmosis across a semipermeable membrane, osmotic pressure Π = iMRT, reverse osmosis,
// and a red blood cell in the same solution.

import { THREE, View, Swarm, glassBox, geo, col, mat, onTheme, arrow, disposeTree } from '../assets/scene3d.js';
import { sig } from '../assets/format.js';

const $ = id => document.getElementById(id);
const R = 8.314, INSIDE = 0.30;   // red blood cell interior: about 0.30 mol of particles per litre
const cIn = $('os-c'), TIn = $('os-T'), PaIn = $('os-Pa');
let i = 1;
const cv = $('os-box');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let crossR = 0, crossL = 0, movers = [];

const state = () => {
  const c = +cIn.value, T = +TIn.value + 273.15, Pa = +PaIn.value;          // M, K, bar
  const Pi = i * c * 1000 * R * T;                                          // Pa
  return { c, T, Pa, Pi, piBar: Pi / 1e5, drive: Pi / 1e5 - Pa };
};

// background molecules (fixed jiggling positions)
const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const WATER = [...Array(110)].map(() => [rnd(), rnd(), rnd() * 6.28, rnd()]);
const SOLUTE = [...Array(30)].map(() => [rnd(), rnd(), rnd() * 6.28, rnd()]);

// ---------- the container in 3D: pure water | membrane | solution, with a piston on the solution side ----------
const BW = 2, BH = 1.3, BD = 1;
const view = new View(cv, { az: -0.4, el: 0.32, extent: [1.1, 0.95, 0.6], target: [0, 0.1, 0] });
glassBox(view, [BW, BH, BD]);
const fillM = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.995, BH * 0.995, BD * 0.995), mat('--accent', 'basic', { transparent: true, opacity: 0.08, depthWrite: false }));
const membrane = new THREE.Mesh(new THREE.PlaneGeometry(BD, BH, 10, 8).rotateY(Math.PI / 2), mat('--text-muted', 'basic', { wireframe: true, transparent: true, opacity: 0.35 }));
const piston = new THREE.Mesh(new THREE.BoxGeometry(BW / 2 - 0.04, 0.05, BD - 0.04), mat('--text-muted', 'standard', { roughness: 0.5, metalness: 0.3 }));
piston.position.set(BW / 4, BH / 2 + 0.03, 0);
view.scene.add(fillM, membrane, piston);
const deco = new THREE.Group();
view.scene.add(deco);
const waters = new Swarm(view, 160, { geometry: geo.sphereLo }), solutes = new Swarm(view, 30, { geometry: geo.sphereLo });
const lWater = view.label('pure water', { at: [-BW / 4, BH / 2, 0], cls: 'tick', anchor: 'b', dy: -8 });
const lSol = view.label('solution', { at: [BW / 4, BH / 2, 0], cls: 'tick', anchor: 'b', dy: -8 });
let cW = col('--c1'), cS = col('--c0');
onTheme(() => { cW = col('--c1'); cS = col('--c0'); draw(performance.now()); });
let lastDecoKey = '';

function draw(now) {
  const s = state(), t = reduced ? 0 : now / 1000;
  const r = 0.025;
  waters.begin(); solutes.begin();
  for (const [x, y, p, z] of WATER) {
    const px = (x - 0.5) * (BW - 0.1) + 0.02 * Math.sin(2 * t + p), py = (y - 0.5) * (BH - 0.1) + 0.02 * Math.cos(1.7 * t + p);
    if (Math.abs(px) < 0.03) continue;
    waters.put(px, py, (z - 0.5) * (BD - 0.1), r, cW);
  }
  const nS = Math.min(30, Math.round(s.c * i * 28));
  for (let k = 0; k < nS; k++) {
    const [x, y, p, z] = SOLUTE[k];
    solutes.put(0.08 + x * (BW / 2 - 0.16) + 0.015 * Math.sin(1.1 * t + p), (y - 0.5) * (BH - 0.14) + 0.015 * Math.cos(t + p), (z - 0.5) * (BD - 0.14), r * 1.9, cS);
  }
  // water molecules crossing the membrane are drawn a little bigger
  for (const m of movers) waters.put(m.x * BW * 0.12, (m.y - 0.5) * (BH - 0.1), (m.z - 0.5) * (BD - 0.1), r * 1.4, cW);
  waters.end(); solutes.end();
  // the piston (pressed when a pressure is applied) and the net-flow arrow
  const pushed = s.Pa > 0.05, flow = Math.abs(s.drive) > 0.05 * Math.max(1, s.piBar) ? Math.sign(s.drive) : 0;
  const key = `${pushed}|${flow}|${Math.round(Math.abs(s.drive))}`;
  if (key !== lastDecoKey) {
    lastDecoKey = key;
    disposeTree(deco); deco.clear();
    if (pushed) deco.add(arrow([BW / 4, BH / 2 + 0.45, 0], [BW / 4, BH / 2 + 0.07, 0], 0.018, mat('--text', 'lambert')));
    if (flow) {
      const len = Math.min(0.7, 0.25 + Math.abs(s.drive) * 0.03), y = -BH / 2 - 0.15;
      deco.add(arrow([-flow * len / 2, y, BD / 2], [flow * len / 2, y, BD / 2], 0.025, mat('--accent', 'lambert')));
    }
  }
  lSol.set(pushed ? `solution, ${s.Pa.toFixed(1)} bar applied` : 'solution');
  lSol.pos.y = BH / 2 + (pushed ? 0.45 : 0);
  view.invalidate();
}

function tick() {
  const s = state();
  const bias = Math.max(-0.9, Math.min(0.9, s.drive / 15));
  const base = 0.05;
  if (Math.random() < base * (1 + bias)) { movers.push({ x: -1, y: 0.1 + 0.8 * Math.random(), z: 0.1 + 0.8 * Math.random(), dir: 1 }); crossR++; }
  if (Math.random() < base * (1 - bias)) { movers.push({ x: 1, y: 0.1 + 0.8 * Math.random(), z: 0.1 + 0.8 * Math.random(), dir: -1 }); crossL++; }
  for (const m of movers) m.x += m.dir * 0.04;
  movers = movers.filter(m => Math.abs(m.x) <= 1.05);
}

function readout() {
  const s = state();
  $('os-c-out').textContent = `${s.c.toFixed(3)} M`;
  $('os-T-out').textContent = `${(+TIn.value).toFixed(0)} °C`;
  $('os-Pa-out').textContent = `${s.Pa.toFixed(1)} bar`;
  const h = s.Pi / (1000 * 9.81);
  $('os-readout').innerHTML =
    `<tr><td>Π = i·M·R·T</td><td class="num">${i} × ${(s.c * 1000).toFixed(0)} mol/m³ × 8.314 J mol⁻¹ K⁻¹ × ${s.T.toFixed(2)} K = ${sig(s.Pi / 1000, 3)} kPa</td></tr>` +
    `<tr><td>in other units</td><td class="num">${sig(s.Pi / 101325, 3)} atm = ${sig(s.piBar, 3)} bar</td></tr>` +
    `<tr><td>water column it can hold up</td><td class="num">${sig(h, 3)} m</td></tr>` +
    `<tr><td>molecules crossed (this view)</td><td class="num">into the solution ${crossR}, out of it ${crossL}</td></tr>`;
  let note;
  if (s.c === 0) note = 'Both sides are pure water. Molecules cross both ways at the same rate: no net flow.';
  else if (Math.abs(s.drive) <= 0.05 * Math.max(1, s.piBar)) note = `The applied pressure equals the osmotic pressure (${sig(s.piBar, 3)} bar). Water crosses both ways at the same rate: no net flow.`;
  else if (s.drive > 0) note = `Osmosis: net flow of water into the solution. To stop it you would have to push with Π = ${sig(s.piBar, 3)} bar, enough to hold up a column of water ${h >= 10 ? Math.round(h) : h.toFixed(1)} m high.`;
  else note = `Reverse osmosis: you push harder than Π = ${sig(s.piBar, 3)} bar, so water is squeezed out of the solution through the membrane, leaving the solute behind. Desalination plants do this with seawater.`;
  $('os-note').textContent = note;
  drawCell();
}

/* ---------- red blood cell, in 3D ---------- */
// Normal shape: the biconcave disc of Evans & Fung (1972), half-thickness z(x) = ½·√(1 − x²)·(0.207 + 2.003x² − 1.123x⁴),
// x = r/R. It swells towards a sphere in hypotonic solution, shrivels with bumps (crenation) in hypertonic solution.
const cellView = new View($('os-cell'), { az: 0.3, el: 0.55, radius: 1.35, hint: false });
const cellG = new THREE.Group();
cellView.scene.add(cellG);
onTheme(() => drawCell());
function cellGeometry(ratio) {
  const u = ratio >= 1 ? Math.min(1, (ratio - 1) / 0.7) : 0;              // 0 = disc, 1 = sphere
  const size = ratio >= 1 ? Math.pow(Math.min(ratio, 1.7), 1 / 3) : Math.sqrt(ratio);
  const prof = [];
  const N = 40;
  for (let k = 0; k <= N; k++) {                                          // from the top centre round to the bottom centre
    const a = k / N * Math.PI, x = Math.sin(a), sgn = Math.cos(a) >= 0 ? 1 : -1;
    const disc = 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.003 * x * x - 1.123 * x ** 4);
    const sphere = Math.abs(Math.cos(a)) * 0.92;
    prof.push(new THREE.Vector2(Math.max(1e-4, x), sgn * ((1 - u) * disc + u * sphere)));
  }
  const g = new THREE.LatheGeometry(prof.reverse(), 72);
  const pos = g.attributes.position, v = new THREE.Vector3();
  const spikes = ratio < 0.85;
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k);
    const th = Math.atan2(v.z, v.x), bump = spikes ? 1 + 0.12 * Math.max(0, Math.sin(12 * th)) * Math.max(0, Math.sin(6 * Math.atan2(v.y, Math.hypot(v.x, v.z)) + 1)) + 0.06 * Math.max(0, Math.sin(12 * th)) : 1;
    pos.setXYZ(k, v.x * size * bump, v.y * size, v.z * size * bump);
  }
  g.computeVertexNormals();
  return g;
}
function drawCell() {
  const out = i * +cIn.value;                         // mol of particles per litre outside (ideal i)
  const ratio = INSIDE / Math.max(0.01, out);         // volume relative to normal (simple model)
  const burst = ratio > 1.7;
  disposeTree(cellG); cellG.clear();
  const m = mat('--bad', 'standard', { roughness: 0.55, side: THREE.DoubleSide });
  if (burst) {
    // torn membrane: pieces of a ring, drifting apart
    for (let k = 0; k < 9; k++) {
      const piece = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 16, 0.45), m);
      piece.rotation.set(Math.PI / 2 + 0.3 * Math.sin(k * 2.3), 0, k / 9 * 2 * Math.PI);
      piece.position.y = 0.15 * Math.sin(k * 1.7);
      cellG.add(piece);
    }
  } else cellG.add(new THREE.Mesh(cellGeometry(ratio), m));
  cellView.invalidate();
  let txt;
  if (Math.abs(out - INSIDE) <= 0.03) txt = `Isotonic: ${out.toFixed(2)} mol/L of particles outside, like inside. No net flow; the cell keeps its shape.`;
  else if (out < INSIDE) txt = burst ? `Strongly hypotonic (${out === 0 ? 'pure water' : out.toFixed(2) + ' mol/L'} outside): water rushed in and the cell burst (hemolysis).`
    : `Hypotonic (${out.toFixed(2)} mol/L outside): water flows in and the cell swells.`;
  else txt = `Hypertonic (${out.toFixed(2)} mol/L outside): water flows out and the cell shrivels (crenation).`;
  $('os-cell-note').textContent = txt;
}

// runs in the view's frame loop, so it pauses while the container is off screen
const loop = () => { if (reduced) return false; tick(); draw(performance.now()); return true; };
function sync() { readout(); draw(performance.now()); }

for (const el of [cIn, TIn, PaIn]) el.addEventListener('input', () => { crossR = crossL = 0; sync(); });
for (const b of $('os-i').querySelectorAll('button')) b.addEventListener('click', () => {
  i = +b.dataset.v; $('os-i').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  crossR = crossL = 0; sync();
});
$('os-presets').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  cIn.value = b.dataset.c; PaIn.value = 0; i = +b.dataset.i;
  $('os-i').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === b.dataset.i));
  crossR = crossL = 0; sync();
});
setInterval(() => { if (view.onScreen && !reduced) readout(); }, 500);
sync();
view.animate(loop);
