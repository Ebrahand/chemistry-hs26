// Module 5: VSEPR geometries as a 3D model (turn and zoom; assets/scene3d.js), and a "predict the shape" exercise.

import { THREE, View, geo, mat, zUp, tube, disposeTree } from '../assets/scene3d.js';
import { MOLECULES, EDGEOM, molGeom, vsepr, formulaHTML } from './molecules.js';
import { lewisSVG, chargeLabels } from './lewis.js';

const $ = id => document.getElementById(id);
const norm = v => { const L = Math.hypot(...v); return v.map(x => x / L); };

// Domain positions for each electron-domain geometry. Order matters: lone pairs take the first positions listed
// in LP_ORDER (equatorial first for 5 domains, trans pair for 6).
const POS = {
  2: [[0, 0, 1], [0, 0, -1]],
  3: [[1, 0, 0], [-0.5, Math.sqrt(3) / 2, 0], [-0.5, -Math.sqrt(3) / 2, 0]],
  4: [[0, 0, 1], [0.943, 0, -0.333], [-0.471, 0.816, -0.333], [-0.471, -0.816, -0.333]],
  5: [[1, 0, 0], [-0.5, Math.sqrt(3) / 2, 0], [-0.5, -Math.sqrt(3) / 2, 0], [0, 0, 1], [0, 0, -1]],
  6: [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]],
};
const LP_ORDER = { 2: [0, 1], 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
const ANGLES = { 2: '180°', 3: '120°', 4: '109.5°', 5: '90° and 120°', 6: '90°' };
const EXAMPLE = {
  '2/0': 'CO₂', '3/0': 'BF₃', '2/1': 'NO₂⁻, O₃', '4/0': 'CH₄', '3/1': 'NH₃', '2/2': 'H₂O',
  '5/0': 'PCl₅', '4/1': 'SF₄', '3/2': 'ClF₃', '2/3': 'XeF₂', '6/0': 'SF₆', '5/1': 'BrF₅', '4/2': 'XeF₄',
};

{
  let nb = 4, nl = 0;
  const view = new View($('vs-canvas'), { az: 0.6 + Math.PI / 2, el: 0.35, radius: 1.45 });
  const model = new THREE.Group();
  view.scene.add(model);
  view.label('A', { at: [0, 0, 0], cls: 'title' });

  function seg(root, values, get, set) {
    root.innerHTML = '';
    for (const v of values) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = v; b.dataset.v = v;
      b.addEventListener('click', () => { set(v); update(); });
      root.appendChild(b);
    }
  }
  seg($('vs-b'), [2, 3, 4, 5, 6], () => nb, v => { nb = v; if (nb + nl > 6) nl = 6 - nb; });
  seg($('vs-l'), [0, 1, 2, 3], () => nl, v => { nl = Math.min(v, 6 - nb); });

  function domains() {
    const dom = nb + nl;
    const pos = POS[dom];
    const lpIdx = new Set(LP_ORDER[dom].slice(0, nl));
    // 6 domains, 2 lone pairs: opposite each other (indices 0 and 1 are trans)
    return pos.map((p, i) => ({ p: norm(p), lp: lpIdx.has(i) }));
  }

  // central atom A, bonded atoms with sticks, lone pairs as see-through lobes with their two electrons
  function draw() {
    disposeTree(model); model.clear();
    const centre = new THREE.Mesh(geo.sphere, mat('--c2', 'standard', { roughness: 0.4 }));
    centre.scale.setScalar(0.24);
    model.add(centre);
    for (const d of domains()) {
      const v = zUp(d.p);
      if (d.lp) {
        const lobe = new THREE.Mesh(geo.sphere, mat('--c3', 'lambert', { transparent: true, opacity: 0.6, depthWrite: false }));
        lobe.scale.set(0.2, 0.36, 0.2);
        lobe.position.copy(v).multiplyScalar(0.5);
        lobe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        model.add(lobe);
        const side = new THREE.Vector3().crossVectors(v, Math.abs(v.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize().multiplyScalar(0.06);
        for (const sg of [-1, 1]) {
          const e = new THREE.Mesh(geo.sphere, mat('--text', 'basic'));
          e.scale.setScalar(0.035);
          e.position.copy(v).multiplyScalar(0.62).addScaledVector(side, sg);
          model.add(e);
        }
      } else {
        model.add(tube([new THREE.Vector3(), v], 0.045, mat('--text-muted', 'standard', { roughness: 0.5 })));
        const atom = new THREE.Mesh(geo.sphere, mat('--c1', 'standard', { roughness: 0.4 }));
        atom.scale.setScalar(0.17);
        atom.position.copy(v);
        model.add(atom);
      }
    }
    view.invalidate();
  }

  function update() {
    $('vs-b').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === nb));
    $('vs-l').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === nl); b.disabled = nb + +b.dataset.v > 6; });
    const dom = nb + nl;
    const mg = molGeom(dom, nl);
    $('vs-table').innerHTML = `
      <tr><td>electron domains</td><td class="num">${nb} + ${nl} = ${dom}</td></tr>
      <tr><td>electron-domain geometry</td><td><strong>${EDGEOM[dom]}</strong></td></tr>
      <tr><td>molecular geometry</td><td><strong>${mg}</strong></td></tr>
      <tr><td>angles between domains</td><td class="num">${ANGLES[dom]}${nl && dom > 2 && !(dom === 5 && nl === 3) && !(dom === 6 && nl === 2) ? ', squeezed a bit' : ''}</td></tr>
      <tr><td>example</td><td>${EXAMPLE[`${nb}/${nl}`] || '—'}</td></tr>`;
    let note = `${dom} domains arrange themselves ${EDGEOM[dom] === 'linear' ? 'in a line' : 'as a ' + EDGEOM[dom].replace('trigonal bipyramidal', 'trigonal bipyramid').replace('octahedral', 'octahedron').replace('tetrahedral', 'tetrahedron').replace('trigonal planar', 'flat triangle')}. `;
    if (!nl) note += 'No lone pairs, so the molecular geometry is the same as the electron-domain geometry.';
    else note += `${nl} of them ${nl === 1 ? 'is a lone pair' : 'are lone pairs'} (pink). Looking only at the atoms, the molecule is <strong>${mg}</strong>.`;
    if (dom === 5 && nl) note += ' The lone pairs sit in the equatorial plane: there they have only two neighbours at 90°, instead of three.';
    if (dom === 6 && nl === 2) note += ' The two lone pairs sit opposite each other, as far apart as possible.';
    if (dom === 3 && nl === 1 || dom === 4 && nl >= 1) note += ' The lone pairs push the bonds together: angles below the ideal value.';
    $('vs-note').innerHTML = note;
    draw();
  }
  update();
}

