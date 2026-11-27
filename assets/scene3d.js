// Shared 3D engine for every visualisation on the site (three.js 0.170.0 from cdn.jsdelivr.net).
//
//   const v = new View(canvas, { az, el, radius });       a rotatable, zoomable 3D view in an existing <canvas>
//   v.scene.add(mesh); v.invalidate();                   draw once
//   v.animate(dt => { ...; return true; });              per-frame callback while on screen (return false to stop)
//   v.label('text', { at: [x, y, z] })                   sharp HTML label that follows a 3D point
//
//
// Only things that are three-dimensional get a 3D view (molecules, particle boxes, apparatus, landscapes);
// ordinary graphs stay 2D (assets/plot.js).
//
// Controls (the same on every view): drag with one finger or the mouse to rotate; pinch with two fingers or the
// trackpad to zoom; the mouse wheel zooms once the view has been clicked (⌘/Ctrl + wheel always zooms), so the page
// still scrolls past a view; arrow keys rotate, + and − zoom, 0 resets; double-click or double-tap resets.
//
// All views on a page share one WebGL renderer (phones allow only a few WebGL contexts): each view renders into
// the shared drawing buffer and copies the picture into its own canvas. A view only renders while it is on screen
// and something changed.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export { THREE };

// ---------------------------------------------------------------------------------------------------------------
// small helpers (colours from CSS custom properties)
// ---------------------------------------------------------------------------------------------------------------
export function cssColor(name, el = document.documentElement) {
  if (!name) return null;
  if (name.startsWith('--')) return getComputedStyle(el).getPropertyValue(name).trim();
  return name;
}
export const col = name => new THREE.Color().setStyle(cssColor(name) || '#888888');
export const isDark = () => {
  const c = col('--bg');
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b < 0.25;   // linear values
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

// ---------------------------------------------------------------------------------------------------------------
// shared renderer and frame loop
// ---------------------------------------------------------------------------------------------------------------
let GL = null, glW = 0, glH = 0;
function renderer() {
  if (GL) return GL;
  GL = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false });
  GL.setPixelRatio(1);
  GL.setClearColor(0x000000, 0);
  GL.localClippingEnabled = true;
  GL.setScissorTest(true);
  return GL;
}

const views = new Set();
let looping = false, lastT = 0;
function kick() {
  if (looping) return;
  looping = true; lastT = 0;
  requestAnimationFrame(frame);
}
function frame(t) {
  const dt = lastT ? Math.min((t - lastT) / 1000, 0.1) : 0;
  lastT = t;
  let busy = false;
  for (const v of views) {
    if (!v.onScreen) continue;
    if (v.tickFn) { if (v.tickFn(dt) === false) v.tickFn = null; else busy = true; v.dirty = true; }
    if (v.flight) { v._fly(t); busy = true; }
    if (v.dirty) v._render();
  }
  if (busy) requestAnimationFrame(frame); else looping = false;
}

// re-colour every view when the colour scheme changes
const themeHandlers = new Set();
export function onTheme(fn) { themeHandlers.add(fn); }
function retheme() { for (const fn of themeHandlers) fn(); for (const v of views) v.invalidate(); }
window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', retheme);
new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// ---------------------------------------------------------------------------------------------------------------
// View: camera, controls, labels, toolbar
// ---------------------------------------------------------------------------------------------------------------
export class View {
  constructor(cv, opts = {}) {
    this.cv = cv;
    this.ctx = cv.getContext('2d');
    this.opts = opts;
    this.ortho = !!opts.ortho;
    this.home = { az: opts.az ?? -0.6, el: opts.el ?? 0.4, zoom: 1 };
    this.az = this.home.az; this.el = this.home.el; this.zoom = 1;
    this.minZoom = opts.minZoom ?? 0.5; this.maxZoom = opts.maxZoom ?? 6;
    this.radius = opts.radius ?? 1;               // radius of the content, for framing
    this.margin = opts.margin ?? 1.12;
    this.target = new THREE.Vector3(...(opts.target || [0, 0, 0]));
    this.scene = new THREE.Scene();
    this.camera = this.ortho ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
      : new THREE.PerspectiveCamera(opts.fov ?? 32, 1, 0.05, 100);
    this.aspect = 1; this.base = 1;
    this.labels = [];
    this.dirty = true; this.onScreen = false;
    this.tickFn = null; this.flight = null;

    // lights: soft sky/ground light plus a key light that moves with the camera
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6);
    this.key = new THREE.DirectionalLight(0xffffff, 1.5);
    this.key.position.set(0.6, 1.2, 1);
    this.camera.add(this.key);
    this.scene.add(this.hemi, this.camera);

