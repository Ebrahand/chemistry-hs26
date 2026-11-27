// Module 2: potential-energy surface of A + BC → AB + C in 3D (Ea, ΔE, Ea(reverse) marked on it), and the molecules of a
// gas as a 3D cloud in velocity space with the sphere ½Mu² = Ea, at two temperatures. All views turn and zoom
// (mouse, trackpad or fingers; assets/scene3d.js).

import { sig, sci } from '../assets/format.js';
import { THREE, View, Swarm, geo, col, mat, onTheme, zUp, rampColor, gridSurface, tube, dimArrow, dashes, onTop, linkViews, disposeTree } from '../assets/scene3d.js';

// smooth step with zero slope at both ends
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

const $ = id => document.getElementById(id);
const R = 8.314;
const sgn = (x, d = 0) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d);

/* ------------------------------------------------------------------ */
/* Potential-energy surface                                            */
/* ------------------------------------------------------------------ */
// Coordinates u = A–B distance, v = B–C distance, both scaled to 0…1. The valley (minimum-energy path) runs along
// v = r0 (BC bonded, A far away), bends round the corner and leaves along u = r0 (AB bonded, C far away).
// s = position along the valley (0 … 1), d = signed distance from it (> 0 towards "all three atoms apart").
const r0 = 0.17, rho = 0.22, N = 58;
const eaIn = $('pr-Ea'), deIn = $('pr-dE'), sIn = $('pr-s');
const VALLEY = [];
{
  const pts = [], nrm = [];
  for (let i = 0; i <= 60; i++) { pts.push([1 - i / 60 * (1 - r0 - rho), r0]); nrm.push([0, 1]); }
  for (let i = 1; i <= 60; i++) {
    const th = -Math.PI / 2 - i / 60 * Math.PI / 2, c = [r0 + rho, r0 + rho];
    const q = [c[0] + rho * Math.cos(th), c[1] + rho * Math.sin(th)];
    pts.push(q); nrm.push([(c[0] - q[0]) / rho, (c[1] - q[1]) / rho]);
  }
  for (let i = 1; i <= 60; i++) { pts.push([r0, r0 + rho + i / 60 * (1 - r0 - rho)]); nrm.push([1, 0]); }
  let L = 0; const len = [0];
  for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); len.push(L); }
  pts.forEach((p, i) => VALLEY.push({ u: p[0], v: p[1], n: nrm[i], s: len[i] / L }));
}
const valleyAt = s => {
  let i = VALLEY.findIndex(p => p.s >= s); if (i <= 0) return VALLEY[Math.max(0, i)];
  const a = VALLEY[i - 1], b = VALLEY[i], t = (s - a.s) / (b.s - a.s);
  return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, s };
};
// grid: nearest valley point of every node (independent of the sliders, so computed once)
const GU = Array.from({ length: N }, (_, i) => i / (N - 1));
const NEAR = GU.map(u => GU.map(v => {
  let best = 1e9, k = 0;
  for (let i = 0; i < VALLEY.length; i++) { const dd = (u - VALLEY[i].u) ** 2 + (v - VALLEY[i].v) ** 2; if (dd < best) { best = dd; k = i; } }
  const q = VALLEY[k], d = Math.sqrt(best), sign = (u - q.u) * q.n[0] + (v - q.v) * q.n[1] >= 0 ? 1 : -1;
  return { s: q.s, d: sign * d };
}));

let Ea = +eaIn.value, dE = +deIn.value;
const Vs = s => (s < 0.5 ? Ea * ease((s - 0.12) / 0.38) : Ea + (dE - Ea) * ease((s - 0.5) / 0.38));
const plateau = () => Math.max(Ea, dE, 0) + 35;      // A + B + C, all apart
function energy(n) {
  const V = Vs(n.s), Pl = plateau(), w = n.d >= 0 ? 0.3 : 0.06;
  return V + (Pl - V) * (1 - Math.exp(-((n.d / w) ** 2)));
}
const ZS = 1.5 / 300;                                     // world height per kJ/mol
const W = u => (u - 0.5) * 2.2;                            // u, v → world x, y
const Z = E => E * ZS - 0.35;

