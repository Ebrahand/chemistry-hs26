// Module 2: Henry's law with a closed bottle (gas above water), and O2 solubility against temperature.

import { Plot, cssColor } from '../assets/plot.js';
import { THREE, View, Swarm, glassBox, geo, col, mat, onTheme } from '../assets/scene3d.js';
import { sci, sig } from '../assets/format.js';

const $ = id => document.getElementById(id);
const GASES = {   // Henry's-law constants in water at 25 °C, mol L⁻¹ atm⁻¹; partial pressure in air (atm)
  co2: { f: 'CO₂', k: 3.4e-2, M: 44.01, air: 4.2e-4 },
  o2: { f: 'O₂', k: 1.3e-3, M: 32.00, air: 0.21 },
};
const RT = 0.08206 * 298.15;     // L atm mol⁻¹
const PER_ATM = 8;               // molecules drawn per atm of gas in the headspace
const Pin = $('hl-P'), cv = $('hl-box');
let gas = 'co2', open = false, parts = [], frame = 0;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rand = (a, b) => a + Math.random() * (b - a);
const newP = state => ({
  x: rand(0.08, 0.92), y: state === 'g' ? rand(0.08, 0.46) : rand(0.55, 0.93), z: rand(0.1, 0.9),
  vx: rand(-1, 1), vy: rand(-1, 1), vz: rand(-1, 1), state,
});
const pressure = () => (open ? GASES[gas].air : +Pin.value);
const targets = () => {
  const P = pressure(), g = GASES[gas];
  return { nG: Math.round(PER_ATM * P), nL: Math.round(PER_ATM * P * g.k * RT) };
};
function fill() {   // jump straight to equilibrium (used when closing the bottle or switching gas)
  const { nG, nL } = targets();
  parts = [...Array(nG)].map(() => newP('g')).concat([...Array(nL)].map(() => newP('l')));
}

function step() {
  frame++;
  const { nG, nL } = targets();
  const G = parts.filter(p => p.state === 'g'), L = parts.filter(p => p.state === 'l');
  if (frame % 4 === 0) {
    if (L.length > nL) { const p = L[0]; p.state = 'b'; }                      // too much dissolved: a bubble forms
    else if (L.length < nL && G.length) {                                     // too little: a gas molecule dissolves
      const p = G.reduce((a, b) => (b.y > a.y ? b : a)); p.state = 'l'; p.y = 0.56;
    }
    if (!open && G.length < nG) parts.push(newP('g'));                        // the gas supply keeps P constant
    else if (!open && G.length > nG + 1) G[0].state = 'out';
  }
  for (const p of parts) {
    if (p.state === 'g') {
      p.x += 0.006 * p.vx; p.y += 0.006 * p.vy; p.z += 0.006 * p.vz;
      if (p.y < 0.07) { if (open && Math.abs(p.x - 0.5) < 0.12) p.state = 'out'; else p.vy = Math.abs(p.vy); }
      if (p.y > 0.47) p.vy = -Math.abs(p.vy);
    } else if (p.state === 'l') {
      p.x += 0.0015 * p.vx; p.y += 0.0015 * p.vy; p.z += 0.0015 * p.vz;
      if (p.y < 0.54) p.vy = Math.abs(p.vy);
      if (p.y > 0.94) p.vy = -Math.abs(p.vy);
      if (Math.random() < 0.02) { p.vx = rand(-1, 1); p.vy = rand(-1, 1); p.vz = rand(-1, 1); }
    } else if (p.state === 'b') {
      p.y -= 0.006; p.x += 0.001 * Math.sin(p.y * 40);
      if (p.y < 0.5) { p.state = 'g'; p.vy = -1; }
    } else if (p.state === 'out') {
      p.y -= 0.01;
    }
    if (p.x < 0.07) p.vx = Math.abs(p.vx);
    if (p.x > 0.93) p.vx = -Math.abs(p.vx);
    if (p.z < 0.08) p.vz = Math.abs(p.vz);
    if (p.z > 0.92) p.vz = -Math.abs(p.vz);
  }
  parts = parts.filter(p => p.y > -0.05);
}

