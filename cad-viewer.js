/* cad-viewer.js · 3D viewer for CAD assemblies exported from SolidWorks
   ─────────────────────────────────────────────────────────────────────
   Put this on a page:

     <div class="cad" data-cad
          data-variants='[{"label":"6:1","src":"models/gearbox/gearbox-a-6-1.glb"}]'
          data-gears='["^GB-21","^GB-10","^GB-11"]'>
     </div>
     <script type="module" src="cad-viewer.js"></script>

   data-variants  one entry per version of the model (buttons appear when
                  there are two or more). src is a .glb exported from
                  SolidWorks (File > Save As > Extended Reality Binary),
                  optionally shrunk with tools/cad.mjs.
   data-gears     optional. The gear chain from input to output, as
                  patterns matched against SolidWorks part names. Tooth
                  counts are read from the names ("Pinion_24T",
                  "Compound_36T-16T"). Every part sitting on a gear's axis
                  turns with it. With no gears there is no Run button.
   data-covers    optional pattern for parts the Covers button hides
                  (default "Guard").
   data-labels    optional. Plain names and a one-line role for each part
                  number, e.g. {"GB-21":["Input pinion, {0} teeth","…"]}.
                  A letter after the number (GB-21A) is ignored, and {0},
                  {1} are filled with the tooth counts from the part name.

   Every SolidWorks part keeps its name, so the parts list, hover labels
   and click-to-highlight work for any assembly. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const INPUT_RPM = 60;
const ACCENT = new THREE.Color(0x2f6fcf);
const SKIP_ROTATE = /Bushing|Insert|Plate|Block|Guard|Rod|TieRod/i;

const partKey = n => n.replace(/-\d+$/, '');
const teeth = n => (n.match(/(\d+)T(?![a-z])/g) || []).map(s => parseInt(s, 10));
function splitLabel(key) {
  const m = key.match(/^([A-Z]{1,4}-\d+[A-Z]?)[_ ](.+)$/);
  return m ? [m[1], m[2].replace(/_/g, ' ')] : ['', key.replace(/_/g, ' ')];
}
function niceGroup(name) {
  if (!name) return 'Cover';
  if (/cassette/i.test(name)) return 'Gear cassette';
  if (/housing/i.test(name)) return 'Housing';
  return name.replace(/^[A-Z]{1,4}-[A-Z]{1,3}[-_]?/, '').replace(/_/g, ' ') || name;
}
const fmt = v => (Math.abs(v) >= 10 || Number.isInteger(v)) ? String(Math.round(v * 10) / 10) : v.toFixed(1);

function el(tag, attrs = {}, html) {
  const e = document.createElement(tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  return e;
}

// Centre of a gear's tip circle (least-squares circle through the outermost vertices), in world space.
function tipCentre(part, axis) {
  const u = new THREE.Vector3(axis.y, axis.z, axis.x), v = new THREE.Vector3().crossVectors(axis, u);
  const pts = [], w = new THREE.Vector3(), M = new THREE.Matrix4();
  part.obj.traverse(m => {
    if (!m.isMesh) return;
    M.copy(part.m0); if (m !== part.obj) M.multiply(m.matrix);
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { w.fromBufferAttribute(pos, i).applyMatrix4(M); pts.push([w.dot(u), w.dot(v)]); }
  });
  if (pts.length < 20) return null;
  let cx = part.center.dot(u), cy = part.center.dot(v);
  for (const tol of [0.03, 0.002, 0.0003]) {
    let rmax = 0; for (const [x, y] of pts) rmax = Math.max(rmax, Math.hypot(x - cx, y - cy));
    let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, n = 0, sxz = 0, syz = 0, sz = 0;
    for (const [x0, y0] of pts) {
      if (Math.hypot(x0 - cx, y0 - cy) < rmax * (1 - tol)) continue;
      const x = x0 - cx, y = y0 - cy, z = x * x + y * y;
      sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; n++; sxz += x * z; syz += y * z; sz += z;
    }
    if (n < 6) break;
    // solve [sxx sxy sx; sxy syy sy; sx sy n] [D E F]' = -[sxz syz sz]'
    const A = [[sxx, sxy, sx, -sxz], [sxy, syy, sy, -syz], [sx, sy, n, -sz]];
    for (let i = 0; i < 3; i++) { let piv = i; for (let r = i + 1; r < 3; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r; [A[i], A[piv]] = [A[piv], A[i]];
      if (Math.abs(A[i][i]) < 1e-18) return null;
      for (let r = 0; r < 3; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 4; c++) A[r][c] -= f * A[i][c]; } }
    cx += -A[0][3] / A[0][0] / 2; cy += -A[1][3] / A[1][1] / 2;
  }
  const along = part.center.dot(axis);
  return new THREE.Vector3().addScaledVector(u, cx).addScaledVector(v, cy).addScaledVector(axis, along);
}

class CadViewer {
  constructor(root) {
    this.root = root;
    this.variants = JSON.parse(root.dataset.variants || '[]');
    this.gearPats = JSON.parse(root.dataset.gears || '[]').map(p => new RegExp(p));
    this.coverRe = new RegExp(root.dataset.covers || 'Guard', 'i');
    this.labels = JSON.parse(root.dataset.labels || '{}');
    this.listEl = root.dataset.parts ? document.querySelector(root.dataset.parts) : null;
    this.speedsEl = root.dataset.speeds ? document.querySelector(root.dataset.speeds) : null;
    this.cache = new Map();
    this.current = -1;
    this.angle = 0; this.running = false; this.explode = 0; this.explodeTarget = 0;
    this.coversOn = true; this.selected = null; this.dirty = true;
    root._cad = this;
    this.buildDom();
    this.initThree();
    this.load(0);
  }

  buildDom() {
    const r = this.root;
    r.classList.add('cad-ready');
    this.stage = el('div', { class: 'cad-stage' });
    this.loading = el('div', { class: 'cad-loading', role: 'status' }, '<span class="cad-spin" aria-hidden="true"></span><span>Loading 3D model…</span>');
    this.tip = el('div', { class: 'cad-tip', 'aria-hidden': 'true' });
    this.sel = el('p', { class: 'cad-sel', 'aria-live': 'polite' });
    this.tip.hidden = true; this.sel.hidden = true;
    this.hint = el('p', { class: 'cad-hint' }, 'Drag to rotate, hold Ctrl (or ⌘) and scroll to zoom, right-drag to pan. Click a part to see what it is.');
    this.stage.append(this.loading, this.tip, this.sel);

    const bar = el('div', { class: 'cad-bar' });
    if (this.variants.length > 1) {
      const seg = el('div', { class: 'cad-seg', role: 'group', 'aria-label': 'Gear ratio' });
      this.varBtns = this.variants.map((v, i) => {
        const b = el('button', { type: 'button', 'aria-pressed': 'false' }, v.label);
        b.addEventListener('click', () => this.load(i));
        seg.append(b); return b;
      });
      bar.append(seg);
    }
    if (this.gearPats.length) {
      this.runBtn = el('button', { type: 'button', class: 'cad-btn', 'aria-pressed': 'false' }, '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="i-play" d="M7 4.5v15l12.5-7.5z"/><path class="i-pause" d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg><span>Run</span>');
      this.runBtn.addEventListener('click', () => this.setRunning(!this.running));
      bar.append(this.runBtn);
    }
    this.coverBtn = el('button', { type: 'button', class: 'cad-btn', 'aria-pressed': 'true' }, '<span>Covers</span>');
    this.coverBtn.addEventListener('click', () => this.setCovers(!this.coversOn, true));
    const ex = el('label', { class: 'cad-range' }, '<span>Explode</span>');
    this.exInput = el('input', { type: 'range', min: '0', max: '100', step: '1', value: '0', 'aria-label': 'Exploded view' });
    this.exInput.addEventListener('input', () => this.setExplode(this.exInput.value / 100));
    ex.append(this.exInput);
    const reset = el('button', { type: 'button', class: 'cad-btn cad-icon', 'aria-label': 'Reset view', title: 'Reset view' }, '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>');
    reset.addEventListener('click', () => this.frame(true));
    bar.append(this.coverBtn, ex, reset);
    this.root.append(this.stage, bar, this.hint);

    if (matchMedia('(pointer: coarse)').matches) {
      this.gate = el('button', { type: 'button', class: 'cad-gate' }, '<span>Tap to explore in 3D</span>');
      this.gate.addEventListener('click', () => { this.controls.enabled = true; this.gate.remove(); });
      this.stage.append(this.gate);
      this.hint.textContent = 'Swipe sideways to rotate, pinch to zoom, two-finger drag to pan. Tap a part to see what it is.';
    }
  }

  initThree() {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { this.loading.innerHTML = '<span>3D view needs WebGL, which this browser has turned off.</span>'; return; }
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    this.stage.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', '3D model. Drag to rotate.');
    renderer.domElement.setAttribute('role', 'img');

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-1, 2.2, 1.6);
    const fill = new THREE.DirectionalLight(0xdfe7f5, 0.35); fill.position.set(1.5, -0.5, -1);
    this.scene.add(key, fill, new THREE.HemisphereLight(0xffffff, 0x6b7280, 0.25));
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0x1b2430, transparent: true, opacity: 0.32 });

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.001, 20);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    // the page keeps its own scrolling over the model: a plain wheel scrolls the page (Ctrl or ⌘ zooms), and a
    // vertical swipe scrolls it too (sideways swipes and two fingers go to the model)
    this.stage.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true, passive: true });
    renderer.domElement.style.touchAction = 'pan-y';
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.addEventListener('change', () => { this.dirty = true; });
    if (this.gate) this.controls.enabled = false;

    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.loader = new GLTFLoader(); this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();

    new ResizeObserver(() => this.resize()).observe(this.stage);
    this.visible = true;
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.tick(); }).observe(this.stage);
    this.bindPointer();
    this.clock = new THREE.Clock();
    this.tick();
  }

  resize() {
    if (!this.renderer) return;
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true;
  }

  async load(i) {
    if (!this.renderer || i === this.current) return;
    this.varBtns?.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    this.loading.hidden = false;
    let model = this.cache.get(i);
    if (!model) {
      try {
        const gltf = await this.loader.loadAsync(this.variants[i].src, e => {
          if (e.total) this.loading.querySelector('span:last-child').textContent = 'Loading 3D model… ' + Math.round(e.loaded / e.total * 100) + '%';
        });
        model = this.prepare(gltf);
        this.cache.set(i, model);
      } catch (err) {
        this.loading.innerHTML = '<span>The 3D model could not be loaded.</span>'; console.error(err); return;
      }
    }
    const first = this.current < 0;
    if (this.model) this.pivot.remove(this.model.group);
    this.current = i; this.model = model; this.angle = 0;
    this.pivot.add(model.group);
    this.setCovers(this.coversOn); this.applySelection();
    if (first) this.frame(false);
    this.loading.hidden = true;
    this.renderList(); this.renderSpeeds();
    this.dirty = true;
  }

  prepare(gltf) {
    const scene = gltf.scene, assoc = gltf.parser.associations, json = gltf.parser.json;
    scene.updateMatrixWorld(true);
    // three.js strips '.' from names and adds _1, _2 to repeats; map back to the SolidWorks names
    const src = new Map();
    for (const n of json.nodes) if (n.name) src.set(THREE.PropertyBinding.sanitizeNodeName(n.name), n.name);
    const srcName = o => src.get(o.name) || src.get(o.name.replace(/_\d+$/, '')) || o.name;
    const partObjs = [];
    scene.traverse(o => {
      const a = assoc.get(o);
      if (a && a.nodes !== undefined && json.nodes[a.nodes].mesh !== undefined) { o.userData.srcName = srcName(o); partObjs.push(o); }
    });
    const group = new THREE.Group();
    const box = new THREE.Box3(), all = new THREE.Box3();
    const parts = partObjs.map(o => {
      let a = o; while (a.parent && a.parent.parent && a.parent.parent !== scene) a = a.parent;
      const sub = a === o ? '' : srcName(a);
      box.setFromObject(o); all.union(box);
      const p = { obj: o, name: o.userData.srcName, key: partKey(o.userData.srcName), sub, center: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()), m0: o.matrixWorld.clone(), shaft: -1 };
      o.traverse(m => { if (m.isMesh) { m.userData.part = p; m.userData.mat = m.material; } });
      this.addEdges(o);
      return p;
    });
    for (const p of parts) { p.obj.removeFromParent(); p.obj.matrixAutoUpdate = false; p.obj.matrix.copy(p.m0); group.add(p.obj); }
    const center = all.getCenter(new THREE.Vector3()), size = all.getSize(new THREE.Vector3());
    group.position.copy(center).negate();

    // gear chain: axis of each gear = its thinnest bounding-box direction
    const shafts = [];
    for (const re of this.gearPats) {
      const g = parts.find(p => re.test(p.name)); if (!g) continue;
      const s = g.size, axis = new THREE.Vector3(s.x <= s.y && s.x <= s.z ? 1 : 0, s.y < s.x && s.y <= s.z ? 1 : 0, s.z < s.x && s.z < s.y ? 1 : 0);
      shafts.push({ gear: g, point: g.center.clone(), axis, t: teeth(g.key), w: 1, parts: [] });
    }
    // the gear's box is off-centre when it has an odd tooth count, so fit a circle to its tooth tips instead
    for (const sh of shafts) { const c = tipCentre(sh.gear, sh.axis); if (c) sh.point.copy(c); }
    for (let k = 1; k < shafts.length; k++) {
      const a = shafts[k - 1].t, b = shafts[k].t;
      shafts[k].w = -shafts[k - 1].w * a[a.length - 1] / b[0];
    }
    const tmp = new THREE.Vector3();
    const radial = (p, s) => { tmp.copy(p.size).multiply(new THREE.Vector3(1, 1, 1).sub(s.axis)); return Math.max(tmp.x, tmp.y, tmp.z); };
    const dist = (c, s) => { tmp.copy(c).sub(s.point); return tmp.sub(s.axis.clone().multiplyScalar(tmp.dot(s.axis))).length(); };
    const axial = (p, s) => [p.center.dot(s.axis) - p.size.dot(s.axis) / 2, p.center.dot(s.axis) + p.size.dot(s.axis) / 2];
    shafts.forEach((s, k) => { s.gear.shaft = k; s.parts.push(s.gear); });
    parts.forEach(p => {
      if (SKIP_ROTATE.test(p.name) || p.shaft >= 0) return;
      shafts.forEach((s, k) => { if (p.shaft < 0 && dist(p.center, s) < 0.0015 && radial(p, s) < 0.07) { p.shaft = k; s.parts.push(p); } });
    });
    // small parts riding in a turning hub (set screws) turn with it
    parts.forEach(p => {
      if (p.shaft >= 0 || SKIP_ROTATE.test(p.name) || Math.max(p.size.x, p.size.y, p.size.z) > 0.012) return;
      shafts.forEach((s, k) => {
        if (p.shaft >= 0) return;
        const d = dist(p.center, s), [a0, a1] = axial(p, s);
        if (s.parts.some(q => { const [b0, b1] = axial(q, s); return d < radial(q, s) / 2 + 0.003 && a1 > b0 - 0.001 && a0 < b1 + 0.001 && radial(q, s) > 0.006; })) { p.shaft = k; s.parts.push(p); }
      });
    });
    const keys = new Map();
    parts.forEach(p => { const e = keys.get(p.key) || { key: p.key, sub: p.sub, n: 0 }; e.n++; keys.set(p.key, e); });
    return { group, parts, shafts, center, size, radius: size.length() / 2, keys: [...keys.values()] };
  }

  addEdges(o) {
    const cache = this.edgeCache || (this.edgeCache = new Map()), meshes = [];
    o.traverse(m => { if (m.isMesh) meshes.push(m); });
    for (const m of meshes) {
      let g = cache.get(m.geometry);
      if (!g) { g = new THREE.EdgesGeometry(m.geometry, 28); cache.set(m.geometry, g); }
      const l = new THREE.LineSegments(g, this.edgeMat); l.raycast = () => {}; m.add(l);
    }
  }

  frame(animate) {
    const m = this.model; if (!m) return;
    const d = m.radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.92;
    const dir = new THREE.Vector3(-0.85, 0.55, 1.1).normalize();
    this.camera.position.copy(dir.multiplyScalar(d));
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = m.radius * 0.6; this.controls.maxDistance = m.radius * 8;
    this.controls.update(); this.dirty = true;
  }

  // part number, plain name and role for a part key, from data-labels when given
  describe(key) {
    const [num, raw] = splitLabel(key), L = this.labels[num.replace(/[A-Z]$/, '')];
    if (!L) return { num, name: raw, note: '' };
    const t = teeth(key);
    return { num, name: L[0].replace(/\{(\d)\}/g, (m, i) => t[i] != null ? t[i] : m), note: L[1] || '' };
  }

  setExplode(v) {
    this.explodeTarget = v; this.exInput.value = String(Math.round(v * 100));
    if (v > 0 && this.running) this.setRunning(false);   // gears only turn while the assembly is together
    this.dirty = true;
  }

  setRunning(on) {
    if (on && this.explodeTarget > 0) this.setExplode(0);  // Run puts the assembly back together first
    this.running = on;
    this.runBtn?.setAttribute('aria-pressed', String(on));
    if (this.runBtn) this.runBtn.querySelector('span').textContent = on ? 'Pause' : 'Run';
    if (on && this.coversOn && !this.coversTouched) this.setCovers(false);
    this.dirty = true;
  }

  setCovers(on, user) {
    if (user !== undefined) this.coversTouched = true;
    this.coversOn = on;
    this.coverBtn.setAttribute('aria-pressed', String(on));
    this.model?.parts.forEach(p => { if (this.coverRe.test(p.name)) p.obj.visible = on; });
    this.dirty = true;
  }

  select(key) {
    this.selected = this.selected === key ? null : key;
    this.applySelection();
    if (this.listEl) this.listEl.querySelectorAll('[data-key]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === this.selected)));
    if (this.selected) {
      const d = this.describe(this.selected);
      const e = this.model.keys.find(k => k.key === this.selected);
      this.sel.innerHTML = (d.num ? '<b>' + d.num + '</b> ' : '') + d.name + (e && e.n > 1 ? ' <span>× ' + e.n + '</span>' : '') + (d.note ? '<small>' + d.note + '</small>' : '');
      this.sel.hidden = false;
    } else this.sel.hidden = true;
    this.dirty = true;
  }

  applySelection() {
    if (!this.model) return;
    const hl = this.hlCache || (this.hlCache = new Map());
    this.model.parts.forEach(p => p.obj.traverse(m => {
      if (!m.isMesh) return;
      const base = m.userData.mat;
      if (this.selected && p.key === this.selected) {
        let h = hl.get(base);
        if (!h) { h = base.clone(); h.color = base.color.clone().lerp(ACCENT, 0.7); h.emissive = ACCENT.clone(); h.emissiveIntensity = 0.15; h.metalness = 0; hl.set(base, h); }
        m.material = h;
      } else m.material = base;
    }));
  }

  renderList() {
    if (!this.listEl || !this.model) return;
    const groups = new Map();
    for (const k of this.model.keys) { const g = niceGroup(k.sub); (groups.get(g) || groups.set(g, []).get(g)).push(k); }
    const order = ['Gear cassette', 'Housing', 'Cover'];
    const sorted = [...groups.entries()].sort((a, b) => (order.indexOf(a[0]) + 99 * (order.indexOf(a[0]) < 0)) - (order.indexOf(b[0]) + 99 * (order.indexOf(b[0]) < 0)));
    const total = this.model.parts.length;
    let html = '<p class="cad-count">' + total + ' parts from ' + this.model.keys.length + ' part files. Select a part to highlight it in the model.</p>';
    for (const [g, ks] of sorted) {
      ks.sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }));
      html += '<p class="cad-group">' + g + '</p><ul>';
      for (const k of ks) {
        const d = this.describe(k.key);
        const swap = this.gearPats.slice(0, 2).some(re => re.test(k.key)) && this.variants.length > 1;
        html += '<li><button type="button" data-key="' + k.key + '" aria-pressed="' + (k.key === this.selected) + '"><span class="cad-pn">' + d.num + '</span><span class="cad-pname">' + d.name + (swap ? ' <em>changes with ratio</em>' : '') + (d.note ? '<small>' + d.note + '</small>' : '') + '</span><span class="cad-qty">' + (k.n > 1 ? '× ' + k.n : '') + '</span></button></li>';
      }
      html += '</ul>';
    }
    this.listEl.innerHTML = html;
    if (this.selected && !this.model.keys.some(k => k.key === this.selected)) this.select(this.selected);
    this.listEl.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => this.select(b.dataset.key)));
  }

  renderSpeeds() {
    if (!this.speedsEl || !this.model) return;
    const sh = this.model.shafts; if (sh.length < 2) return;
    const names = ['Input shaft', 'Compound shaft', 'Output shaft'];
    const ratio = Math.abs(sh[0].w / sh[sh.length - 1].w);
    let html = '<div><dt>Overall ratio</dt><dd>' + fmt(ratio) + ' : 1</dd></div>';
    sh.forEach((s, k) => {
      const label = k === 0 ? names[0] : k === sh.length - 1 ? names[2] : names[1];
      html += '<div><dt>' + label + ' <span>' + s.t.map(t => t + 'T').join(' / ') + '</span></dt><dd>' + fmt(Math.abs(s.w) * INPUT_RPM) + ' rpm</dd></div>';
    });
    this.speedsEl.innerHTML = html;
  }

  bindPointer() {
    const c = this.renderer.domElement;
    let down = null, raf = 0, last = null;
    const pick = e => {
      if (!this.model) return null;
      const r = c.getBoundingClientRect();
      this.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      this.ray.setFromCamera(this.ptr, this.camera);
      const hit = this.ray.intersectObject(this.model.group, true).find(h => h.object.isMesh && h.object.visible && h.object.parent.visible);
      return hit ? hit.object.userData.part : null;
    };
    c.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; this.tip.hidden = true; });
    c.addEventListener('pointerup', e => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5 && this.controls.enabled !== false) {
        const p = pick(e); if (p) this.select(p.key); else if (this.selected) this.select(this.selected);
      }
      down = null;
    });
    c.addEventListener('pointermove', e => {
      if (down || e.pointerType !== 'mouse') return;
      last = e; if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const p = pick(last);
        if (!p) { this.tip.hidden = true; c.style.cursor = ''; return; }
        const d = this.describe(p.key);
        this.tip.textContent = (d.num ? d.num + '  ' : '') + d.name; this.tip.hidden = false;
        const r = this.stage.getBoundingClientRect();
        this.tip.style.transform = 'translate(' + (last.clientX - r.left + 14) + 'px,' + (last.clientY - r.top + 14) + 'px)';
        c.style.cursor = 'pointer';
      });
    });
    c.addEventListener('pointerleave', () => { this.tip.hidden = true; });
  }

  tick() {
    if (this.ticking || !this.renderer) return;
    this.ticking = true;
    const loop = () => {
      if (!this.visible) { this.ticking = false; return; }
      requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      if (this.controls.update()) this.dirty = true;
      if (Math.abs(this.explodeTarget - this.explode) > 1e-4) { this.explode += (this.explodeTarget - this.explode) * Math.min(1, dt * 10); this.dirty = true; }
      if (this.running && this.explode < 0.005) { this.angle += dt * INPUT_RPM / 60 * Math.PI * 2; this.dirty = true; }
      if (this.dirty && this.model) { this.pose(); this.renderer.render(this.scene, this.camera); this.dirty = false; }
    };
    loop();
  }

  pose() {
    const m = this.model, R = new THREE.Matrix4(), T = new THREE.Matrix4(), off = new THREE.Vector3();
    const rots = m.shafts.map(s => {
      const a = this.angle * s.w;
      return new THREE.Matrix4().makeTranslation(s.point.x, s.point.y, s.point.z)
        .multiply(R.makeRotationAxis(s.axis, a)).multiply(T.makeTranslation(-s.point.x, -s.point.y, -s.point.z));
    });
    const k = this.explode * 0.75;
    for (const p of m.parts) {
      off.copy(p.center).sub(m.center).multiplyScalar(k);
      const M = p.obj.matrix.makeTranslation(off.x, off.y, off.z);
      if (p.shaft >= 0) M.multiply(rots[p.shaft]);
      M.multiply(p.m0);
      p.obj.matrixWorldNeedsUpdate = true;
    }
  }
}

function boot() {
  document.querySelectorAll('[data-cad]').forEach(root => {
    const start = () => { if (!root.dataset.cadStarted) { root.dataset.cadStarted = '1'; new CadViewer(root); } };
    if (!('IntersectionObserver' in window)) return start();
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '400px' });
    io.observe(root);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