// ---------- 3D scene (built with z up, turned into three.js coordinates by zUp) ----------
const pesView = new View($('pr-diagram'), { az: 0.8 + Math.PI / 2, el: 0.68, extent: [1.25, 0.75, 0.9] });
const surf = new THREE.Group(), mol = new THREE.Group();
pesView.scene.add(surf, mol);
const caption = document.createElement('div');
caption.className = 'v3d-caption';
pesView.wrap.append(caption);
const L = {};   // labels
for (const [k, t, c] of [['ts', 'transition state ‡', 'title'], ['rea', 'A + B–C', 'tick'], ['pro', 'A–B + C', 'tick'],
  ['apart', 'A + B + C (all apart)', 'tick'], ['ea', 'Eₐ', 'title'], ['er', 'Eₐ(rev)', 'title'], ['de', 'ΔE', 'title'],
  ['ax1', 'A–B distance →', 'tick'], ['ax2', 'B–C distance →', 'tick']]) L[k] = pesView.label(t, { cls: c });
L.ea.el.style.color = 'var(--c0)'; L.er.el.style.color = 'var(--c1)';
const P3 = (u, v, E) => zUp([W(u), W(v), Z(E)]);

// surface, path, energy arrows: rebuilt when Ea or ΔE change
function buildPES() {
  disposeTree(surf); surf.clear();
  const Elo = Math.min(0, dE), Ehi = plateau();
  const E = NEAR.map(row => row.map(energy));
  surf.add(gridSurface({ nx: N, ny: N, at: (i, j) => P3(GU[i], GU[j], E[i][j]), color: (i, j) => rampColor((E[i][j] - Elo + 10) / (Ehi - Elo + 10)) }));
  // minimum-energy path, just above the surface
  surf.add(tube(VALLEY.map(p => P3(p.u, p.v, Vs(p.s)).add(new THREE.Vector3(0, 0.012, 0))), 0.009, mat('--text', 'basic')));
  const sad = valleyAt(0.5), rea = valleyAt(0.03), pro = valleyAt(0.86);
  const muted = mat('--text-muted', 'basic');
  const dash = (pts, m) => { for (const d of dashes(pts, 0.04, 0.03)) surf.add(onTop(tube(d, 0.004, m))); };
  dash([P3(rea.u, rea.v, 0), P3(sad.u, sad.v, 0), P3(pro.u, pro.v, 0)], muted);
  if (Math.abs(dE) > 2) dash([P3(pro.u, pro.v, dE), P3(sad.u, sad.v, dE)], muted);
  // arrows beside the pass: Ea up from the reactant level, Ea(rev) up from the product level; ΔE at the products
  const side = new THREE.Vector3(0.15, 0, 0.15);
  const S0 = P3(sad.u, sad.v, 0), Sa = P3(sad.u, sad.v, Ea), Sd = P3(sad.u, sad.v, dE);
  surf.add(onTop(dimArrow(S0.clone().sub(side), Sa.clone().sub(side), 0.008, mat('--c0', 'lambert'))));
  surf.add(onTop(dimArrow(Sd.clone().add(side), Sa.clone().add(side), 0.008, mat('--c1', 'lambert'))));
  const P0 = P3(pro.u, pro.v, 0), Pd = P3(pro.u, pro.v, dE);
  surf.add(onTop(dimArrow(P0, Pd, 0.008, mat('--text', 'lambert'))));
  const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
  // labels outside the pair of arrows (in the starting view −side is to the right on screen)
  L.ea.pos.copy(mid(S0, Sa).sub(side)); L.ea.anchor = 'l'; L.ea.dx = 8;
  L.er.pos.copy(mid(Sd, Sa).add(side)); L.er.anchor = 'r'; L.er.dx = -8;
  L.de.pos.copy(mid(P0, Pd)); L.de.dx = 16; L.de.show = Math.abs(dE) > 4;
  L.ts.pos.copy(Sa); L.ts.anchor = 'b'; L.ts.dy = -12;
  L.rea.pos.copy(P3(valleyAt(0).u, valleyAt(0).v, 0)); L.rea.dy = 18;
  L.pro.pos.copy(P3(valleyAt(1).u, valleyAt(1).v, dE)); L.pro.dy = 18;
  L.apart.pos.copy(P3(0.88, 0.88, plateau())); L.apart.dy = -12;
  // the two distance axes along the back edges (where the other distance is very short)
  const tz = plateau() + 6, o = P3(0, 0, tz), x1 = P3(1, 0, tz), y1 = P3(0, 1, tz);
  surf.add(tube([o, x1], 0.004, mat('--plot-axis', 'basic')), tube([o, y1], 0.004, mat('--plot-axis', 'basic')));
  L.ax1.pos.copy(o.clone().lerp(x1, 0.75)); L.ax1.dy = -10;
  L.ax2.pos.copy(o.clone().lerp(y1, 0.75)); L.ax2.dy = -10;
  placeMolecule();
}

