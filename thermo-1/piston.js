// Module 2: a reaction in a cylinder at constant pressure. ΔH = q_p, w = −PΔV = −Δn_gas·RT, ΔE = ΔH + w.

import { SPECIES, byId, sumProp, eqText, sgn, R, T0 } from '../assets/thermo.js';

import { THREE, View, Swarm, geo, col, mat, onTheme, arrow, disposeTree } from '../assets/scene3d.js';

const $ = id => document.getElementById(id);
const sel = $('pv-rxn'), xIn = $('pv-x');
const IDS = ['hydrogen', 'methane', 'propane', 'haber', 'lime', 'vapwater'];
sel.innerHTML = IDS.map(id => `<option value="${id}">${byId(id).name}</option>`).join('');

const RT = R * T0 / 1000;               // kJ/mol, 2.479
const VM = R * T0 / 101325 * 1000;      // L/mol at 1 atm, 24.47
const gasMoles = (eq, side) => Object.entries(eq)
  .filter(([sp, c]) => sp.endsWith('(g)') && Math.sign(c) === side)
  .reduce((a, [, c]) => a + Math.abs(c), 0);

// ---------- the cylinder in 3D ----------
const view = new View($('pv-diagram'), { az: 0.35, el: 0.28, extent: [1.45, 1.05, 0.7], target: [0.25, 0.95, 0] });
const scene = new THREE.Group();
view.scene.add(scene);
const RC = 0.6, COND = 0.15, HMAX = 1.25;
const L = {};
for (const [k, c] of [['atm', 'tick'], ['gas', 'title'], ['mol', 'tick'], ['cond', 'tick'], ['q', 'title'], ['qtxt', 'tick']]) L[k] = view.label('', { cls: c });
L.atm.set('atmosphere, P = 1 atm'); L.cond.set('solids / liquids');
L.q.el.style.color = 'var(--c0)';
const gasDots = new Swarm(view, 40, { geometry: geo.sphereLo });
let lastArgs = null;
onTheme(() => lastArgs && draw(...lastArgs));

