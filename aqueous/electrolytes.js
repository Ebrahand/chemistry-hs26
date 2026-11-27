// Module 1: conductivity tester. What is in the solution (ions or molecules), and does the bulb light?

import { THREE, View, mat, col, onTheme, beaker, tube, disposeTree } from '../assets/scene3d.js';

const $ = id => document.getElementById(id);

// units: particles each formula unit gives when dissolved; weak: drawn as mostly molecules with one ionized
const SOL = [
  { k: 'NaCl', label: 'NaCl', name: 'table salt, NaCl', type: 'strong', ions: [['Na⁺', 1], ['Cl⁻', -1]], eq: 'NaCl(s) → Na⁺(aq) + Cl⁻(aq)' },
  { k: 'CaCl2', label: 'CaCl₂', name: 'calcium chloride, CaCl₂', type: 'strong', ions: [['Ca²⁺', 2], ['Cl⁻', -1], ['Cl⁻', -1]], eq: 'CaCl₂(s) → Ca²⁺(aq) + 2 Cl⁻(aq)' },
  { k: 'KNO3', label: 'KNO₃', name: 'potassium nitrate, KNO₃', type: 'strong', ions: [['K⁺', 1], ['NO₃⁻', -1]], eq: 'KNO₃(s) → K⁺(aq) + NO₃⁻(aq): the nitrate ion stays in one piece' },
  { k: 'HCl', label: 'HCl', name: 'hydrochloric acid, HCl', type: 'strong', ions: [['H⁺', 1], ['Cl⁻', -1]], eq: 'HCl(aq) → H⁺(aq) + Cl⁻(aq): a strong acid ionizes completely' },
  { k: 'AcOH', label: 'CH₃COOH', name: 'acetic acid (vinegar), CH₃COOH', type: 'weak', mol: 'CH₃COOH', ions: [['H⁺', 1], ['CH₃COO⁻', -1]], eq: 'CH₃COOH(aq) ⇌ H⁺(aq) + CH₃COO⁻(aq): only about 1 % ionized' },
  { k: 'NH3', label: 'NH₃', name: 'ammonia, NH₃', type: 'weak', mol: 'NH₃', ions: [['NH₄⁺', 1], ['OH⁻', -1]], eq: 'NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq): about 1 % reacts' },
  { k: 'suc', label: 'sugar', name: 'sugar (sucrose), C₁₂H₂₂O₁₁', type: 'non', mol: 'C₁₂H₂₂O₁₁', eq: 'C₁₂H₂₂O₁₁(s) → C₁₂H₂₂O₁₁(aq): whole molecules' },
  { k: 'EtOH', label: 'ethanol', name: 'ethanol, C₂H₅OH', type: 'non', mol: 'C₂H₅OH', eq: 'C₂H₅OH(l) → C₂H₅OH(aq): whole molecules' },
  { k: 'H2O', label: 'nothing', name: 'pure water', type: 'none', eq: 'Pure water: practically no ions' },
];
let cur = SOL[0];
$('el-pick').innerHTML = SOL.map((s, i) => `<button class="btn${i ? '' : ' primary'}" type="button" data-i="${i}">${s.label}</button>`).join('');
$('el-pick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('el-pick').querySelectorAll('button').forEach(x => x.classList.toggle('primary', x === b));
  cur = SOL[+b.dataset.i]; render();
});

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- the tester in 3D: beaker, two electrodes, wires, battery and bulb ----------
const view = new View($('el-diagram'), { az: -0.35, el: 0.28, extent: [1.15, 1.12, 0.5], target: [0, 1.05, 0] });
const fixed = new THREE.Group(), sample = new THREE.Group();
view.scene.add(fixed, sample);
const BR = 1.05, LEVEL = 1.0, EX = 0.62;
let bulbGlass, halo, labels = [];
function buildFixed() {
  disposeTree(fixed); fixed.clear();
  fixed.add(beaker({ r: BR, h: 1.25, level: LEVEL, liquid: '--c1', opacity: 0.1 }));
  const metal = mat('--text-muted', 'standard', { roughness: 0.4, metalness: 0.5 });
  for (const x of [-EX, EX]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.35), metal);
    e.position.set(x, 0.75, 0);
    fixed.add(e);
  }
  // wires from the electrodes up to the battery and the bulb
  const wire = mat('--text-muted', 'lambert');
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  fixed.add(tube([V(-EX, 1.25), V(-EX, 2.0), V(-0.42, 2.0)], 0.014, wire));
  fixed.add(tube([V(-0.18, 2.0), V(0.08, 2.0)], 0.014, wire));
  fixed.add(tube([V(0.36, 2.0), V(EX, 2.0), V(EX, 1.25)], 0.014, wire));
  const battery = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 24), mat('--c3', 'standard', { roughness: 0.5 }));
  battery.rotation.z = Math.PI / 2; battery.position.set(-0.3, 2.0, 0);
  fixed.add(battery);
  bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 16), new THREE.MeshStandardMaterial({ color: 0xffd54a, emissive: 0xffc400, transparent: true, opacity: 0.9 }));
  bulbGlass.position.set(0.22, 2.0, 0);
  halo = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.2, depthWrite: false }));
  halo.position.copy(bulbGlass.position);
  fixed.add(bulbGlass, halo);
  view.label('−', { at: [-EX, 1.32, 0], cls: 'title' });
  view.label('+', { at: [EX, 1.32, 0], cls: 'title' });
  view.label('battery', { at: [-0.3, 2.0, 0], cls: 'tick', dy: -18 });
}
buildFixed();
onTheme(() => { buildFixed(); render(); });