// the three atoms themselves ride along the path: A–B and B–C distances are the two coordinates of the surface
const atomA = new THREE.Mesh(geo.sphere, mat('--c0', 'standard', { roughness: 0.4 }));
const atomB = new THREE.Mesh(geo.sphere, mat('--c1', 'standard', { roughness: 0.4 }));
const atomC = new THREE.Mesh(geo.sphere, mat('--cB', 'standard', { roughness: 0.4 }));
atomA.scale.setScalar(0.045); atomB.scale.setScalar(0.05); atomC.scale.setScalar(0.05);
const bonds = new THREE.Group();
mol.add(atomA, atomB, atomC, bonds);
function placeMolecule() {
  const s = +sIn.value / 100, q = valleyAt(s), Eb = Vs(s);
  const base = P3(q.u, q.v, Eb).add(new THREE.Vector3(0, 0.11, 0));
  const k = 0.55, dir = new THREE.Vector3(1, 0, -1).normalize();   // the molecule lies along the surface diagonal
  atomB.position.copy(base);
  atomA.position.copy(base).addScaledVector(dir, -(q.u * k + 0.05));
  atomC.position.copy(base).addScaledVector(dir, q.v * k + 0.05);
  disposeTree(bonds); bonds.clear();
  const bond = r => (r < r0 * 1.3 ? 'full' : r < r0 * 2.2 ? 'part' : null);
  for (const [a, b, r] of [[atomA, atomB, q.u], [atomB, atomC, q.v]]) {
    const kind = bond(r);
    if (kind === 'full') bonds.add(tube([a.position, b.position], 0.012, mat('--text-muted', 'lambert')));
    else if (kind === 'part') for (const d of dashes([a.position, b.position], 0.02, 0.015)) bonds.add(tube(d, 0.008, mat('--text-muted', 'lambert')));
  }
  const what = s < 0.25 ? 'reactants' : s > 0.75 ? 'products' : Math.abs(s - 0.5) < 0.06 ? 'transition state: bonds half broken, half formed' : s < 0.5 ? 'B–C stretching, A–B forming' : 'A–B forming, B–C breaking';
  caption.innerHTML = `<span style="color:var(--c0)">●</span> A <span style="color:var(--c1)">●</span> B <span style="color:var(--cB)">●</span> C · ${what} · E = ${sgn(Math.round(Eb))} kJ/mol`;
  pesView.invalidate();
}
onTheme(buildPES);