    this._wrap();
    this._controls();
    views.add(this);
    new ResizeObserver(() => { this._needFit = true; this.invalidate(); }).observe(cv);
    new IntersectionObserver(es => {
      this.onScreen = es[es.length - 1].isIntersecting;
      if (this.onScreen) this.invalidate();
    }, { rootMargin: '120px' }).observe(cv);
    this._needFit = true;
  }

  // the canvas moves into a positioned wrapper that also holds the labels, the toolbar and the hint
  _wrap() {
    const cv = this.cv, wrap = document.createElement('div');
    wrap.className = 'v3d';
    cv.parentNode.insertBefore(wrap, cv);
    wrap.append(cv);
    this.wrap = wrap;
    this.layer = document.createElement('div');
    this.layer.className = 'v3d-labels';
    this.layer.setAttribute('aria-hidden', 'true');
    wrap.append(this.layer);
    const bar = document.createElement('div');
    bar.className = 'v3d-bar';
    wrap.append(bar);
    this.bar = bar;
    this.button('⟲', 'Reset the view', () => this.flyTo(this.home));
    if (this.opts.hint !== false) {
      const h = document.createElement('div');
      h.className = 'v3d-hint';
      h.textContent = coarse ? 'One finger: rotate · two fingers: zoom'
        : `Drag: rotate · pinch or ${isMac ? '⌘' : 'Ctrl'} + scroll: zoom`;
      wrap.append(h);
      this.hint = h;
    }
    cv.tabIndex = 0;
    cv.classList.add('v3d-canvas');
  }

  button(text, title, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'v3d-btn'; b.textContent = text; b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', fn);
    this.bar.prepend(b);
    return b;
  }

  _touched() {
    if (this.hint) { this.hint.classList.add('gone'); this.hint = null; }
  }

  _controls() {
    const cv = this.cv, ptrs = new Map();
    let rot = null, pinch = null, tap = null, lastTap = 0, engaged = false;
    cv.style.touchAction = 'none';
    const startRotate = p => { rot = { x: p.x, y: p.y, az: this.az, el: this.el }; };
    const two = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

    cv.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button > 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.flight = null; engaged = true; this._touched();
      if (ptrs.size === 1) {
        startRotate(ptrs.get(e.pointerId));
        tap = { x: e.clientX, y: e.clientY, t: performance.now() };
      } else if (ptrs.size === 2) {
        rot = null; tap = null;
        pinch = { d: two() || 1, zoom: this.zoom };
      }
      cv.classList.add('grabbing');
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size >= 2) {
        this.setZoom(pinch.zoom * two() / pinch.d);
      } else if (rot) {
        const s = 6 / Math.max(300, Math.min(cv.clientWidth, 900));
        this.az = rot.az - (e.clientX - rot.x) * s;
        this.el = clamp(rot.el + (e.clientY - rot.y) * s, -1.45, 1.45);
        this.invalidate();
      }
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null;
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (ptrs.size === 1) startRotate([...ptrs.values()][0]);   // the finger that stays resumes rotating
      if (ptrs.size === 0) {
        rot = null; cv.classList.remove('grabbing');
        if (tap && e.type === 'pointerup' && performance.now() - tap.t < 350) {
          const now = performance.now();
          if (now - lastTap < 320) { lastTap = 0; this.flyTo(this.home); }
          else { lastTap = now; this._tap(e); }
        }
        tap = null;
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') engaged = false; });
    cv.addEventListener('blur', () => { engaged = false; });

    cv.addEventListener('wheel', e => {
      const pinchy = e.ctrlKey || e.metaKey;
      if (!pinchy && !engaged) { this._nudge(); return; }      // let the page scroll
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      this.setZoom(this.zoom * Math.exp(-dy * (pinchy ? 0.01 : 0.0025)));
      this._touched();
    }, { passive: false });

    // Safari's own trackpad pinch (macOS); on iOS the two-finger pointers above do the work
    let g0 = 1;
    cv.addEventListener('gesturestart', e => { e.preventDefault(); g0 = this.zoom; });
    cv.addEventListener('gesturechange', e => { e.preventDefault(); if (ptrs.size < 2) this.setZoom(g0 * e.scale); });
    cv.addEventListener('gestureend', e => e.preventDefault());

    cv.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowLeft') this.az += 0.12;
      else if (k === 'ArrowRight') this.az -= 0.12;
      else if (k === 'ArrowUp') this.el = clamp(this.el + 0.1, -1.45, 1.45);
      else if (k === 'ArrowDown') this.el = clamp(this.el - 0.1, -1.45, 1.45);
      else if (k === '+' || k === '=') this.setZoom(this.zoom * 1.2);
      else if (k === '-' || k === '_') this.setZoom(this.zoom / 1.2);
      else if (k === '0' || k === 'Home') this.flyTo(this.home);
      else return;
      e.preventDefault(); this._touched(); this.invalidate();
    });
  }

  // wheel over a view that has not been clicked: say once how to zoom, then let the page scroll
  _nudge() {
    if (this._nudged) return;
    this._nudged = true;
    const n = document.createElement('div');
    n.className = 'v3d-nudge';
    n.textContent = `Click the view to zoom with the wheel, or hold ${isMac ? '⌘' : 'Ctrl'}`;
    this.wrap.append(n);
    setTimeout(() => n.classList.add('gone'), 1600);
    setTimeout(() => n.remove(), 2400);
  }

  setZoom(z) { this.zoom = clamp(z, this.minZoom, this.maxZoom); this.invalidate(); }

  // tap or click without dragging: hand the 3D objects under the pointer to the page (v.onTap = hits => …)
  _tap(e) {
    if (!this.onTap) return;
    const r = this.cv.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    this._place();
    ray.setFromCamera(ndc, this.camera);
    this.onTap(ray.intersectObjects(this.scene.children, true), ray, ndc);
  }

  flyTo(goal, ms = 650) {
    this._touched();
    const g = { az: goal.az ?? this.az, el: goal.el ?? this.el, zoom: goal.zoom ?? this.zoom };
    // turn the short way round
    const tau = 2 * Math.PI;
    let daz = ((g.az - this.az) % tau + tau + Math.PI) % tau - Math.PI;
    if (reduceMotion || ms <= 0) { this.az += daz; this.el = g.el; this.zoom = g.zoom; this.flight = null; this.invalidate(); return; }
    this.flight = { t0: performance.now(), ms, from: { az: this.az, el: this.el, zoom: this.zoom }, daz, to: g };
    this.invalidate();
  }
  _fly(t) {
    const f = this.flight, u = clamp((t - f.t0) / f.ms, 0, 1), s = u * u * (3 - 2 * u);
    this.az = f.from.az + f.daz * s;
    this.el = f.from.el + (f.to.el - f.from.el) * s;
    this.zoom = f.from.zoom * Math.pow(f.to.zoom / f.from.zoom, s);
    if (u >= 1) this.flight = null;
    this.dirty = true;
  }

  invalidate() { this.dirty = true; kick(); }
  animate(fn) { this.tickFn = fn; this.invalidate(); }
  stop() { this.tickFn = null; }

  // camera direction from the target, for the current angles
  dir(az = this.az, el = this.el) {
    const c = Math.cos(el);
    return new THREE.Vector3(c * Math.sin(az), Math.sin(el), c * Math.cos(az));
  }

  // how big the frame must be so that the content fits, seen from the home direction
  _fit() {
    const a = this.aspect;
    if (this.ortho) {
      this.base = this.radius * this.margin * Math.max(1, 1 / a);
    } else if (this.opts.extent) {
      // a scene wider than it is tall: fit half-width, half-height and half-depth [hw, hh, hd] seen from the front
      const [hw, hh, hd] = this.opts.extent, t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      this.base = (Math.max(hh / t, hw / (t * a)) + hd) * this.margin;
    } else {
      const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
      const vfit = this.radius / Math.sin(half);
      const hfit = this.radius / Math.sin(Math.atan(Math.tan(half) * a));
      this.base = Math.max(vfit, hfit) * this.margin;
    }
    this._needFit = false;
  }

  _place() {
    const d = this.dir(), cam = this.camera;
    if (this._needFit) this._fit();
    if (this.ortho) {
      const hh = this.base / this.zoom;
      cam.left = -hh * this.aspect; cam.right = hh * this.aspect; cam.top = hh; cam.bottom = -hh;
      cam.position.copy(this.target).addScaledVector(d, 50);
      cam.near = 0.1; cam.far = 120;
    } else {
      const dist = this.base / this.zoom;
      cam.aspect = this.aspect;
      cam.position.copy(this.target).addScaledVector(d, dist);
      cam.near = Math.max(0.01, dist / 60); cam.far = dist * 6 + this.radius * 4;
    }
    cam.lookAt(this.target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  _render() {
    this.dirty = false;
    const cv = this.cv, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    if (Math.abs(this.aspect - w / h) > 1e-6) { this.aspect = w / h; this._needFit = true; }
    if (w !== this.w || h !== this.h) this._needFit = true;
    this.w = w; this.h = h;
    this._place();
    this.beforeRender?.(this);
    const r = renderer();
    if (pw > glW || ph > glH) { glW = Math.max(glW, pw); glH = Math.max(glH, ph); r.setSize(glW, glH, false); }
    r.setViewport(0, 0, pw, ph);
    r.setScissor(0, 0, pw, ph);
    r.render(this.scene, this.camera);
    this.ctx.clearRect(0, 0, pw, ph);
    this.ctx.drawImage(r.domElement, 0, glH - ph, pw, ph, 0, 0, pw, ph);
    this._placeLabels();
  }

  // screen position (CSS px) of a world point; null when it is behind the camera
  toScreen(p) {
    const v = (p.isVector3 ? p.clone() : new THREE.Vector3(...p)).project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
  }

  label(html, o = {}) {
    const el = document.createElement('div');
    el.className = 'v3d-label' + (o.cls ? ' ' + o.cls : '');
    el.innerHTML = html;
    if (o.color) el.style.color = `var(${o.color})`;
    this.layer.append(el);
    const L = {
      el, pos: new THREE.Vector3(...(o.at || [0, 0, 0])), dx: o.dx || 0, dy: o.dy || 0,
      anchor: o.anchor || 'c', show: true,
      set: html2 => { if (L._h !== html2) { el.innerHTML = html2; L._h = html2; } return L; },
      at: (x, y, z) => { L.pos.set(x, y, z); return L; },
    };
    L._h = html;
    this.labels.push(L);
    return L;
  }
  removeLabel(L) { L.el.remove(); this.labels = this.labels.filter(x => x !== L); }
  clearLabels() { for (const L of this.labels) L.el.remove(); this.labels = []; }

  _placeLabels() {
    const tr = { c: '-50%,-50%', l: '0,-50%', r: '-100%,-50%', t: '-50%,0', b: '-50%,-100%', bl: '0,-100%', br: '-100%,-100%', tl: '0,0', tr: '-100%,0' };
    for (const L of this.labels) {
      const s = L.show && this.toScreen(L.pos);
      if (!s || s.x < -40 || s.y < -40 || s.x > this.w + 40 || s.y > this.h + 40) { L.el.style.display = 'none'; continue; }
      L.el.style.display = '';
      L.el.style.transform = `translate(${(s.x + L.dx).toFixed(1)}px,${(s.y + L.dy).toFixed(1)}px) translate(${tr[L.anchor] || tr.c})`;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// building blocks
// ---------------------------------------------------------------------------------------------------------------

// tube along a polyline (array of Vector3), radius r; parallel-transported frames, so no twisting
export function tubeGeometry(P, r, radial = 7) {
  const pts = [];
  for (const p of P) if (!pts.length || p.distanceToSquared(pts[pts.length - 1]) > 1e-12) pts.push(p);
  const n = pts.length;
  if (n < 2) return null;
  const T = pts.map((p, i) => new THREE.Vector3().subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize());
  const a = Math.abs(T[0].x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const N = new THREE.Vector3().crossVectors(T[0], a).normalize(), B = new THREE.Vector3();
  const pos = new Float32Array(n * radial * 3), nor = new Float32Array(n * radial * 3);
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    N.addScaledVector(T[i], -N.dot(T[i]));
    if (N.lengthSq() < 1e-10) N.crossVectors(T[i], a);
    N.normalize();
    B.crossVectors(T[i], N);
    for (let j = 0; j < radial; j++) {
      const ang = (2 * Math.PI * j) / radial;
      d.copy(N).multiplyScalar(Math.cos(ang)).addScaledVector(B, Math.sin(ang));
      const k = (i * radial + j) * 3;
      pos[k] = pts[i].x + d.x * r; pos[k + 1] = pts[i].y + d.y * r; pos[k + 2] = pts[i].z + d.z * r;
      nor[k] = d.x; nor[k + 1] = d.y; nor[k + 2] = d.z;
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const A = i * radial + j, Bq = i * radial + (j + 1) % radial, C = A + radial, D = Bq + radial;
    idx.push(A, C, Bq, Bq, C, D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// split a polyline into dashes of world length on/off
export function dashes(P, on, off) {
  const out = [];
  let cur = [P[0].clone()], drawing = true, left = on;
  for (let i = 1; i < P.length; i++) {
    let a = P[i - 1].clone(), seg = a.distanceTo(P[i]);
    while (seg >= left) {
      const m = a.clone().lerp(P[i], left / seg);
      if (drawing) { cur.push(m); out.push(cur); cur = null; } else cur = [m];
      seg -= left; a = m; drawing = !drawing; left = drawing ? on : off;
    }
    left -= seg;
    if (drawing) cur.push(P[i].clone());
  }
  if (drawing && cur && cur.length > 1) out.push(cur);
  return out;
}

const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
export const geo = {
  sphere: sphereGeo,
  sphereLo: new THREE.SphereGeometry(1, 14, 10),
  cube: new THREE.BoxGeometry(1, 1, 1),
};

// themed materials: the colour comes from a CSS custom property and follows light/dark mode
const themed = [];
export function mat(token, kind = 'lambert', extra = {}) {
  const M = kind === 'basic' ? THREE.MeshBasicMaterial : kind === 'standard' ? THREE.MeshStandardMaterial
    : kind === 'line' ? THREE.LineBasicMaterial : THREE.MeshLambertMaterial;
  const m = new M({ color: col(token), ...extra });
  m.userData.token = token;
  themed.push(new WeakRef(m));
  return m;
}
onTheme(() => {
  for (let i = themed.length - 1; i >= 0; i--) {
    const m = themed[i].deref();
    if (!m) { themed.splice(i, 1); continue; }
    m.color.copy(col(m.userData.token));
  }
});

// many identical spheres (or cubes) with their own position, size and colour: one draw call
export class Swarm {
  constructor(view, max, { geometry = geo.sphereLo, material } = {}) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geometry, material || new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
    this.mesh.setColorAt(0, new THREE.Color());
    view.scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  // add one instance; colour is a THREE.Color; q is an optional rotation (Quaternion)
  put(x, y, z, r, color, q) {
    if (this.n >= this.max) return;
    this._p.set(x, y, z); this._s.set(r, r, r);
    this._m.compose(this._p, q || this._q.identity(), this._s);
    this.mesh.setMatrixAt(this.n, this._m);
    this.mesh.setColorAt(this.n, color);
    this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// wire-frame box with faint walls, centred at the origin; size [w, h, d]
export function glassBox(view, [w, h, d], { walls = 0.035, edge = '--plot-axis' } = {}) {
  const g = new THREE.Group();
  const box = new THREE.BoxGeometry(w, h, d);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), mat(edge, 'line')));
  if (walls > 0) {
    const m = mat('--accent', 'basic', { transparent: true, opacity: walls, side: THREE.BackSide, depthWrite: false });
    g.add(new THREE.Mesh(box, m));
  }
  view.scene.add(g);
  return g;
}

// arrow from a to b (arrays or Vector3), shaft radius r
export function arrow(a, b, r, material) {
  a = a.isVector3 ? a : new THREE.Vector3(...a); b = b.isVector3 ? b : new THREE.Vector3(...b);
  const g = new THREE.Group(), L = a.distanceTo(b);
  if (L < 1e-6) return g;
  const head = Math.min(L * 0.45, r * 6);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L - head, 10), material);
  shaft.position.y = (L - head) / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, head, 14), material);
  cone.position.y = L - head / 2;
  g.add(shaft, cone);
  g.position.copy(a);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return g;
}

export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !Object.values(geo).includes(o.geometry)) o.geometry.dispose();
    if (o.material && !o.material.userData?.keep) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}


// ---------------------------------------------------------------------------------------------------------------
// helpers for landscapes and annotated scenes
// ---------------------------------------------------------------------------------------------------------------

// Scenes written with z up (chemists' habit): (x, y, z) → three.js (x, z, −y)
export const zUp = ([x, y, z]) => new THREE.Vector3(x, z, -y);

// Colour ramp for heights: dark (low) to light (high), one hue, chosen for the colour scheme
export function rampColor(t) {
  const ramp = isDark()
    ? [[16, 52, 82], [38, 104, 150], [104, 170, 205], [205, 228, 238]]
    : [[22, 66, 108], [52, 122, 176], [130, 186, 220], [232, 242, 247]];
  t = clamp(t, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(t)), u = t - i;
  const c = ramp[i].map((x, k) => (x + (ramp[i + 1][k] - x) * u) / 255);
  return new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
}

// A shaded surface over a grid: at(i, j) → Vector3, color(i, j) → Color; mesh lines every `every` cells
export function gridSurface({ nx, ny, at, color, every = 4, lineOpacity = 0.22 }) {
  const pos = new Float32Array(nx * ny * 3), cols = new Float32Array(nx * ny * 3);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const k = (i * ny + j) * 3, p = at(i, j), c = color(i, j);
    pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; cols[k] = c.r; cols[k + 1] = c.g; cols[k + 2] = c.b;
  }
  const idx = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) {
    const a = i * ny + j, b = a + ny, c = b + 1, d = a + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  const lp = [];
  const P = (i, j) => { const k = (i * ny + j) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
  for (let i = 0; i < nx; i += every) for (let j = 0; j < ny - 1; j++) lp.push(...P(i, j), ...P(i, j + 1));
  for (let j = 0; j < ny; j += every) for (let i = 0; i < nx - 1; i++) lp.push(...P(i, j), ...P(i + 1, j));
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: isDark() ? 0xffffff : 0x000000, transparent: true, opacity: lineOpacity })));
  return group;
}

