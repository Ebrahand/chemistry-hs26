// Module 2: electronegativity difference, bond polarity (3D electron cloud), and partial charges of the hydrogen halides.

import { THREE, View, geo, mat, arrow, disposeTree } from '../assets/scene3d.js';
import { BY_SYM } from '../assets/elements.js';

const $ = id => document.getElementById(id);
const PICK = ['H', 'Li', 'Na', 'K', 'Cs', 'Mg', 'Ca', 'B', 'Al', 'C', 'Si', 'N', 'P', 'O', 'S', 'F', 'Cl', 'Br', 'I'];
const METALS = new Set(['Li', 'Na', 'K', 'Cs', 'Mg', 'Ca', 'Al']);

{
  let A = 'H', B = 'F';
  function chips(root, get, set) {
    for (const s of PICK) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.v = s;
      b.innerHTML = `${s} <span class="muted small">${BY_SYM[s].en.toFixed(1)}</span>`;
      b.addEventListener('click', () => { set(s); update(); });
      root.appendChild(b);
    }
    return () => root.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === get()));
  }
  const syncA = chips($('en-a'), () => A, v => { A = v; });
  const syncB = chips($('en-b'), () => B, v => { B = v; });
  // the two atoms and the bonding electron cloud in 3D: the cloud bulges towards the more electronegative atom
  const view = new View($('en-canvas'), { az: 0.25, el: 0.25, extent: [1.4, 0.75, 0.6] });
  const scene = new THREE.Group();
  view.scene.add(scene);
  const L = { a: view.label('', { cls: 'title' }), b: view.label('', { cls: 'title' }), da: view.label('', { cls: 'title' }), db: view.label('', { cls: 'title' }), mu: view.label('', { cls: 'tick' }) };
  const cap = document.createElement('div');
  cap.className = 'v3d-caption';
  view.wrap.append(cap);

  function draw() {
    disposeTree(scene); scene.clear();
    const ea = BY_SYM[A].en, eb = BY_SYM[B].en, d = eb - ea;
    const shift = Math.max(-1, Math.min(1, d / 3));          // + towards B
    const xa = -0.6, xb = 0.6;
    const wa = 0.5 - 0.45 * shift, wb = 0.5 + 0.45 * shift;   // share of the bonding pair near each atom
    // the cloud: nested see-through shells around each atom, bigger and denser where the pair spends more time
    for (const [x, wgt] of [[xa, wa], [xb, wb]]) {
      const R = 0.5 * (0.75 + 0.6 * wgt);
      for (const f of [1, 0.75, 0.5]) {
        const m = new THREE.Mesh(geo.sphere, mat('--c1', 'basic', { transparent: true, opacity: 0.07 + 0.24 * wgt, depthWrite: false }));
        m.scale.setScalar(R * f); m.position.x = x;
        scene.add(m);
      }
      const nuc = new THREE.Mesh(geo.sphere, mat('--text-muted', 'standard', { roughness: 0.4 }));
      nuc.scale.setScalar(0.05); nuc.position.x = x;
      scene.add(nuc);
    }
    L.a.set(A).at(xa, 0.12, 0); L.b.set(B).at(xb, 0.12, 0); L.a.dy = L.b.dy = -14;
    const polar = !(A === B || Math.abs(d) < 0.05);
    L.da.show = L.db.show = L.mu.show = polar;
    cap.textContent = polar ? '' : 'shared equally: no dipole';
    if (polar) {
      const neg = d > 0 ? xb : xa, pos = d > 0 ? xa : xb;
      L.da.set('δ−').at(neg, 0.62, 0); L.da.el.style.color = 'var(--c1)';
      L.db.set('δ+').at(pos, 0.62, 0); L.db.el.style.color = 'var(--c0)';
      // dipole vector, lecture convention: from − to +
      scene.add(arrow([neg, -0.72, 0], [pos, -0.72, 0], 0.015, mat('--text', 'lambert')));
      L.mu.set('μ (from − to +, as in the lecture)').at(0, -0.72, 0); L.mu.dy = -14;
    }
    view.invalidate();
  }

  function update() {
    syncA(); syncB();
    const ea = BY_SYM[A].en, eb = BY_SYM[B].en, d = Math.abs(eb - ea);
    const dStr = d.toFixed(1);
    $('en-table').innerHTML = `
      <tr><td>${BY_SYM[A].name}</td><td class="num">${ea.toFixed(1)}</td></tr>
      <tr><td>${BY_SYM[B].name}</td><td class="num">${eb.toFixed(1)}</td></tr>
      <tr><td>difference</td><td class="num"><strong>${dStr}</strong></td></tr>`;
    $('en-mark').style.left = `${Math.min(100, d / 3.3 * 100)}%`;
    const more = eb > ea ? B : A;
    let note;
    if (A === B) note = `${A}–${A}: two identical atoms share the pair exactly equally. A <strong>nonpolar covalent</strong> bond, as in H₂, Cl₂ or N₂.`;
    else if (d < 0.05) note = `${A} and ${B} have the same electronegativity in the lecture's table: the bond is essentially <strong>nonpolar</strong>.`;
    else if (d < 0.5) note = `Difference ${dStr}: a <strong>polar covalent</strong> bond, but only slightly polar. ${more} pulls the shared pair a little closer. C–H bonds (0.4) are the classic example and are usually treated as nonpolar.`;
    else if (d < 2) note = `Difference ${dStr}: a <strong>polar covalent</strong> bond. ${more} pulls the shared pair towards itself and gets a partial negative charge δ−.`;
    else note = `Difference ${dStr} ≥ 2: by the rule of thumb an <strong>ionic</strong> bond. The electron is essentially transferred to ${more}, giving ${more === A ? B : A} a positive and ${more} a negative ion.`;
    if (METALS.has(A) && METALS.has(B)) note += ' (Two metals do not form a molecule like this: together they form a metallic solid.)';
    $('en-note').innerHTML = note;
    draw();
  }
  update();
}

/* ------------------------------------------------------------------ */
/* Hydrogen halides                                                    */
/* ------------------------------------------------------------------ */
{
  // Brown Table 8.3: bond length (pm), Δ electronegativity, dipole moment (D)
  const HX = [['HF', 92, 1.9, 1.82], ['HCl', 127, 0.9, 1.08], ['HBr', 141, 0.7, 0.82], ['HI', 161, 0.4, 0.44]];
  const D = 3.336e-30, e = 1.602e-19;
  $('hx-table').innerHTML = HX.map(([m, r, den, mu]) => {
    const delta = mu * D / (e * r * 1e-12);
    return `<tr><td>${m}</td><td class="num">${r}</td><td class="num">${den.toFixed(1)}</td><td class="num">${mu.toFixed(2)}</td>` +
      `<td class="num">${delta.toFixed(2)} <span class="hbar" style="display:inline-block;width:80px;vertical-align:middle;margin-left:6px"><i style="width:${delta * 200}%"></i></span></td></tr>`;
  }).join('');
}