function renderProfile(changed) {
  Ea = +eaIn.value; dE = +deIn.value;
  // the top of the hill can never lie below the products
  if (Ea < dE + 5) {
    if (changed === 'dE') { Ea = Math.min(200, dE + 5); eaIn.value = Ea; }
    else { dE = Ea - 5; deIn.value = dE; }
  }
  const Er = Ea - dE;
  $('pr-Ea-out').textContent = `${Ea} kJ/mol`;
  $('pr-dE-out').textContent = `${sgn(dE)} kJ/mol`;
  $('pr-s-out').textContent = `${sIn.value} %`;
  const rows = [
    ['E<sub>a</sub> forward', `${Ea} kJ/mol`],
    ['ΔE', `${sgn(dE)} kJ/mol (${dE < 0 ? 'exothermic' : dE > 0 ? 'endothermic' : 'thermoneutral'})`],
    ['E<sub>a</sub> reverse = E<sub>a</sub> − ΔE', `${Ea} − (${sgn(dE)}) = <strong>${Er} kJ/mol</strong>`],
    ['k<sub>forward</sub> / k<sub>reverse</sub> at 25 °C (same A)', sci(Math.exp(-(Ea - Er) * 1000 / (R * 298.15)), 2)],
  ];
  $('pr-readout').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num" style="white-space:normal">${b}</td></tr>`).join('');
  $('pr-note').innerHTML = dE < 0
    ? `Exothermic: the product valley lies lower, so going back means climbing ${Er} kJ/mol instead of ${Ea}. The reverse reaction is the slower one.`
    : dE > 0
      ? `Endothermic: the product valley lies higher, so the reverse reaction has the smaller climb (${Er} kJ/mol) and is the faster one.`
      : 'With ΔE = 0 both valleys lie at the same height: both directions climb the same pass and run equally fast.';
  buildPES();
}
eaIn.addEventListener('input', () => renderProfile('Ea'));
deIn.addEventListener('input', () => renderProfile('dE'));
sIn.addEventListener('input', () => { $('pr-s-out').textContent = `${sIn.value} %`; placeMolecule(); });
let anim = null;
$('pr-go').addEventListener('click', () => {
  if (anim) return;
  const t0 = performance.now(), from = +sIn.value >= 100 ? 0 : +sIn.value, dur = 3500 * (1 - from / 100) + 300;
  const tick = t => {
    const f = Math.min(1, (t - t0) / dur);
    sIn.value = Math.round(from + (100 - from) * f);
    $('pr-s-out').textContent = `${sIn.value} %`; placeMolecule();
    anim = f < 1 ? requestAnimationFrame(tick) : null;
  };
  anim = requestAnimationFrame(tick);
});
renderProfile();

/* ------------------------------------------------------------------ */
/* Velocity-space cloud                                                */
/* ------------------------------------------------------------------ */
const t1In = $('mb-T1'), t2In = $('mb-T2'), mbEa = $('mb-Ea');
const M = 0.028;                 // kg/mol (N₂)
const ND = 3000;
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// one set of standard-normal velocities, scaled by √(RT/M) for each temperature, so the two clouds differ only by T
const G = Array.from({ length: ND }, () => [gauss(), gauss(), gauss()]);
const G2 = G.map(g => g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
// erfc, Numerical Recipes (relative error < 1.2e-7)
function erfc(x) {
  const t = 1 / (1 + 0.5 * x);
  return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 +
    t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
}
// fraction of molecules with kinetic energy ≥ Ea in a 3D gas (outside the sphere)
const tail = x => erfc(Math.sqrt(x)) + 2 * Math.sqrt(x / Math.PI) * Math.exp(-x);

let T1 = +t1In.value, T2 = +t2In.value, EaC = +mbEa.value;
// two linked 3D panels (lower and higher T), turned and zoomed together; velocities scaled so the panel edge is 1
const panels = [['mb-plot1', '--c0'], ['mb-plot2', '--c1']].map(([id, c]) => {
  const v = new View($(id), { ortho: true, az: -0.9 + Math.PI / 2, el: 0.35, radius: 1.05, margin: 1.12, hint: false });
  const inside = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false }));
  const outside = new Swarm(v, ND, { geometry: geo.sphereLo });
  const sphere = new THREE.Group();
  const axes = new THREE.Group();
  v.scene.add(inside, sphere, axes);
  const title = document.createElement('div');
  title.className = 'v3d-caption top';
  v.wrap.append(title);
  for (const [a, t] of [[[1, 0, 0], 'uₓ'], [[0, 1, 0], 'u_y'], [[0, 0, 1], 'u_z']]) {
    axes.add(tube([zUp(a.map(x => -0.92 * x)), zUp(a.map(x => 0.92 * x))], 0.003, mat('--plot-axis', 'basic')));
    v.label(t.replace('u_y', 'u<sub>y</sub>').replace('u_z', 'u<sub>z</sub>'), { at: zUp(a.map(x => 0.98 * x)).toArray(), cls: 'tick' });
  }
  return { v, c, inside, outside, sphere, title };
});
linkViews(panels[0].v, panels[1].v);

