// Module 6: limiting reactant, first with countable molecules, then with grams; theoretical and percent yield.

import { molarMass, formulaHTML } from '../assets/formula.js';
import { sig } from '../assets/format.js';
import { THREE, View, tube, mat, disposeTree } from '../assets/scene3d.js';
import { molecule } from '../assets/mol3d.js';

const $ = id => document.getElementById(id);

/* ---------- molecule pictures: real 3D molecules, before and after ---------- */
const lrView = new View($('lr-diagram'), { az: 0, el: 0.25, extent: [3.05, 1, 0.3] });
const lrScene = new THREE.Group();
lrView.scene.add(lrScene);
let lrLabels = [];
const R = 0.1, CELL = 0.5, PER_ROW = 5;

const PIC = [
  { re: [['H2', 2], ['O2', 1]], pr: [['H2O', 2]] },
  { re: [['N2', 1], ['H2', 3]], pr: [['NH3', 2]] },
  { re: [['CH4', 1], ['O2', 2]], pr: [['CO2', 1], ['H2O', 2]] },
];
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const uni = f => f.replace(/\d/g, d => SUB[d]);
const eqText = r => r.re.map(([f, n]) => `${n > 1 ? n + ' ' : ''}${uni(f)}`).join(' + ') + ' → ' + r.pr.map(([f, n]) => `${n > 1 ? n + ' ' : ''}${uni(f)}`).join(' + ');
$('lr-rxn').innerHTML = PIC.map((r, i) => `<option value="${i}">${eqText(r)}</option>`).join('');

function renderPic() {
  const r = PIC[+$('lr-rxn').value];
  const [[fa, va], [fb, vb]] = r.re;
  const a = +$('lr-a').value, b = +$('lr-b').value;
  $('lr-a-label').innerHTML = `${formulaHTML(fa)} molecules`; $('lr-b-label').innerHTML = `${formulaHTML(fb)} molecules`;
  $('lr-a-out').textContent = a; $('lr-b-out').textContent = b;
  const x = Math.min(Math.floor(a / va), Math.floor(b / vb));   // how many times the reaction runs
  const before = [[fa, a], [fb, b]];
  const after = [[fa, a - va * x], [fb, b - vb * x], ...r.pr.map(([f, v]) => [f, v * x])];
  // each substance gets its own rows of molecules, one panel for before and one for after
  disposeTree(lrScene); lrScene.clear();
  for (const L of lrLabels) lrView.removeLabel(L);
  lrLabels = [];
  const rowsOf = list => list.reduce((t, [, n]) => t + Math.max(1, Math.ceil(n / PER_ROW)), 0) + list.length * 0.45;
  const H = Math.max(rowsOf(before), rowsOf(after)) * CELL;
  const panel = (x0, title, list) => {
    lrLabels.push(lrView.label(title, { at: [x0 + 1.15, H / 2 + 0.25, 0], cls: 'title', anchor: 'b' }));
    let y = H / 2;
    for (const [f, n] of list) {
      lrLabels.push(lrView.label(`${n} ${uni(f)}`, { at: [x0, y, 0], cls: 'tick', anchor: 'l' }));
      y -= 0.45 * CELL + CELL / 2;
      for (let i = 0; i < n; i++) {
        const g = molecule(f, R);
        g.position.set(x0 + 0.15 + (i % PER_ROW) * CELL, y - Math.floor(i / PER_ROW) * CELL, 0);
        g.rotation.set(0.3 * Math.sin(i * 2.1), 0.5 * Math.cos(i * 1.3), 0.25 * Math.sin(i));
        lrScene.add(g);
      }
      y -= (Math.max(1, Math.ceil(n / PER_ROW)) - 0.5) * CELL;
    }
  };
  panel(-2.95, 'Before', before);
  lrScene.add(tube([new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(0.15, 0, 0)], 0.015, mat('--text-muted', 'basic')));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 16), mat('--text-muted', 'basic'));
  head.rotation.z = -Math.PI / 2; head.position.set(0.2, 0, 0); lrScene.add(head);
  panel(0.55, 'After', after.filter(([, n]) => n > 0).length ? after : [[fa, 0]]);
  lrView.opts.extent = [3.05, H / 2 + 0.35, 0.3];
  lrView._needFit = true;
  lrView.invalidate();

  let note = `The reaction needs ${va} ${fa} for every ${vb} ${fb}. It can run ${x} time${x === 1 ? '' : 's'}. `;
  const leftA = a - va * x, leftB = b - vb * x;
  if (!a || !b) note = 'With one reactant missing, nothing happens.';
  else if (!leftA && !leftB) note += 'Both reactants are used up exactly: you mixed them in the ratio of the equation (a <em>stoichiometric</em> mixture).';
  else {
    const lim = Math.floor(a / va) <= Math.floor(b / vb) ? fa : fb;
    note += `<strong>${formulaHTML(lim)} is the limiting reactant</strong>; ${leftA ? `${leftA} ${formulaHTML(fa)}` : `${leftB} ${formulaHTML(fb)}`} ${leftA + leftB === 1 ? 'is' : 'are'} left over, unused.`;
    if ((lim === fa && a > b) || (lim === fb && b > a)) note += ' Notice: the limiting reactant is the one you have <em>more</em> of here. What counts is the amount per reaction.';
  }
  $('lr-note').innerHTML = note;
}
['lr-rxn', 'lr-a', 'lr-b'].forEach(id => $(id).addEventListener('input', renderPic));
renderPic();

