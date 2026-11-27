// Module 5: activity series (Brown Table 4.5). A metal strip in a solution of metal ions or an acid:
// does it react, and what is the net ionic equation?

import { gcd } from '../assets/formula.js';
import { THREE, View, mat, onTheme, beaker, disposeTree } from '../assets/scene3d.js';

const $ = id => document.getElementById(id);
// [symbol, name, ion charge] from easiest to hardest to oxidize
const SERIES = [
  ['Li', 'lithium', 1], ['K', 'potassium', 1], ['Ba', 'barium', 2], ['Ca', 'calcium', 2], ['Na', 'sodium', 1],
  ['Mg', 'magnesium', 2], ['Al', 'aluminium', 3], ['Mn', 'manganese', 2], ['Zn', 'zinc', 2], ['Cr', 'chromium', 3],
  ['Fe', 'iron', 2], ['Co', 'cobalt', 2], ['Ni', 'nickel', 2], ['Sn', 'tin', 2], ['Pb', 'lead', 2], ['H', 'hydrogen', 1],
  ['Cu', 'copper', 2], ['Ag', 'silver', 1], ['Hg', 'mercury', 2], ['Pt', 'platinum', 2], ['Au', 'gold', 3],
];
const WATER = ['Li', 'K', 'Ba', 'Ca', 'Na'];
const ION_COLOUR = { Cu: '#3d8fd9', Ni: '#4caf50', Co: '#d9739a', Cr: '#5f9e6e', Fe: '#9cc58a', Mn: '#e8b9c6' };
const METAL_COLOUR = { Cu: '#b87333', Ag: '#c9c9c9', Au: '#d4af37', Pt: '#b8b8b0', Hg: '#a9a9b0', Pb: '#7d7f86', Sn: '#a5a5a0', Ni: '#a8a29a', Co: '#8b8f95', Fe: '#6e6e6e', Cr: '#9ba3ab', Zn: '#a7b0b8', Mn: '#999088', Al: '#c4c8cc', Mg: '#b9b9b9' };
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const ionU = (sym, q) => `${sym}${q > 1 ? SUP[q] : ''}⁺`;
const ionH = (sym, q) => `${sym}<sup>${q > 1 ? q : ''}+</sup>`;
const SALT = { Li: 'lithium nitrate', K: 'potassium nitrate', Ba: 'barium nitrate', Ca: 'calcium nitrate', Na: 'sodium nitrate', Mg: 'magnesium nitrate', Al: 'aluminium nitrate', Mn: 'manganese(II) nitrate', Zn: 'zinc nitrate', Cr: 'chromium(III) nitrate', Fe: 'iron(II) sulfate', Co: 'cobalt(II) nitrate', Ni: 'nickel(II) chloride', Sn: 'tin(II) chloride', Pb: 'lead(II) nitrate', H: 'hydrochloric acid', Cu: 'copper(II) nitrate', Ag: 'silver nitrate', Hg: 'mercury(II) nitrate', Pt: 'a platinum(II) salt', Au: 'gold(III) chloride' };

const metals = SERIES.map((s, i) => [s, i]).filter(([s]) => s[0] !== 'H');
$('act-metal').innerHTML = metals.map(([s, i]) => `<option value="${i}">${s[1]}, ${s[0]}</option>`).join('');
$('act-ion').innerHTML = SERIES.map((s, i) => `<option value="${i}">${ionU(s[0], s[2])}  ${SALT[s[0]]}</option>`).join('');
$('act-metal').value = String(SERIES.findIndex(s => s[0] === 'Cu'));
$('act-ion').value = String(SERIES.findIndex(s => s[0] === 'Ag'));

// ---------- the beaker in 3D: a strip of metal M in a solution of N ions ----------
const bView = new View($('act-beaker'), { az: -0.5, el: 0.35, extent: [0.8, 0.85, 0.6], target: [0, 0.75, 0] });
const bScene = new THREE.Group();
bView.scene.add(bScene);
const bLabel = bView.label('', { at: [0, 0, 0.75], cls: 'tick', anchor: 't', dy: 6 });
const stripLabel = bView.label('', { at: [0, 1.55, 0.04], cls: 'title' });
let last = null;
function drawBeaker(M = last?.[0], N = last?.[1], reacts = last?.[2]) {
  last = [M, N, reacts];
  disposeTree(bScene); bScene.clear();
  const liquid = ION_COLOUR[N] || '--c1';
  bScene.add(beaker({ r: 0.7, h: 1.2, level: 0.95, liquid, opacity: ION_COLOUR[N] ? 0.32 : 0.1 }));
  if (reacts && ION_COLOUR[M]) bScene.add(beaker({ r: 0.69, h: 0.01, level: 0.94, liquid: ION_COLOUR[M], opacity: 0.2 }).children[0]);
  const metal = new THREE.MeshStandardMaterial({ color: METAL_COLOUR[M] || '#999999', roughness: 0.35, metalness: 0.8 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.45, 0.05), metal);
  strip.position.y = 0.82;
  bScene.add(strip);
  if (reacts && N !== 'H') {
    // crystals of the deposited metal on both faces of the strip, below the surface
    const dep = new THREE.MeshStandardMaterial({ color: METAL_COLOUR[N] || '#888888', roughness: 0.5, metalness: 0.7 });
    for (let k = 0; k < 40; k++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02 + 0.015 * ((k * 7) % 3), 0), dep);
      c.position.set((((k * 37) % 23) / 23 - 0.5) * 0.26, 0.15 + ((k * 13) % 29) / 29 * 0.75, (k % 2 ? 1 : -1) * 0.035);
      bScene.add(c);
    }
  }
  if (reacts && N === 'H') {
    // bubbles of hydrogen rising from the strip
    const bub = mat('--text', 'basic', { transparent: true, opacity: 0.35, depthWrite: false });
    for (let k = 0; k < 18; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.02 + 0.012 * (k % 3), 12, 8), bub);
      b.position.set(((k * 37) % 44) / 44 * 0.34 - 0.17, 0.12 + k * 0.045, (k % 2 ? 1 : -1) * (0.05 + (k % 5) * 0.015));
      bScene.add(b);
    }
  }
  stripLabel.set(M);
  bLabel.set(SALT[N]);
  bView.invalidate();
}
onTheme(() => drawBeaker());