// ---------- the bottle in 3D: glass box, water in the lower half, a lid with a slot that opens ----------
const BW = 1.8, BH = 1.8, BD = 1.1;
const view = new View(cv, { az: -0.45, el: 0.3, extent: [1.0, 1.0, 0.6] });
glassBox(view, [BW, BH, BD]);
const water = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.995, BH * 0.47, BD * 0.995), mat('--accent', 'basic', { transparent: true, opacity: 0.22, depthWrite: false }));
water.position.y = -BH / 2 + BH * 0.47 / 2;
const surface = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(BW, BD).rotateX(-Math.PI / 2)), mat('--accent', 'line'));
surface.position.y = -BH / 2 + BH * 0.47;
const lidM = mat('--text-muted', 'lambert', { transparent: true, opacity: 0.6 });
const lid = new THREE.Mesh(new THREE.BoxGeometry(BW, 0.03, BD), lidM);
const lidL = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.38, 0.03, BD), lidM), lidR = lidL.clone();
lid.position.y = lidL.position.y = lidR.position.y = BH / 2;
lidL.position.x = -BW * 0.31; lidR.position.x = BW * 0.31;
view.scene.add(water, surface, lid, lidL, lidR);
const dots = new Swarm(view, 200, { geometry: geo.sphereLo });
const bubbles = new Swarm(view, 60, { geometry: geo.sphereLo, material: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }) });
const gasLabel = view.label('', { at: [-BW / 2 + 0.05, BH / 2 - 0.15, BD / 2], cls: 'tick', anchor: 'l' });
view.label('water', { at: [-BW / 2 + 0.05, -BH / 2 + 0.1, BD / 2], cls: 'tick', anchor: 'l' });
onTheme(() => draw());

function draw() {
  const c = col(gas === 'co2' ? '--c0' : '--c2');
  lid.visible = !open; lidL.visible = lidR.visible = open;
  dots.begin(); bubbles.begin();
  for (const p of parts) {
    const x = (p.x - 0.5) * BW, y = (0.5 - p.y) * BH, z = (p.z - 0.5) * BD;
    if (p.state === 'b') bubbles.put(x, y, z, 0.05, c); else dots.put(x, y, z, 0.035, c);
  }
  dots.end(); bubbles.end();
  gasLabel.set(open ? 'open: gas escapes into the air' : 'gas');
  view.invalidate();
}

function readout() {
  const g = GASES[gas], P = pressure(), S = g.k * P;
  $('hl-P-out').textContent = open ? `${sig(P, 2)} atm (air)` : `${P.toFixed(2)} atm (${(P * 101.325).toFixed(0)} kPa)`;
  const mass = S * g.M;   // g/L
  $('hl-readout').innerHTML =
    `<tr><td>k</td><td class="num">${sci(g.k, 2)} mol L⁻¹ atm⁻¹</td></tr>` +
    `<tr><td>S = k·P</td><td class="num">${S === 0 ? '0' : sig(S, 2)} mol/L</td></tr>` +
    `<tr><td>in mass</td><td class="num">${mass >= 0.1 ? mass.toFixed(2) + ' g/L' : (mass * 1000).toPrecision(2) + ' mg/L'}</td></tr>`;
  let note;
  if (open) note = gas === 'co2'
    ? 'The bottle is open. The partial pressure of CO₂ above the soda drops to that of air, about 0.0004 atm, so the equilibrium solubility drops 10 000-fold. The extra CO₂ leaves as bubbles: the soda fizzes and slowly goes flat.'
    : 'The bottle is open to air, where the partial pressure of O₂ is 0.21 atm. Water in contact with air holds about 9 mg/L of O₂ at 20 °C, 8 mg/L at 25 °C: enough for fish, but not much.';
  else note = gas === 'co2'
    ? `Double the pressure and you double the solubility. A soda is bottled under a few atm of CO₂: at ${P.toFixed(1)} atm, ${sig(S, 2)} mol/L (about ${(S * g.M).toFixed(1)} g/L) is dissolved.`
    : 'O₂ is about 26 times less soluble than CO₂. Both molecules are non-polar, but CO₂ is larger and more polarisable, and its polar C=O bonds attract water molecules, so it interacts more strongly with water.';
  $('hl-note').textContent = note;
}

// runs in the view's frame loop, so it pauses while the bottle is off screen
const loop = () => { if (reduced) return false; step(); draw(); return true; };
function sync() { readout(); if (reduced) fill(); draw(); }

Pin.addEventListener('input', () => { open = false; sync(); });
$('hl-open').addEventListener('click', () => { open = true; sync(); });
$('hl-close').addEventListener('click', () => { open = false; fill(); sync(); });
for (const b of $('hl-gas').querySelectorAll('button')) b.addEventListener('click', () => {
  gas = b.dataset.v; open = false;
  $('hl-gas').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  fill(); sync();
});
fill(); readout(); draw();
view.animate(loop);

// ---- O2 from air dissolved in fresh water at 1 atm (mg/L), standard saturation table
const O2 = [[0, 14.62], [5, 12.77], [10, 11.29], [15, 10.08], [20, 9.09], [25, 8.26], [30, 7.56], [35, 6.95], [40, 6.41]];
new Plot($('o2-plot')).draw({
  x: { min: 0, max: 40, label: 'water temperature (°C)' },
  y: { min: 0, max: 16, label: 'dissolved O₂ (mg/L)' },
  series: [{ points: O2, color: '--c2', dots: true }],
});