/* ---------- grams ---------- */
const RX = [
  { re: [['H2', 2], ['O2', 1]], pr: [['H2O', 2]], main: 0, a: 10, b: 40 },
  { re: [['N2', 1], ['H2', 3]], pr: [['NH3', 2]], main: 0, a: 50, b: 8 },
  { re: [['CH4', 1], ['O2', 2]], pr: [['CO2', 1], ['H2O', 2]], main: 0, a: 16, b: 50 },
  { re: [['Al', 2], ['Cl2', 3]], pr: [['AlCl3', 2]], main: 0, a: 10, b: 30 },
  { re: [['Fe2O3', 1], ['CO', 3]], pr: [['Fe', 2], ['CO2', 3]], main: 0, a: 80, b: 40 },
];
$('lg-rxn').innerHTML = RX.map((r, i) => `<option value="${i}">${eqText(r)}</option>`).join('');

function renderG() {
  const r = RX[+$('lg-rxn').value];
  const [[fa, va], [fb, vb]] = r.re, [fp, vp] = r.pr[r.main];
  const ma = +$('lg-a').value, mb = +$('lg-b').value;
  const Ma = molarMass(fa), Mb = molarMass(fb), Mp = molarMass(fp);
  const na = ma / Ma, nb = mb / Mb;
  const xa = na / va, xb = nb / vb, x = Math.min(xa, xb);
  const limA = xa <= xb;
  const theo = x * vp * Mp;
  const excessLeft = limA ? (nb - x * vb) * Mb : (na - x * va) * Ma;
  const yPct = +$('lg-y').value, actual = theo * yPct / 100;
  $('lg-a-label').innerHTML = `Mass of ${formulaHTML(fa)}`; $('lg-b-label').innerHTML = `Mass of ${formulaHTML(fb)}`;
  $('lg-a-out').textContent = `${ma} g`; $('lg-b-out').textContent = `${mb} g`;
  $('lg-y-out').textContent = `${sig(actual, 3)} g`;

  // bars: how many "moles of reaction" each reactant could support
  const W = 520, H = 120, x0 = 120, bw = W - x0 - 70;
  const mx = Math.max(xa, xb) * 1.05;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  s += `<text x="0" y="14" font-size="12" fill="var(--text-muted)">mol of reaction each reactant could run (n ÷ coefficient)</text>`;
  [[fa, xa, '--c0', 40], [fb, xb, '--c1', 76]].forEach(([f, v, c, y]) => {
    s += `<text x="${x0 - 8}" y="${y + 15}" text-anchor="end" font-size="14" fill="var(--text)">${formulaHTML(f).replace(/<sub>(\d+)<\/sub>/g, '<tspan baseline-shift="sub" font-size="10">$1</tspan>')}</text>`;
    s += `<rect x="${x0}" y="${y}" width="${(v / mx) * bw}" height="22" rx="4" fill="var(${c})" opacity="${v === x ? 1 : 0.55}"/>`;
    s += `<text x="${x0 + (v / mx) * bw + 6}" y="${y + 16}" font-size="12" fill="var(--text)">${sig(v, 3)} mol</text>`;
  });
  s += `<line x1="${x0 + (x / mx) * bw}" y1="32" x2="${x0 + (x / mx) * bw}" y2="104" stroke="var(--text)" stroke-dasharray="4 3"/>`;
  $('lg-diagram').innerHTML = s + '</svg>';

  const rows = [
    [`n(${formulaHTML(fa)}) = m / M`, `${ma} g ÷ ${Ma.toFixed(2)} g/mol = ${sig(na, 3)} mol`],
    [`n(${formulaHTML(fb)}) = m / M`, `${mb} g ÷ ${Mb.toFixed(2)} g/mol = ${sig(nb, 3)} mol`],
    ['Limiting reactant', `<strong>${formulaHTML(limA ? fa : fb)}</strong>`],
    [`Theoretical yield of ${formulaHTML(fp)}`, `${sig(limA ? na : nb, 3)} mol × ${vp}/${limA ? va : vb} × ${Mp.toFixed(2)} g/mol = <strong>${sig(theo, 3)} g</strong>`],
    [`${formulaHTML(limA ? fb : fa)} left over`, `${sig(Math.max(0, excessLeft), 3)} g`],
    ['Percent yield', `${sig(actual, 3)} g ÷ ${sig(theo, 3)} g × 100 % = ${yPct} %`],
  ];
  $('lg-readout').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num" style="white-space:normal">${b}</td></tr>`).join('');
  const lighter = ma < mb ? fa : fb;
  let note = `Compare moles divided by coefficients, never grams. `;
  if ((limA ? fa : fb) !== lighter && Math.abs(ma - mb) > 0.5) note += `Here ${formulaHTML(limA ? fa : fb)} is limiting even though you put in more grams of it: its molar mass is larger${(limA ? va : vb) > 1 ? ' and each reaction needs ' + (limA ? va : vb) : ''}. `;
  note += `Mass is conserved: the ${sig((limA ? ma : mb) + (limA ? mb - excessLeft : ma - excessLeft), 3)} g that react give ${sig((limA ? ma : mb) + (limA ? mb - excessLeft : ma - excessLeft), 3)} g of products.`;
  $('lg-note').innerHTML = note;
}
function loadG() { const r = RX[+$('lg-rxn').value]; $('lg-a').value = r.a; $('lg-b').value = r.b; renderG(); }
$('lg-rxn').addEventListener('change', loadG);
['lg-a', 'lg-b', 'lg-y'].forEach(id => $(id).addEventListener('input', renderG));
loadG();