function render() {
  // particles
  const parts = [];
  if (cur.type === 'strong') for (let i = 0; i < 6; i++) for (const ion of cur.ions) parts.push({ ion: true, t: ion[0], q: ion[1] });
  else if (cur.type === 'weak') { for (let i = 0; i < 9; i++) parts.push({ ion: false, t: cur.mol }); for (const ion of cur.ions) parts.push({ ion: true, t: ion[0], q: ion[1] }); }
  else if (cur.type === 'non') for (let i = 0; i < 8; i++) parts.push({ ion: false, t: cur.mol });
  const r = rng(cur.k.length * 977 + cur.k.charCodeAt(0));
  const placed = [];
  for (const p of parts) {
    const size = p.ion ? 0.1 : 0.2;
    for (let tries = 0; tries < 400; tries++) {
      const a = r() * 2 * Math.PI, rad = Math.sqrt(r()) * (BR - 0.18);
      const x = rad * Math.cos(a), z = rad * Math.sin(a), y = 0.15 + r() * (LEVEL - 0.3);
      if (Math.abs(Math.abs(x) - EX) < 0.08 + size && Math.abs(z) < 0.25 + size) continue;   // not inside an electrode
      if (placed.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2 > (size + o.size + 0.08) ** 2)) { placed.push({ ...p, x, y, z, size }); break; }
    }
  }
  disposeTree(sample); sample.clear();
  for (const L of labels) view.removeLabel(L);
  labels = [];
  for (const p of placed) {
    let m;
    if (p.ion) {
      m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), mat(p.q > 0 ? '--c0' : '--c1', 'standard', { roughness: 0.45 }));
    } else {
      m = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 6, 16), mat('--cB', 'standard', { roughness: 0.6 }));
      m.rotation.set(r() * 3, r() * 3, Math.PI / 2 + (r() - 0.5));
    }
    m.position.set(p.x, p.y, p.z);
    sample.add(m);
    labels.push(view.label(p.t, { at: [p.x, p.y, p.z], cls: 'ion' }));
  }
  const glow = { strong: 1, weak: 0.3, non: 0, none: 0 }[cur.type];
  bulbGlass.material.emissiveIntensity = glow * 1.6;
  bulbGlass.material.color.set(glow ? 0xffd54a : col('--surface'));
  halo.visible = glow > 0; halo.material.opacity = 0.12 + 0.2 * glow; halo.scale.setScalar(0.6 + 0.5 * glow);
  view.invalidate();
  $('el-eq').textContent = cur.eq;
  const note = {
    strong: `<strong>Strong electrolyte.</strong> ${cur.name} breaks up completely into ions. The ions carry the current, so the bulb glows brightly.${cur.ions.length > 2 ? ' Each formula unit gives three ions, so this solution conducts even better than NaCl at the same concentration.' : ''}`,
    weak: `<strong>Weak electrolyte.</strong> Most of the ${cur.name.split(',')[0]} stays as molecules; only a small fraction forms ions, so the bulb glows dimly. (One pair is drawn per ten molecules to make it visible; in reality it is about one in a hundred.)`,
    non: `<strong>Nonelectrolyte.</strong> ${cur.name[0].toUpperCase() + cur.name.slice(1)} dissolves as whole, neutral molecules. Nothing carries the current: the bulb stays dark, even though the solid has dissolved completely.`,
    none: '<strong>Pure water</strong> contains almost no ions, so the bulb stays dark. Tap water conducts a little because of dissolved salts (Ca²⁺, Mg²⁺, HCO₃⁻, …).',
  }[cur.type];
  $('el-note').innerHTML = note;
}
render();
