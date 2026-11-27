// Module 4: a mixture of N₂, O₂ and Ar in one box (V = 24.5 L, 25 °C). Partial pressures and mole fractions.

import { THREE, View, Swarm, glassBox, geo, col, onTheme } from '../assets/scene3d.js';
import { R } from './data.js';

const $ = id => document.getElementById(id);
const V = 24.5, T = 298.15, PER_MOL = 60;
const SP = [
  { id: 'dal-a', f: 'N₂', col: '--c1', atoms: 2 },
  { id: 'dal-b', f: 'O₂', col: '--c0', atoms: 2 },
  { id: 'dal-c', f: 'Ar', col: '--c2', atoms: 1 },
];
const canvas = $('dal-sim');
const dots = SP.map(() => []);   // per species: [{x, y, z, vx, vy, vz, e (axis), spin}] in unit-cube coordinates

function sync() {
  SP.forEach((s, i) => {
    const N = Math.round(+$(s.id).value * PER_MOL), list = dots[i];
    while (list.length < N) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(0.12 + Math.random() * 0.12);
      list.push({ x: Math.random(), y: Math.random(), z: Math.random(), vx: v.x, vy: v.y, vz: v.z,
        e: new THREE.Vector3().randomDirection(), k: new THREE.Vector3().randomDirection(), spin: 1 + Math.random() * 2 });
    }
    list.length = N;
  });
}

// one box, three gases; N₂ and O₂ as two-atom molecules that tumble, Ar as single atoms
const view = new View(canvas, { az: -0.5, el: 0.35, radius: 1.75 });
glassBox(view, [2, 2, 2]);
const swarms = SP.map(sp => new Swarm(view, 2 * PER_MOL * sp.atoms, { geometry: geo.sphereLo }));
let colours = SP.map(sp => col(sp.col));
onTheme(() => { colours = SP.map(sp => col(sp.col)); draw(); });
const r = 0.045;
function draw() {
  SP.forEach((sp, i) => {
    const sw = swarms[i];
    sw.begin();
    for (const d of dots[i]) {
      const x = (d.x * 2 - 1) * 0.94, y = (d.y * 2 - 1) * 0.94, z = (d.z * 2 - 1) * 0.94;
      if (sp.atoms === 1) sw.put(x, y, z, r * 1.1, colours[i]);
      else for (const sg of [-1, 1]) sw.put(x + sg * d.e.x * r * 0.85, y + sg * d.e.y * r * 0.85, z + sg * d.e.z * r * 0.85, r, colours[i]);
    }
    sw.end();
  });
  view.invalidate();
}
const axis = new THREE.Vector3();
view.animate(dt => {
  dt = Math.min(0.05, dt);
  for (const list of dots) for (const d of list) {
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    for (const [c, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']]) {
      if (d[c] < 0) { d[c] = 0; d[v] = Math.abs(d[v]); } if (d[c] > 1) { d[c] = 1; d[v] = -Math.abs(d[v]); }
    }
    d.e.applyAxisAngle(axis.copy(d.k), d.spin * dt).normalize();
  }
  draw();
  return true;
});

function render() {
  sync();
  const n = SP.map(s => +$(s.id).value);
  const ntot = n.reduce((a, b) => a + b, 0);
  const Pi = n.map(x => (x * R * T) / V), Ptot = Pi.reduce((a, b) => a + b, 0);
  SP.forEach((s, i) => { $(`${s.id}-out`).textContent = `${n[i].toFixed(2)} mol`; });
  // stacked bar
  const W = 520, H = 56, max = (6 * R * T) / V;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  let x = 0;
  SP.forEach((sp, i) => {
    const w = (Pi[i] / max) * (W - 90);
    if (w > 0) s += `<rect x="${x}" y="8" width="${w}" height="26" fill="var(${sp.col})"/>`;
    if (w > 34) s += `<text x="${x + w / 2}" y="26" text-anchor="middle" font-size="11" fill="var(--bg)">${sp.f}</text>`;
    x += w;
  });
  s += `<text x="${x + 6}" y="26" font-size="13" font-weight="700" fill="var(--text)">${Ptot.toFixed(1)} kPa</text>`;
  s += `<text x="0" y="50" font-size="11" fill="var(--text-muted)">P<tspan baseline-shift="sub" font-size="8">total</tspan> = P(N₂) + P(O₂) + P(Ar)</text>`;
  $('dal-bar').innerHTML = s + '</svg>';
  $('dal-table').innerHTML = SP.map((sp, i) =>
    `<tr><td><span class="swatch" style="background:var(${sp.col})"></span> ${sp.f}</td><td class="num">${n[i].toFixed(2)}</td><td class="num">${ntot ? (n[i] / ntot).toFixed(3) : '—'}</td><td class="num">${Pi[i].toFixed(1)}</td></tr>`
  ).join('') + `<tr><td><strong>total</strong></td><td class="num">${ntot.toFixed(2)}</td><td class="num">${ntot ? '1.000' : '—'}</td><td class="num"><strong>${Ptot.toFixed(1)}</strong></td></tr>`;
  const air = Math.abs(n[0] - 0.78) < 0.03 && Math.abs(n[1] - 0.21) < 0.03 && n[2] < 0.05;
  $('dal-note').innerHTML = !ntot ? 'An empty box: no molecules, no pressure.'
    : `Each gas pushes on the walls as if it were alone: P(O₂) = X(O₂) × P<sub>total</sub> = ${ntot ? (n[1] / ntot).toFixed(3) : 0} × ${Ptot.toFixed(1)} kPa = ${Pi[1].toFixed(1)} kPa. ` +
      (air ? 'These are the proportions of dry air at 1 atm.' : 'Add argon: the pressures of N₂ and O₂ do not change, only the total grows.');
  draw();
}
SP.forEach(s => $(s.id).addEventListener('input', render));
render();
