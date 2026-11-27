// Module 5: an energy landscape in 3D with two routes from the reactant basin to the product basin: the uncatalysed
// route over a high pass, and the catalysed route over two lower passes with an intermediate between them.
// Speed-up factor e^(ΔEa/RT) and the equivalent temperature.

import { sig, sci } from '../assets/format.js';
import { THREE, View, mat, onTheme, zUp, rampColor, gridSurface, tube, dimArrow, dashes, onTop, disposeTree } from '../assets/scene3d.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// smooth step with zero slope at both ends
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// energy along a path through [[x, E], ...] with a horizontal tangent at every point (plateaus, peaks, dips)
function pathEnergy(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x0, e0] = pts[i - 1], [x1, e1] = pts[i];
    if (x <= x1) return e0 + (e1 - e0) * ease((x - x0) / (x1 - x0));
  }
  return pts[pts.length - 1][1];
}

const $ = id => document.getElementById(id);
const R = 8.314, DE = -40;   // kJ/mol, ΔE of the reaction (the same on both routes)
const eIn = $('cat-Ea'), lIn = $('cat-low');
let T = 298.15;

// x = reaction progress (0 … 1), y = which route (0 … 1). Catalysed route in front (y = YC), uncatalysed behind (y = YU).
const YC = 0.27, YU = 0.73, NX = 66, NY = 46;
const XS = Array.from({ length: NX }, (_, i) => i / (NX - 1)), YS = Array.from({ length: NY }, (_, j) => j / (NY - 1));
const ZS = 1.3 / 300, Z = E => E * ZS - 0.3;
const WX = x => (x - 0.5) * 2.5, WY = y => (y - 0.5) * 1.7;
let Ea = 120, Ec = 100, EI = 35, E2 = 75;

const routeU = () => [[0.16, 0], [0.5, Ea], [0.84, DE]];
const routeC = () => [[0.16, 0], [0.36, Ec], [0.52, EI], [0.66, E2], [0.84, DE]];
const base = x => pathEnergy([[0.16, 0], [0.84, DE]], x);
// the range between the basins: rises over x = 0.15 … 0.3, falls over 0.7 … 0.85
const ridge = x => ease((x - 0.15) / 0.15) * (1 - ease((x - 0.7) / 0.15));

// Between the two routes a range of hills (higher than either pass); outside them a low bank.
function energy(x, y, cat) {
  const r = ridge(x), Vu = pathEnergy(routeU(), x);
  // without a catalyst the front route is closed: a range of hills instead of a pass
  const Vc = cat ? pathEnergy(routeC(), x) : base(x) + r * (Ea + 15 - base(x));
  const bank = (V, dy) => V + 18 * r * (1 - Math.exp(-((dy / 0.12) ** 2)));
  if (y <= YC) return bank(Vc, y - YC);
  if (y >= YU) return bank(Vu, y - YU);
  const t = (y - YC) / (YU - YC), L = Vc + (Vu - Vc) * ease(t);
  return L + r * Math.max(0, Ea + 25 - L) * Math.sin(Math.PI * t) ** 2;
}

// ---------- 3D scene (built with z up, turned into three.js coordinates by zUp) ----------
const view = new View($('cat-diagram'), { az: -1.95 + Math.PI / 2, el: 0.72, extent: [1.35, 0.7, 0.9] });
const land = new THREE.Group();
view.scene.add(land);
const L = {};
for (const [k, t, c] of [['ea', 'Eₐ', 'title'], ['ec', 'Eₐ,cat', 'title'], ['int', 'intermediate', 'tick'], ['de', 'ΔE', 'title'],
  ['rea', 'reactants', 'tick'], ['pro', 'products', 'tick'], ['axis', 'reaction progress →', 'tick']]) L[k] = view.label(t, { cls: c });
L.ec.el.style.color = L.int.el.style.color = 'var(--c2)';
const P3 = (x, y, E) => zUp([WX(x), WY(y), Z(E)]);