/* ------------------------------------------------------------------ */
/* Predict the shape                                                   */
/* ------------------------------------------------------------------ */
{
  // Problem set 7 first (questions 5, 6 and 11), then the rest in random order
  const FIRST = ['asf3', 'ch3', 'brf3', 'clo3', 'xef2', 'bro2', 'brf4', 'bf4', 'n3'];
  const pool = MOLECULES.filter(m => vsepr(m));
  const rest = pool.filter(m => !FIRST.includes(m.id)).sort(() => Math.random() - 0.5);
  const queue = [...FIRST.map(id => pool.find(m => m.id === id)), ...rest];
  let q = 0, score = 0, tried = 0, answered = false;
  const ED = ['linear', 'trigonal planar', 'tetrahedral', 'trigonal bipyramidal', 'octahedral'];
  const MG = ['linear', 'bent', 'trigonal planar', 'trigonal pyramidal', 'T-shaped', 'tetrahedral', 'square planar', 'seesaw', 'trigonal bipyramidal', 'square pyramidal', 'octahedral'];
  $('pr-ed').innerHTML += ED.map(x => `<option>${x}</option>`).join('');
  $('pr-mg').innerHTML += MG.map(x => `<option>${x}</option>`).join('');

  function show() {
    const m = queue[q % queue.length];
    $('pr-mol').innerHTML = `${formulaHTML(m)} <span class="small muted" style="font-weight:400">${m.name}</span>`;
    for (const id of ['pr-dom', 'pr-ed', 'pr-mg']) $(id).value = '';
    $('pr-fb').textContent = ''; $('pr-fb').className = 'feedback';
    $('pr-svg').innerHTML = '';
    answered = false;
  }
  function check() {
    const m = queue[q % queue.length], v = vsepr(m);
    const dom = +$('pr-dom').value, ed = $('pr-ed').value, mg = $('pr-mg').value;
    if (!dom || !ed || !mg) { $('pr-fb').className = 'feedback'; $('pr-fb').textContent = 'Choose all three first.'; return; }
    const ok = [dom === v.dom, ed === v.edGeom, mg === v.molGeom];
    const all = ok.every(Boolean);
    if (!answered) { tried++; if (all) score++; answered = true; }
    const fb = $('pr-fb');
    fb.className = 'feedback ' + (all ? 'right' : 'wrong');
    const why = `${v.center} has ${v.bonding} bonding domain${v.bonding > 1 ? 's' : ''} and ${v.lone} lone pair${v.lone === 1 ? '' : 's'}: ` +
      `${v.dom} domains, ${v.edGeom}, so the molecule is ${v.molGeom}.`;
    fb.innerHTML = (all ? 'Correct. ' : `Not quite (${['domains', 'electron-domain geometry', 'molecular geometry'].filter((_, i) => !ok[i]).join(', ')}). `) + why +
      (m.structures[0].bonds.some(b => b[2] > 1) ? ' A double or triple bond counts as one domain.' : '');
    $('pr-svg').innerHTML = lewisSVG(m.structures[0], { charge: m.charge, labels: chargeLabels(m.structures[0], 'fc'), labelKind: 'fc', maxWidth: 280 });
    $('pr-score').textContent = `${score} / ${tried} right`;
  }
  $('pr-check').addEventListener('click', check);
  $('pr-next').addEventListener('click', () => { q++; show(); });
  show();
}