// a tube along points (Vector3 list)
export function tube(points, r, material) {
  const g = tubeGeometry(points, r, 8);
  return g ? new THREE.Mesh(g, material) : new THREE.Group();
}

// a double-headed arrow from a to b (a dimension line), shaft radius r
export function dimArrow(a, b, r, material) {
  const g = new THREE.Group(), L = a.distanceTo(b);
  if (L < r * 8) return g;
  const head = Math.min(L * 0.3, r * 6), dir = b.clone().sub(a).normalize();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L - 2 * head, 10), material);
  shaft.position.y = L / 2;
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, head, 14), material); c1.position.y = L - head / 2;
  const c2 = c1.clone(); c2.rotation.x = Math.PI; c2.position.y = head / 2;
  g.add(shaft, c1, c2);
  g.position.copy(a);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return g;
}

// keep several views turned the same way (e.g. two panels of one comparison)
export function linkViews(...vs) {
  for (const v of vs) {
    const place = v._place.bind(v);
    v._place = () => {
      place();
      for (const w of vs) {
        if (w === v || (w.az === v.az && w.el === v.el && w.zoom === v.zoom)) continue;
        w.az = v.az; w.el = v.el; w.zoom = v.zoom; w.invalidate();
      }
    };
  }
}

// draw a group on top of everything (annotations: arrows and reference lines that a surface must not hide)
export function onTop(obj) {
  obj.traverse(o => { if (o.material) { o.material.depthTest = false; o.material.depthWrite = false; o.renderOrder = 10; } });
  return obj;
}

// A glass beaker standing on y = 0: radius r, height h, liquid up to `level` in `liquid` (CSS token or colour)
export function beaker({ r = 1, h = 1.3, level = 1, liquid = '--c1', opacity = 0.12 } = {}) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true),
    mat('--text', 'basic', { transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = h / 2;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(r, 64), mat('--text', 'basic', { transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
  bottom.rotation.x = -Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 96), mat('--text-muted', 'basic'));
  rim.rotation.x = Math.PI / 2; rim.position.y = h;
  const foot = rim.clone(); foot.position.y = 0;
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.995, r * 0.995, level, 64),
    mat(liquid, 'basic', { transparent: true, opacity, depthWrite: false }));
  liq.position.y = level / 2;
  const surface = new THREE.Mesh(new THREE.TorusGeometry(r * 0.995, 0.006, 6, 96), mat(liquid, 'basic', { transparent: true, opacity: Math.min(1, opacity * 4) }));
  surface.rotation.x = Math.PI / 2; surface.position.y = level;
  g.add(liq, surface, glass, bottom, rim, foot);
  g.userData = { liquid: liq, surface };
  return g;
}