function render() {
  const im = +$('act-metal').value, ii = +$('act-ion').value;
  const [M, mName, m] = SERIES[im], [N, nName, n] = SERIES[ii];
  const same = im === ii, reacts = im < ii;

  // ladder
  const rowH = 17, W = 300, H = SERIES.length * rowH + 30;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  s += `<text x="0" y="12" font-size="11" fill="var(--text-muted)">easiest to oxidize</text><text x="0" y="${H - 4}" font-size="11" fill="var(--text-muted)">hardest to oxidize</text>`;
  SERIES.forEach(([sym, , q], i) => {
    const y = 18 + i * rowH;
    const isM = i === im, isN = i === ii;
    if (isM || isN) s += `<rect x="70" y="${y}" width="200" height="${rowH - 2}" rx="4" fill="color-mix(in srgb, var(${isM ? '--c0' : '--c1'}) 25%, var(--surface))"/>`;
    s += `<text x="80" y="${y + 12}" font-size="12" fill="var(--text)" font-weight="${isM || isN ? 700 : 400}">${sym === 'H' ? 'H₂' : sym}(${sym === 'H' ? 'g' : sym === 'Hg' ? 'l' : 's'}) → ${sym === 'H' ? '2 ' : ''}${ionU(sym, q)}(aq) + ${sym === 'H' ? 2 : q > 1 ? q : ''}e⁻</text>`;
    if (sym === 'H') s += `<line x1="70" y1="${y - 1}" x2="270" y2="${y - 1}" stroke="var(--plot-axis)" stroke-dasharray="3 3"/><line x1="70" y1="${y + rowH - 1}" x2="270" y2="${y + rowH - 1}" stroke="var(--plot-axis)" stroke-dasharray="3 3"/>`;
  });
  if (!same) {
    const y1 = 18 + im * rowH + 8, y2 = 18 + ii * rowH + 8;
    s += `<path d="M 62 ${y2} C 30 ${y2}, 30 ${y1}, 62 ${y1}" fill="none" stroke="var(${reacts ? '--good' : '--bad'})" stroke-width="2" marker-end="url(#act-ah)"/>`;
    s += `<defs><marker id="act-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(${reacts ? '--good' : '--bad'})"/></marker></defs>`;
    s += `<text x="26" y="${(y1 + y2) / 2 + 4}" text-anchor="middle" font-size="18" font-weight="700" fill="var(${reacts ? '--good' : '--bad'})">${reacts ? '✓' : '✗'}</text>`;
  }
  $('act-ladder').innerHTML = s + '</svg>';

  drawBeaker(M, N, reacts);

  // equation and note
  let note;
  if (same) note = `The ${mName} strip is in a solution of its own ions: nothing changes.`;
  else if (!reacts) note = `<strong>No reaction (NR).</strong> ${mName[0].toUpperCase() + mName.slice(1)} is <em>below</em> ${N === 'H' ? 'hydrogen' : nName} in the series, so ${ionH(N, n)} cannot take electrons from it.${N === 'H' ? ` ${mName[0].toUpperCase() + mName.slice(1)} does not dissolve in this acid.` : ''}`;
  else {
    let eq;
    if (N === 'H') {
      const k = m % 2 ? 2 : 1, a = k, bb = m * k;
      eq = `${a > 1 ? a + ' ' : ''}${M}(s) + ${bb} H<sup>+</sup>(aq) ⟶ ${a > 1 ? a + ' ' : ''}${ionH(M, m)}(aq) + ${bb / 2 > 1 ? bb / 2 + ' ' : ''}H<sub>2</sub>(g)`;
    } else {
      const g = gcd(m, n), a = n / g, bb = m / g;
      eq = `${a > 1 ? a + ' ' : ''}${M}(s) + ${bb > 1 ? bb + ' ' : ''}${ionH(N, n)}(aq) ⟶ ${a > 1 ? a + ' ' : ''}${ionH(M, m)}(aq) + ${bb > 1 ? bb + ' ' : ''}${N}(${N === 'Hg' ? 'l' : 's'})`;
    }
    note = `<strong>Reaction.</strong> ${mName[0].toUpperCase() + mName.slice(1)} is above ${N === 'H' ? 'hydrogen' : nName}, so it is oxidized and ${ionH(N, n)} is reduced.<br><span class="eq-line" style="display:inline-block;margin:6px 0">${eq}</span><br>` +
      `${M} goes from 0 to +${m} (loses ${m} e⁻ each); ${N} goes from +${n} to 0. The electrons lost and gained balance.` +
      (N === 'H' ? ' The bubbles are hydrogen gas.' : ` ${nName[0].toUpperCase() + nName.slice(1)} metal is deposited on the strip.`) +
      (ION_COLOUR[M] ? ` The solution takes on the colour of ${ionH(M, m)}.` : '');
  }
  if (WATER.includes(M)) note += ` <span class="small muted">In reality ${mName} is so active that it reacts with the water itself (giving H₂ and ${m > 1 ? M + '(OH)₂' : M + 'OH'}), whatever is dissolved in it.</span>`;
  $('act-note').innerHTML = note;
}
$('act-metal').addEventListener('change', render);
$('act-ion').addEventListener('change', render);
render();