function draw(n, q) {
  lastArgs = [n, q];
  disposeTree(scene); scene.clear();
  const r = byId(sel.value), ni = gasMoles(r.eq, -1), nf = gasMoles(r.eq, 1);
  const gh = (n / Math.max(ni, nf, 1)) * HMAX, top = COND + gh;
  // glass wall, base, condensed layer, gas, piston
  const wallH = COND + HMAX + 0.35;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, wallH, 48, 1, true), mat('--accent', 'basic', { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  wall.position.y = wallH / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RC, 0.008, 6, 64), mat('--plot-axis', 'basic'));
  rim.rotation.x = Math.PI / 2; rim.position.y = wallH;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.03, RC + 0.03, 0.04, 48), mat('--plot-axis', 'lambert'));
  base.position.y = -0.02;
  const cond = new THREE.Mesh(new THREE.CylinderGeometry(RC - 0.01, RC - 0.01, COND, 48), mat('--cB', 'lambert'));
  cond.position.y = COND / 2;
  scene.add(wall, rim, base, cond);
  if (gh > 0.01) {
    const gas = new THREE.Mesh(new THREE.CylinderGeometry(RC - 0.01, RC - 0.01, gh, 48), mat('--accent', 'basic', { transparent: true, opacity: 0.12, depthWrite: false }));
    gas.position.y = COND + gh / 2;
    scene.add(gas);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.01, RC + 0.01, 0.08, 48), mat('--text-muted', 'standard', { roughness: 0.5, metalness: 0.3 }));
  piston.position.y = top + 0.04;
  scene.add(piston);
  // the atmosphere pushing down on the piston
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4, x = 0.3 * Math.cos(a), z = 0.3 * Math.sin(a);
    scene.add(arrow([x, top + 0.42, z], [x, top + 0.1, z], 0.012, mat('--plot-axis', 'lambert')));
  }
  // heat in or out, through the wall on the left
  L.q.show = L.qtxt.show = Math.abs(q) > 0.01;
  if (Math.abs(q) > 0.01) {
    const y = COND + 0.25, out = q < 0, inner = [-RC - 0.05, y, 0], outer = [-RC - 0.75, y, 0];
    scene.add(arrow(out ? inner : outer, out ? outer : inner, 0.03, mat('--c0', 'lambert')));
    L.q.pos.set(-RC - 0.4, y, 0); L.q.dy = -18;
    L.qtxt.set(`heat ${out ? 'out' : 'in'}`); L.qtxt.pos.set(-RC - 0.4, y, 0); L.qtxt.dy = 18;
  }
  L.q.set('q');
  // a few gas molecules, deterministic positions
  gasDots.begin();
  const dots = Math.round(n * 6), c = col('--accent');
  for (let k = 0; k < dots; k++) {
    const u = (k * 0.6180339887) % 1, v = (k * 0.7548776662 + 0.3) % 1, w = (k * 0.5698402910 + 0.1) % 1;
    const a = u * 2 * Math.PI, rr = Math.sqrt(w) * (RC - 0.06);
    gasDots.put(rr * Math.cos(a), COND + 0.04 + v * Math.max(0, gh - 0.08), rr * Math.sin(a), 0.03, c);
  }
  gasDots.end();
  L.atm.pos.set(RC + 0.15, top + 0.3, 0); L.atm.anchor = 'l';
  L.gas.set(`${(n * VM).toFixed(1)} L gas`); L.gas.pos.set(RC + 0.15, COND + gh / 2, 0); L.gas.anchor = 'l'; L.gas.dy = -8;
  L.mol.set(`${+n.toFixed(2)} mol`); L.mol.pos.set(RC + 0.15, COND + gh / 2, 0); L.mol.anchor = 'l'; L.mol.dy = 9;
  L.cond.pos.set(RC + 0.15, COND / 2, 0); L.cond.anchor = 'l';
  view.invalidate();
}

function render() {
  const r = byId(sel.value), x = +xIn.value;
  const dH = sumProp(r.eq, 'H');
  const ni = gasMoles(r.eq, -1), nf = gasMoles(r.eq, 1), dn = nf - ni;
  const n = ni + x * dn;
  const q = x * dH, w = -x * dn * RT, dE = q + w;
  $('pv-x-out').textContent = `${Math.round(x * 100)} %`;

  draw(n, q);

  const rows = [
    ['Reaction', eqText(r.eq)],
    ['Δn<sub>gas</sub> (so far)', `${sgn(x * dn, 2)} mol`],
    ['ΔV = Δn·RT/P', `${sgn(x * dn * VM, 1)} L`],
    ['q<sub>p</sub> = ΔH', `${sgn(q, 1)} kJ`],
    ['w = −PΔV', `${sgn(w, 2)} kJ`],
    ['ΔE = q + w', `${sgn(dE, 1)} kJ`],
  ];
  $('pv-readout').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num" style="white-space:normal">${b}</td></tr>`).join('');

  let note;
  if (dn === 0) note = 'No gas is made or used, so the piston does not move: w = 0 and ΔE = ΔH.';
  else if (dn > 0) note = `Gas is made, so the gas pushes the piston up against the atmosphere: the system does work (w &lt; 0) and ΔE is smaller than ΔH.`;
  else note = `Gas is used up, so the atmosphere pushes the piston down: work is done on the system (w &gt; 0) and ΔE is larger than ΔH.`;
  if (dn !== 0) note += ` The work is only ${(Math.abs(dn * RT / dH) * 100).toFixed(1)} % of ΔH: for most reactions ΔE ≈ ΔH.`;
  if (r.id === 'vapwater') note += ' Evaporation is the exception where the work is a noticeable share.';
  $('pv-note').innerHTML = note;
}

sel.addEventListener('change', () => { xIn.value = 0; render(); });
xIn.addEventListener('input', render);
render();