function drawCloud() {
  const ua = Math.sqrt(2 * EaC * 1000 / M);                  // m/s on the sphere
  const Rv = Math.max(3.4 * Math.sqrt(R * T2 / M), 1.12 * ua); // m/s at the edge of a panel
  const r = ua / Rv;
  panels.forEach((p, k) => {
    const T = k ? T2 : T1, sT = Math.sqrt(R * T / M) / Rv, lim = (ua * ua) / (R * T / M), colour = col(p.c);
    const pos = [];
    let out = 0;
    p.outside.begin();
    for (let i = 0; i < ND; i++) {
      const w = zUp(G[i].map(x => x * sT));
      if (G2[i] >= lim) { out++; p.outside.put(w.x, w.y, w.z, 0.018, colour); } else pos.push(w.x, w.y, w.z);
    }
    p.outside.end();
    p.inside.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    p.inside.material.color.copy(colour);
    // the sphere ½Mu² = Ea, see-through, with its equator and one meridian for depth
    disposeTree(p.sphere); p.sphere.clear();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), mat('--text', 'lambert', { transparent: true, opacity: 0.08, depthWrite: false }));
    p.sphere.add(ball);
    for (const ring of [t => [Math.cos(t), Math.sin(t), 0], t => [Math.cos(t), 0, Math.sin(t)]])
      p.sphere.add(tube(Array.from({ length: 73 }, (_, i) => zUp(ring(i / 72 * 2 * Math.PI).map(x => x * r))), 0.0035, mat('--text', 'basic', { transparent: true, opacity: 0.5 })));
    p.title.innerHTML = `<span style="color:var(${p.c})">■</span> ${T} K: <strong>${out}</strong> of ${ND} outside`;
    p.v.invalidate();
  });
  $('mb-foot').textContent = `Sphere: ½Mu² = Eₐ, so u = ${Math.round(ua)} m/s (N₂). Dots outside the sphere are drawn as balls.`;
}
onTheme(drawCloud);

function renderMB(changed) {
  T1 = +t1In.value; T2 = +t2In.value;
  if (T2 < T1 + 5) { if (changed === 'T1') { T2 = Math.min(1000, T1 + 5); t2In.value = T2; } else { T1 = T2 - 5; t1In.value = T1; } }
  EaC = +mbEa.value;
  const RT1 = R * T1 / 1000, RT2 = R * T2 / 1000;
  $('mb-T1-out').textContent = `${T1} K`;
  $('mb-T2-out').textContent = `${T2} K`;
  $('mb-Ea-out').textContent = `${EaC} kJ/mol`;
  const q1 = tail(EaC / RT1), q2 = tail(EaC / RT2), fr1 = Math.exp(-EaC / RT1), fr2 = Math.exp(-EaC / RT2);
  const pf = x => (x >= 1e-3 ? `${sig(100 * x, 3)} %` : sci(x, 2));
  const rows = [
    [`Outside the sphere at ${T1} K`, pf(q1)],
    [`Outside the sphere at ${T2} K`, pf(q2)],
    ['Ratio (higher T / lower T)', `<strong>${sig(q2 / q1, 3)}</strong>`],
    ['Brown: ratio of f = e<sup>−E<sub>a</sub>/RT</sup>', sig(fr2 / fr1, 3)],
    ['Ratio of mean speeds', sig(Math.sqrt(T2 / T1), 3)],
  ];
  $('mb-readout').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('');
  const brown = EaC >= 95 && EaC <= 105 && T1 === 300 && T2 === 320 ? ' These are Brown\'s numbers (14.5): Eₐ = 100 kJ/mol, 300 K → 320 K.' : '';
  const none = q2 * ND < 0.5 ? ` At this E<sub>a</sub> not one of the ${ND} dots makes it out, even at ${T2} K: in a real gas with 10²³ molecules some still do.` : '';
  $('mb-note').innerHTML = `Heating by ${T2 - T1} K (${sig(100 * (T2 / T1 - 1), 2)} % in kelvin) makes the cloud only ` +
    `${sig(100 * (Math.sqrt(T2 / T1) - 1), 2)} % wider (the mean speed), but multiplies the number of molecules outside the sphere by ${sig(q2 / q1, 3)}. ` +
    `The larger E<sub>a</sub>, the stronger this effect.${none}${brown}`;
  drawCloud();
}
t1In.addEventListener('input', () => renderMB('T1'));
t2In.addEventListener('input', () => renderMB('T2'));
mbEa.addEventListener('input', () => renderMB());
renderMB();
