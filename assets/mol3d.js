// Space-filling 3D molecules for particle pictures (topics 1, 3, 8, 9, 12). Atom colours come from the --atom-*
// custom properties (and follow light/dark mode). Geometries are the real shapes: bent H₂O, pyramidal NH₃,
// tetrahedral CH₄, linear CO₂.
//
//   const g = molecule('H2O', 0.1);        a THREE.Group, atom radius scale 0.1 (world units)
//   const g = molecule([['O', 0, 0, 0], ['H', 1.2, 0, 0]], 0.1)   any atoms: [element, x, y, z] in units of the radius

import { THREE, geo, mat } from './scene3d.js';

const T = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(v => v.map(x => x / Math.sqrt(3)));   // tetrahedron
const bent = (d, deg) => { const h = (deg / 2) * Math.PI / 180; return [[-d * Math.sin(h), -d * Math.cos(h), 0], [d * Math.sin(h), -d * Math.cos(h), 0]]; };

// atoms: [element, x, y, z] in units of the atom radius (centre atom at the origin)
export const MOL = {
  H2: [['H', -0.75, 0, 0], ['H', 0.75, 0, 0]],
  O2: [['O', -0.85, 0, 0], ['O', 0.85, 0, 0]],
  N2: [['N', -0.85, 0, 0], ['N', 0.85, 0, 0]],
  Cl2: [['Cl', -0.95, 0, 0], ['Cl', 0.95, 0, 0]],
  H2O: [['O', 0, 0, 0], ...bent(1.2, 104.5).map(p => ['H', ...p])],
  NH3: [['N', 0, 0, 0], ...T.slice(1).map(v => ['H', ...v.map(x => x * 1.25)])],
  CH4: [['C', 0, 0, 0], ...T.map(v => ['H', ...v.map(x => x * 1.25)])],
  CO2: [['O', -1.7, 0, 0], ['C', 0, 0, 0], ['O', 1.7, 0, 0]],
  CO: [['C', -0.85, 0, 0], ['O', 0.85, 0, 0]],
};
export const SIZE = { H: 0.72, C: 1, N: 0.97, O: 0.95, Cl: 1.25, Al: 1.25, Fe: 1.25, Na: 1.3 };

// generic shapes for "classify matter" pictures: element slots 0 and 1
export const SHAPES = {
  A: [[0, 0, 0, 0]],
  A2: [[0, -0.85, 0, 0], [0, 0.85, 0, 0]],
  AB: [[0, -0.85, 0, 0], [1, 0.85, 0, 0]],
  AB2: [[0, 0, 0, 0], ...bent(1.45, 110).map(p => [1, ...p])],
  AB3: [[0, 0, 0, 0], ...T.slice(1).map(v => [1, ...v.map(x => x * 1.5)])],
};

const mats = {};
export function atomMat(el) {
  return mats[el] || (mats[el] = Object.assign(mat(`--atom-${el}`, 'standard', { roughness: 0.45, metalness: 0.02 }), { userData: { token: `--atom-${el}`, keep: true } }));
}
// a material for any CSS colour token, shared
export function tokenMat(token) {
  const k = 'tok' + token;
  return mats[k] || (mats[k] = Object.assign(mat(token, 'standard', { roughness: 0.45, metalness: 0.02 }), { userData: { token, keep: true } }));
}

export function molecule(spec, r = 0.1) {
  const atoms = typeof spec === 'string' ? MOL[spec] : spec;
  const g = new THREE.Group();
  for (const [el, x, y, z] of atoms) {
    const m = new THREE.Mesh(geo.sphere, atomMat(el));
    m.scale.setScalar(r * (SIZE[el] || 1));
    m.position.set(x * r, y * r, z * r);
    g.add(m);
  }
  return g;
}

// a molecule of a generic shape with the elements of slots 0 and 1, coloured by token (e.g. '--atom-O')
export function shapeMolecule(shape, tokens, r = 0.1) {
  const g = new THREE.Group();
  const big = SHAPES[shape].length > 2;
  for (const [slot, x, y, z] of SHAPES[shape]) {
    const m = new THREE.Mesh(geo.sphere, tokenMat(tokens[slot]));
    m.scale.setScalar(r * (big && slot === 0 ? 1.15 : 1));
    m.position.set(x * r, y * r, z * r);
    g.add(m);
  }
  return g;
}

export const randomTurn = (g, rnd = Math.random) => g.quaternion.setFromEuler(new THREE.Euler(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3));