function draw() {
  disposeTree(land); land.clear();
  const cat = Ec < Ea;
  const Eg = XS.map(x => YS.map(y => energy(x, y, cat)));
  const Elo = DE, Ehi = Ea + 25;
  land.add(gridSurface({ nx: NX, ny: NY, at: (i, j) => P3(XS[i], YS[j], Eg[i][j]), color: (i, j) => rampColor((Eg[i][j] - Elo + 10) / (Ehi - Elo + 10)), every: 5 }));
  // the two routes, just above the surface
  const lift = new THREE.Vector3(0, 0.012, 0);
  const route = (y0, pts) => Array.from({ length: 81 }, (_, k) => { const x = 0.08 + k / 80 * 0.84; return P3(x, y0, pathEnergy(pts, x)).add(lift); });
  land.add(tube(route(YU, routeU()), 0.012, mat('--text-muted', 'lambert')));
  if (cat) land.add(tube(route(YC, routeC()), 0.012, mat('--c2', 'lambert')));
  const dash = (a, b, token) => { for (const d of dashes([a, b], 0.04, 0.03)) land.add(onTop(tube(d, 0.004, mat(token, 'basic')))); };
  const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
  // heights of the passes above the reactant basin, and ΔE
  const U0 = P3(0.5, YU, 0), Ua = P3(0.5, YU, Ea);
  dash(P3(0.16, YU, 0), U0, '--text-muted');
  land.add(onTop(dimArrow(U0, Ua, 0.009, mat('--text-muted', 'lambert'))));
  L.ea.pos.copy(mid(U0, Ua)); L.ea.dx = 16;
  L.ec.show = L.int.show = cat;
  if (cat) {
    const C0 = P3(0.36, YC, 0), Ca = P3(0.36, YC, Ec);
    dash(P3(0.16, YC, 0), C0, '--c2');
    land.add(onTop(dimArrow(C0, Ca, 0.009, mat('--c2', 'lambert'))));
    L.ec.pos.copy(mid(C0, Ca)); L.ec.dx = -26;
    L.int.pos.copy(P3(0.52, YC, EI)); L.int.dy = 18;
  }
  const P0 = P3(0.92, 0.5, 0), Pd = P3(0.92, 0.5, DE);
  dash(P3(0.1, 0.5, 0), P0, '--text-muted');
  land.add(onTop(dimArrow(P0, Pd, 0.009, mat('--text', 'lambert'))));
  L.de.pos.copy(mid(P0, Pd)); L.de.dx = 16;
  L.rea.pos.copy(P3(0.06, 0.5, 0)); L.rea.dy = 18;
  L.pro.pos.copy(P3(0.94, 0.5, DE)); L.pro.dy = 20;
  const a0 = P3(0.05, 0, DE), a1 = P3(0.95, 0, DE);
  land.add(tube([a0, a1], 0.004, mat('--plot-axis', 'basic')));
  L.axis.pos.copy(mid(a0, a1)); L.axis.dy = 16;
  view.invalidate();
}
onTheme(draw);

function render() {
  Ea = +eIn.value;
  if (+lIn.value > Ea - 10) lIn.value = Ea - 10;
  const low = +lIn.value;
  Ec = Ea - low;
  EI = 0.35 * Ec; E2 = 0.75 * Ec;   // intermediate and second (lower) peak of the catalysed route
  $('cat-Ea-out').textContent = `${Ea} kJ/mol`;
  $('cat-low-out').textContent = `${low} kJ/mol`;
  const f = Math.exp(low * 1000 / (R * T));
  const Teq = T * Ea / Ec;
  $('cat-readout').innerHTML = [
    ['E<sub>a</sub> with catalyst', `${Ec} kJ/mol`],
    ['Speed-up k<sub>cat</sub>/k = e<sup>ΔE<sub>a</sub>/RT</sup>', `<strong>${f < 1e4 ? sig(f, 3) : sci(f, 2)}</strong>`],
    ['Same speed-up by heating instead', low ? `to ${Teq.toFixed(0)} K (${(Teq - 273.15).toFixed(0)} °C)` : '—'],
    ['ΔE of the reaction', `−${-DE} kJ/mol on both routes`],
  ].map(([a, b]) => `<tr><td>${a}</td><td class="num" style="white-space:normal">${b}</td></tr>`).join('');
  const tc = (T - 273.15).toFixed(0);
  $('cat-note').innerHTML = low === 0
    ? 'No catalyst: the only way across is over the high pass.'
    : `At ${tc} °C, lowering E<sub>a</sub> by ${low} kJ/mol makes the reaction ${f < 1e4 ? sig(f, 3) : sci(f, 2)} times faster. ` +
      `Without the catalyst you would have to heat it to about ${(Teq - 273.15).toFixed(0)} °C for the same effect. ` +
      (T > 500 ? 'At high temperature the same ΔEₐ helps less, because RT is larger: one reason enzymes, which work at body temperature, are so effective.'
        : 'Enzymes often lower Eₐ even more than this.');
  draw();
}
eIn.addEventListener('input', render);
lIn.addEventListener('input', render);
$('cat-T').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  T = +b.dataset.t;
  for (const x of $('cat-T').querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
  render();
});
render();
