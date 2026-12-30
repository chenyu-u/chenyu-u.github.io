/* ═══════════════════════════════════════════════════════════════════
   vawt.js · the 3D scene behind the home page (index.html)

   The University of Toronto Wind Turbine Design Team's vertical-axis turbine, modelled at real
   scale (metres) from photos of the 2026 turbine at Delft: a square-tube steel stand, a white mast,
   the drivetrain (steel and acetal plates on aluminium extrusions, generator, belt drive, brake disc)
   inside a drum of blue woven tarp with black straps, a stainless shaft with Y-shaped hub plates at
   three levels of flat striped arms, and three straight, wide blades of white film over ribs with a navy
   band at mid-height and rounded navy caps (the 2025-26 design cycle). It stands on the blue test table
   in front of the open-jet wind tunnel, beside the team's hand-painted electrical cabinet, and is put
   together by an overhead crane as the visitor scrolls:
     0 parts on pallets · 1 stand · 2 drivetrain · 3 drum cover · 4 rotor frame · 5 three blades · 6 wind on

   index.html sets window.__home.s (0…6, the station, fractional while scrolling between them),
   and window.__home.sheet (phone-style layout: the scene in a window above the text). x runs downstream.

   Nothing here touches the page's scrolling: the scene only reads the position. It draws when something has
   changed, and prepares in short steps (breathe) so the page never freezes while it is being built.
═══════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const Hm = window.__home = window.__home || {}, S = window.__story || (window.__story = {});
const canvas = document.getElementById('tunnel');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight), phone = small < 500 || (small < 820 && matchMedia('(pointer: coarse)').matches);
const tier = (() => {
  try { const o = localStorage.getItem('cl-gfx'); if (o === 'low' || o === 'high') return o; } catch (e) {}
  let name = '';
  try { const gl = document.createElement('canvas').getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {}
  return /Intel(?!.*Arc)|Radeon\(TM\) (Graphics|R\d|\d{3}M)|Radeon (Graphics|Vega|R\d )|Vega \d|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render|VMware|Software/i.test(name) ? 'low' : 'high';
})();
const lite = phone || tier === 'low';
const noGov = /[?&]nogov\b/.test(location.search);   // for testing at full resolution on slow machines
/* loop state (declared up here because textures and the page can ask for a redraw while the scene is still being built) */
let dirty = true, shadowDirty = true, uShown = 0, sShown = 0, spin = 0, spinV = 0, last = 0, first = true, t = 0, slowFrames = 0, frameN = 0;
Hm.redraw = () => { dirty = true; };
/* let the page handle input and paint between building steps */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 60); });
const waits = [];   // textures and the light of the hall: all in place before the scene is shown, so nothing pops in or stalls a scroll

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('no3d'); S.has3d = true; throw e; }
let DPR_MAX = Math.min(devicePixelRatio || 1, phone ? 2 : lite ? 1.25 : 1.75), dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;      // PCF with a radius: soft edges, as under the hall's diffuse light
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.fog = new THREE.Fog(0, 12, 34);
const camera = new THREE.PerspectiveCamera(40, 1.5, .05, 60);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, lerp = THREE.MathUtils.lerp;

/* ── textures: photographic-style maps baked offline (tex/), a few small ones drawn here ── */
const ANISO = Math.min(renderer.capabilities.getMaxAnisotropy(), lite ? 4 : 8), Q = lite ? 512 : 1024;
const loader = new THREE.TextureLoader();
function tex(url, srgb, rep) {
  let done; waits.push(new Promise(r => { done = r; }));
  const t = loader.load(url, () => { dirty = shadowDirty = true; done(t); }, undefined, () => done(null));
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = ANISO;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const hazardTex = canvasTex(256, 32, (g, w, h) => {
  g.fillStyle = '#D9A21C'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181A';
  for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
}, [10, 1]);
const tapeTex = canvasTex(64, 256, (g, w, h) => {   // the drum is wrapped in blue tape: bands of slightly different blue
  for (let y = 0; y < h; y += 12) { const l = 34 + Math.random() * 8; g.fillStyle = `hsl(222,68%,${l}%)`; g.fillRect(0, y, w, 13); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, y + 11, w, 1); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, y + 1, w, 2); }
}, [6, 1]);
const discTex = canvasTex(128, 128, (g, w, h) => {   // perforated black brake disc
  g.fillStyle = '#16181B'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3A3F45'; for (let r of [38, 50]) for (let i = 0; i < 18; i++) { const a = TAU * (i + (r === 50 ? .5 : 0)) / 18; g.beginPath(); g.arc(64 + Math.cos(a) * r * .9, 64 + Math.sin(a) * r * .9, 3.2, 0, TAU); g.fill(); }
});
const labelTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#D9DCDF'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8EAEC'; g.fillRect(20, 10, 120, 44); g.fillStyle = '#3B4048'; g.font = 'bold 13px Arial'; g.fillText('GENERATOR', 28, 30); g.font = '10px Arial'; g.fillText('3 PHASE  24 V', 28, 46); });
const doorTex = canvasTex(64, 512, (g, w, h) => {   // a sectional roller door: ribbed panels
  g.fillStyle = '#E9EBEC'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, y + 2, w, 2); for (let k = 12; k < 64; k += 13) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, y + k, w, 2); } }
});
const blobTex = canvasTex(128, 128, (g, w, h) => {   // soft contact shadow
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.45, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
});
const boxBlobTex = canvasTex(128, 128, (g, w, h) => {
  g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 22; g.shadowOffsetX = 400; g.fillStyle = '#000'; g.fillRect(28 - 400, 28, 72, 72);
});
const T = {
  floorC: tex(`tex/floor-c-${Q}.webp`, true, [40 / 2.4, 26 / 2.4]), floorN: tex(`tex/floor-n-${Q}.webp`, false, [40 / 2.4, 26 / 2.4]), floorO: tex(`tex/floor-orm-${Q}.webp`, false, [40 / 2.4, 26 / 2.4]),
  wallC: tex('tex/wall-c-512.webp', true, [40 / 2.4, 9 / 2.4]), wallN: tex('tex/wall-n-512.webp', false, [40 / 2.4, 9 / 2.4]),
  sideC: tex('tex/wall-c-512.webp', true, [26 / 2.4, 9 / 2.4]), sideN: tex('tex/wall-n-512.webp', false, [26 / 2.4, 9 / 2.4]),
  paintC: tex('tex/paint-c-512.webp', true, [2, 2]), paintO: tex('tex/paint-orm-512.webp', false, [2, 2]),
  tableC: tex('tex/paint-c-512.webp', true, [1, 1]), tableO: tex('tex/paint-orm-512.webp', false, [1, 1]),
  wood: tex('tex/wood-c.webp', true, [2, 2])
};
T.floorN.colorSpace = T.wallN.colorSpace = T.sideN.colorSpace = THREE.NoColorSpace;

/* ── materials ── */
const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o);
const paint = (color, extra) => std(Object.assign({ color, map: T.paintC, roughnessMap: T.paintO, metalnessMap: T.paintO, roughness: 1, metalness: 1 }, extra));
const M = {
  composite: phys({ color: 0xF2F3F1, roughness: .36, clearcoat: .55, clearcoatRoughness: .22, sheen: .2, sheenColor: 0xffffff }),
  navy: phys({ color: 0x1A2B5C, roughness: .25, clearcoat: 1, clearcoatRoughness: .06 }),
  white: std({ color: 0xEDEDE8, roughness: .5 }),
  alu: phys({ color: 0xC4C9CF, metalness: 1, roughness: .3, anisotropy: lite ? 0 : .6 }),
  aluDark: std({ color: 0x8E959D, metalness: .9, roughness: .38 }),
  steel: std({ color: 0xB3B8BD, metalness: 1, roughness: .22 }),
  plate: std({ color: 0x5A5F66, metalness: .85, roughness: .4 }),
  stand: paint(0x8E949A, { metalness: .55 }),   // galvanised grey, as in the photos
  tape: phys({ map: tapeTex, roughness: .32, clearcoat: .7, clearcoatRoughness: .15 }),
  disc: std({ map: discTex, metalness: .55, roughness: .45 }),
  gen: std({ map: labelTex, metalness: .6, roughness: .35 }),
  black: std({ color: 0x1A1C1F, roughness: .55, metalness: .15 }),
  rubber: std({ color: 0x121314, roughness: .9 }),
  green: std({ color: 0x3E9B4F, roughness: .5 }),
  red: paint(0xB3261C),
  yellow: paint(0xD9A21C),
  craneSteel: paint(0x3B4148, { metalness: .6 }),
  tableTop: paint(0x4A6FA3, { map: T.tableC, roughnessMap: T.tableO, metalnessMap: T.tableO, roughness: 1.45 }),
  tableSide: paint(0x2B4878, { map: T.tableC, roughnessMap: T.tableO, metalnessMap: T.tableO, roughness: 1.4 }),
  hazard: std({ map: hazardTex, roughness: .55 }),
  floor: std({ map: T.floorC, normalMap: T.floorN, roughnessMap: T.floorO, aoMap: T.floorO, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(.8, .8) }),
  wall: std({ map: T.wallC, normalMap: T.wallN, roughness: .92 }),
  side: std({ map: T.sideC, normalMap: T.sideN, roughness: .92 }),
  ceiling: std({ color: 0x24282D, roughness: .95 }),
  nozzleBlue: paint(0x2A4F9C, { roughness: 1.45 }),
  nozzleIn: std({ color: 0xD4D7DA, roughness: .8, vertexColors: true }),   // the contraction is light grey inside, darkening deeper in   // darkening into the contraction
  nozzleOut: paint(0x454B53, { side: THREE.BackSide, roughness: 1.5 }),   // the contraction housing, grey sheet as at Delft
  honey: std({ color: 0x15171A, roughness: .9 }),
  wood: std({ map: T.wood, roughness: .82 }),
  foam: std({ color: 0x2B2F35, roughness: .95 }),
  led: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), fog: false }),
  ledHousing: std({ color: 0xC9CDD1, roughness: .4, metalness: .6 }),
  door: paint(0x6A7078),
  roller: std({ map: doorTex, roughness: .45, metalness: .35 }),
  sling: std({ color: 0x2F6FD6, roughness: .85 }),
  orange: std({ color: 0xE0631C, roughness: .6 }),
  shadow: new THREE.MeshBasicMaterial({ map: blobTex, color: 0x000000, transparent: true, opacity: .55, depthWrite: false, fog: false }),
  shadowBox: new THREE.MeshBasicMaterial({ map: boxBlobTex, color: 0x000000, transparent: true, opacity: .6, depthWrite: false, fog: false }),
  gel: phys({ color: 0xF7F8F6, roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }),   // the blades: new gelcoat, glossy
};

const mesh = (geo, mat, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; };
const cyl = (r1, r2, h, n = 32) => new THREE.CylinderGeometry(r1, r2, h, lite ? Math.max(10, n >> 1) : n);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const rbox = (x, y, z, r = .01) => new RoundedBoxGeometry(x, y, z, lite ? 2 : 3, Math.min(r, x / 2.01, y / 2.01, z / 2.01));   // bevelled: edges catch the light as real ones do
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const UP = V(0, 1, 0);
function between(geo, a, b, mat) {   // a unit-length geometry stretched from a to b
  const d = b.clone().sub(a), m = mesh(geo, mat); m.position.copy(a).addScaledVector(d, .5);
  m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); m.scale.y = d.length(); return m;
}
const tube = (a, b, r, mat, n = 12) => between(cyl(r, r, 1, n), a, b, mat);
const sq = (a, b, s, mat) => between(box(s, 1, s), a, b, mat);
function naca(chord, t, n) {   // NACA 00xx section, chord along x, quarter chord at the origin
  const pts = [], s = new THREE.Shape();
  for (let i = 0; i <= n; i++) { const b = Math.PI * i / n, x = (1 - Math.cos(b)) / 2; pts.push([x, 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4)]); }
  pts.forEach(([x, y], i) => { const X = (x - .25) * chord, Y = y * chord; i ? s.lineTo(X, Y) : s.moveTo(X, Y); });
  for (let i = pts.length - 2; i > 0; i--) { const [x, y] = pts[i]; s.lineTo((x - .25) * chord, -y * chord); }
  s.closePath(); return s;
}
function airfoil(chord, t, span, bevel = .002) {   // extruded up +y from 0 to span
  const g = new THREE.ExtrudeGeometry(naca(chord, t, lite ? 18 : 32), { depth: span, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .6, bevelSegments: 2, curveSegments: 12 });
  g.rotateX(-Math.PI / 2); return g;
}
function bolts(group, r, y, n, size = .004, mat = M.steel) { for (let i = 0; i < n; i++) { const a = TAU * i / n + .3; group.add(at(mesh(cyl(size, size, .006, 6), mat, false), Math.cos(a) * r, y, Math.sin(a) * r)); } }

/* Merge every mesh under a group into one mesh per material, in the group's own frame:
   a few draw calls per part instead of hundreds. Meshes marked userData.keep stay separate. */
function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), buckets = new Map(), done = [];
  group.traverse(o => {
    if (!o.isMesh || o.userData.keep) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    Object.keys(g.attributes).forEach(k => { if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); });
    g.clearGroups(); g.morphAttributes = {};
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = o.material.uuid + (o.castShadow ? '+' : '-');
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
    buckets.get(key).list.push(g); done.push(o);
  });
  done.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
  buckets.forEach(b => { const m = mesh(mergeGeometries(b.list, false), b.mat, b.cast, b.recv); group.add(m); b.list.forEach(g => g.dispose()); });
  return group;
}

/* ══ the hall ══ modelled on the open-jet facility at Delft: acoustic panels, tiled floor, a sectional
   roller door, linear LED lights hung from steel trusses, and the blue nozzle with its dark contraction */
const TABLE_H = .62, T0 = V(0, TABLE_H, 0);
const hall = new THREE.Group(); scene.add(hall);
function blob(x, z, w, d, o = .55, rot = 0, boxy = false, y = .003) {   // a soft contact shadow on the floor (cheap ambient occlusion)
  const m = mesh(new THREE.PlaneGeometry(w, d), boxy ? M.shadowBox : M.shadow, false, false); m.rotation.set(-Math.PI / 2, 0, rot); at(m, x, y, z);
  m.material = m.material.clone(); m.material.opacity = o; m.renderOrder = 1; m.userData.keep = true; hall.add(m); return m;
}
const LEDS = [];
{
  const fl = mesh(new THREE.PlaneGeometry(40, 26), M.floor, false, true); fl.rotation.x = -Math.PI / 2; fl.userData.keep = true; hall.add(fl);
  const back = mesh(new THREE.PlaneGeometry(40, 9), M.wall, false, true); at(back, 0, 4.5, -6.2); back.userData.keep = true; hall.add(back);
  const side = mesh(new THREE.PlaneGeometry(26, 9), M.side, false, true); side.rotation.y = Math.PI / 2; at(side, -9, 4.5, 0); side.userData.keep = true; hall.add(side);
  const ceil = mesh(new THREE.PlaneGeometry(40, 26), M.ceiling, false, false); ceil.rotation.x = Math.PI / 2; at(ceil, 0, 9, 0); hall.add(ceil);
  // a dark kick plate where the walls meet the floor, and the gloom that gathers there
  hall.add(at(mesh(box(40, .25, .03), M.black, false), 0, .125, -6.18));
  const kp = mesh(box(.03, .25, 26), M.black, false); at(kp, -8.98, .125, 0); hall.add(kp);
  blob(0, -6.05, 40, .7, .35, 0, true); blob(-8.85, 0, .7, 26, .35, 0, true);
  // the white sectional roller door and a pair of grey doors in the back wall
  hall.add(at(mesh(box(4.6, 5.2, .06), M.roller, false), 1.6, 2.6, -6.16));
  hall.add(at(mesh(box(4.9, .5, .4), M.door, false), 1.6, 5.45, -5.98));                 // the drum housing above it
  for (const x of [-.75, 3.95]) hall.add(at(mesh(box(.12, 5.2, .14), M.door, false), x, 2.6, -6.12));   // guide rails
  for (const x of [6.3, 7.42]) { hall.add(at(mesh(rbox(1.1, 2.4, .06, .01), M.door, false), x, 1.2, -6.15)); hall.add(at(mesh(box(.035, .28, .04), M.steel, false), x + (x < 7 ? .46 : -.46), 1.1, -6.1)); }
  hall.add(at(mesh(box(2.4, .08, .08), M.door, false), 6.86, 2.44, -6.14));
  // a cable tray and conduit along the back wall
  hall.add(at(mesh(box(30, .08, .3), M.aluDark, false), 2, 3.4, -6.0));
  for (const y of [3.0, 3.1]) hall.add(at(mesh(cyl(.02, .02, 30, 8).rotateZ(Math.PI / 2), M.steel, false), 2, y, -6.12));
  // roof trusses with long linear lights, as in the photos
  for (let x = -8; x <= 10; x += 3) {
    hall.add(at(mesh(box(.16, .5, 26), M.craneSteel, false, false), x, 8.6, 0));
    hall.add(at(mesh(box(.06, .06, 26), M.craneSteel, false, false), x + 1.5, 7.95, 0));
    for (const z of [-3.6, 0, 3.6]) {
      const hs = mesh(box(.14, .06, 2.6), M.ledHousing, false, false); at(hs, x + 1.5, 7.88, z); hall.add(hs);
      const l = mesh(new THREE.PlaneGeometry(.09, 2.5).rotateX(Math.PI / 2), M.led, false, false); at(l, x + 1.5, 7.846, z); l.userData.keep = true; hall.add(l); LEDS.push(l);
    }
  }
}

/* the open-jet nozzle: a blue frame round an outlet with chamfered corners, the dark contraction behind it */
const NOZ_X = -2.6, NOZ_Y = 2.25, NOZ_S = 3.0;
const noz = new THREE.Group(); hall.add(noz);
{
  const f = .45, o = NOZ_S / 2 + f / 2;
  noz.add(at(mesh(rbox(.55, f, NOZ_S + 2 * f, .03), M.nozzleBlue), NOZ_X, NOZ_Y + o, 0));
  noz.add(at(mesh(rbox(.55, f, NOZ_S + 2 * f, .03), M.nozzleBlue), NOZ_X, NOZ_Y - o, 0));
  noz.add(at(mesh(rbox(.55, NOZ_S, f, .03), M.nozzleBlue), NOZ_X, NOZ_Y, o));
  noz.add(at(mesh(rbox(.55, NOZ_S, f, .03), M.nozzleBlue), NOZ_X, NOZ_Y, -o));
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // chamfer gussets in the corners of the outlet
    const c = mesh(box(.5, .62, .62), M.nozzleBlue); c.rotation.x = Math.PI / 4; at(c, NOZ_X, NOZ_Y + sy * NOZ_S / 2, sz * NOZ_S / 2); noz.add(c);
  }
  // a flange round the lip, bolted
  for (const sy of [-1, 1]) noz.add(at(mesh(box(.06, .08, NOZ_S + .1), M.nozzleBlue), NOZ_X + .3, NOZ_Y + sy * (NOZ_S / 2 + .04), 0));
  for (const sz of [-1, 1]) noz.add(at(mesh(box(.06, NOZ_S + .1, .08), M.nozzleBlue), NOZ_X + .3, NOZ_Y, sz * (NOZ_S / 2 + .04)));
  const L = 3.4, S2 = NOZ_S * 1.8, a = NOZ_S / 2, b = S2 / 2, x0 = NOZ_X - .25, x1 = x0 - L, Y = NOZ_Y;
  const quad = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute([.9, .9, .9, .9, .9, .9, .03, .03, .03, .03, .03, .03], 3)); const q = new THREE.Group(); const inner = mesh(g, M.nozzleIn, false, true); inner.userData.keep = true; q.add(inner, mesh(g, M.nozzleOut, true, true)); return q; };
  noz.add(quad([[x0, Y + a, -a], [x0, Y + a, a], [x1, Y + b, b], [x1, Y + b, -b]]));
  noz.add(quad([[x0, Y - a, a], [x0, Y - a, -a], [x1, Y - b, -b], [x1, Y - b, b]]));
  noz.add(quad([[x0, Y + a, a], [x0, Y - a, a], [x1, Y - b, b], [x1, Y + b, b]]));
  noz.add(quad([[x0, Y - a, -a], [x0, Y + a, -a], [x1, Y + b, -b], [x1, Y - b, -b]]));
  const hc = mesh(new THREE.PlaneGeometry(S2, S2).rotateY(Math.PI / 2), M.honey, false, false); at(hc, x1, Y, 0); noz.add(hc);
  for (const z of [-1.9, 1.9]) noz.add(at(mesh(rbox(.3, NOZ_Y - NOZ_S / 2 - f, .3, .02), M.nozzleBlue), NOZ_X, (NOZ_Y - NOZ_S / 2 - f) / 2, z));
  for (let i = -6; i <= 6; i++) for (const sy of [1, -1]) noz.add(at(mesh(cyl(.014, .014, .02, 6).rotateZ(Math.PI / 2), M.plate, false), NOZ_X + .34, NOZ_Y + sy * (NOZ_S / 2 + .04), i * .24));
  for (const z of [-1.9, 1.9]) blob(NOZ_X, z, .9, .9, .6);
  blob(NOZ_X - 1.8, 0, 4.2, 6, .45, 0, true);
}

await breathe();
/* the test table and the clutter of a working hall */
{
  const W = 3.2, D = 2.5, t = new THREE.Group(); hall.add(t);
  t.add(at(mesh(rbox(W, .07, D, .01), M.tableTop), .2, TABLE_H - .035, 0));                      // the painted deck
  for (const z of [D / 2 + .018, -D / 2 - .018]) t.add(at(mesh(rbox(W + .04, .06, .036, .004), M.alu), .2, TABLE_H - .03, z));   // extrusion along the long edges
  for (const x of [.2 - W / 2 - .018, .2 + W / 2 + .018]) t.add(at(mesh(rbox(.036, .06, D, .004), M.alu), x, TABLE_H - .03, 0));
  t.add(at(mesh(box(W - .2, .12, D - .2), M.tableSide), .2, TABLE_H - .13, 0));                    // the steel frame under the deck
  for (const x of [-1.2, .2, 1.6]) for (const z of [-1.0, 1.0]) {                                     // legs on pads
    t.add(at(mesh(box(.12, TABLE_H - .19, .12), M.tableSide), x, (TABLE_H - .19) / 2 + .02, z));
    t.add(at(mesh(box(.3, .02, .3), M.plate), x, .01, z));
  }
  blob(.2, 0, W + .5, D + .5, .7, 0, true);
  const lap = new THREE.Group(); lap.add(at(mesh(rbox(.33, .015, .23, .004), M.aluDark), 0, 0, 0));
  const scr = mesh(rbox(.33, .22, .01, .004), M.aluDark); scr.rotation.x = -.35; at(scr, 0, .1, -.12); lap.add(scr);
  const disp = mesh(new THREE.PlaneGeometry(.3, .19), std({ color: 0x0E1A2C, emissive: 0x2E5A9C, emissiveIntensity: .5, roughness: .2 })); disp.rotation.x = -.35; at(disp, 0, .1, -.114); lap.add(disp);
  at(lap, 1.25, TABLE_H + .01, .75); lap.rotation.y = -.6; t.add(lap);
  t.add(at(mesh(rbox(.2, .1, .14, .01), paint(0xE0B04A)), 1.15, TABLE_H + .05, -.8));
  // the team's electrical cabinet: a plywood box on casters, painted with a turbine under a starry sky
  const cab = new THREE.Group(), front = tex('tex/cabinet-front.webp', true); front.wrapS = front.wrapT = THREE.ClampToEdgeWrapping;
  const ply = std({ map: T.wood, color: 0xF0E2C8, roughness: .7 }), blueTop = std({ color: 0x3550B8, roughness: .6, map: T.wood });
  cab.add(at(mesh(rbox(.62, .4, .44, .006), ply), 0, .26, 0));
  cab.add(at(mesh(rbox(.63, .02, .45, .005), blueTop), 0, .47, 0));
  const fp = mesh(new THREE.PlaneGeometry(.58, .36), std({ map: front, roughness: .55 }), false, true); at(fp, 0, .26, .222); cab.add(fp);
  for (const x of [-.25, .25]) for (const z of [-.17, .17]) { cab.add(at(mesh(cyl(.035, .035, .025, 16).rotateZ(Math.PI / 2), M.rubber), x, .035, z)); cab.add(at(mesh(box(.05, .02, .05), M.steel), x, .065, z)); }
  at(cab, -.55, TABLE_H, -.65); cab.rotation.y = .15; t.add(cab);
  // floor tape, ladder, tool chest, cones, cable reel, cables
  for (const z of [1.75, -1.75]) hall.add(at(mesh(box(5.2, .002, .08), M.hazard, false, true), .4, .002, z));
  hall.add(at(mesh(box(.08, .002, 3.5), M.yellow, false, true), 3.0, .002, 0));
  const lad = new THREE.Group(), lm = std({ color: 0xC4CACF, metalness: .9, roughness: .32 });
  for (const s of [-1, 1]) { lad.add(tube(V(-.25, 0, s * .22), V(0, 1.9, s * .18), .015, lm)); lad.add(tube(V(.35, 0, s * .22), V(0, 1.9, s * .18), .015, lm)); }
  for (let i = 1; i < 6; i++) { const y = i * .32; lad.add(at(mesh(box(.09, .02, .42), lm), -.25 + y / 1.9 * .25, y, 0)); }
  lad.add(at(mesh(rbox(.3, .04, .42, .006), M.red), 0, 1.9, 0)); at(lad, -4.2, 0, -4.6); lad.rotation.y = .5; hall.add(lad);
  blob(-4.15, -4.6, 1.0, .9, .5, .5);
  const tc = new THREE.Group(); tc.add(at(mesh(rbox(1.1, .95, .5, .02), M.red), 0, .55, 0));
  for (let i = 0; i < 6; i++) tc.add(at(mesh(box(1.0, .01, .01), M.steel, false), 0, .2 + i * .13, .255));
  for (const x of [-.45, .45]) for (const z of [-.18, .18]) tc.add(at(mesh(cyl(.04, .04, .05, 10).rotateX(Math.PI / 2), M.rubber), x, .04, z));
  at(tc, 2.6, 0, -5.7); hall.add(tc); blob(2.6, -5.7, 1.5, .9, .7, 0, true);
  for (const z of [1.75, -1.75]) { const c = new THREE.Group(); c.add(at(mesh(cyl(.02, .12, .45, 16), M.orange), 0, .25, 0)); c.add(at(mesh(rbox(.3, .03, .3, .006), M.black), 0, .015, 0)); at(c, 3.0, 0, z); hall.add(c); blob(3.0, z, .5, .5, .5); }
  const reel = new THREE.Group();
  for (const z of [-.12, .12]) reel.add(at(mesh(cyl(.22, .22, .04, 24).rotateX(Math.PI / 2), M.yellow), 0, .24, z));
  reel.add(at(mesh(cyl(.16, .16, .22, 24).rotateX(Math.PI / 2), M.black), 0, .24, 0)); at(reel, 1.6, 0, -2.3); hall.add(reel); blob(1.6, -2.3, .6, .5, .5);
  const cable = new THREE.CatmullRomCurve3([V(1.6, .02, -2.1), V(1.3, .012, -1.6), V(1.6, .012, -1.3), V(1.45, .012, -1.13)]);
  hall.add(mesh(new THREE.TubeGeometry(cable, 30, .009, 6), M.black, false));
}

await breathe();
/* ══ the turbine ══ heights in metres above the table top */
const H = { post: .86, mastTop: 1.18, drumTop: 1.36, armLo: 1.52, armMid: 1.84, armHi: 2.16, bladeLo: 1.50, bladeHi: 2.18, top: 2.21 };
const R = .62, CHORD = .15;   // the 2025-26 blades are wide: about two-thirds of the drum's diameter
const parts = [];
const part = (name, g, rotor = false) => { g.userData.name = name; parts.push({ name, g, rotor }); return g; };

// 1 · the stand: a Y of square steel tube on the floor, a centre post with three braces, a white mast
const stand = new THREE.Group();
{
  const s = M.stand;
  stand.add(sq(V(0, .025, 0), V(0, H.post, 0), .06, s));
  stand.add(at(mesh(box(.13, .012, .13), M.plate), 0, H.post + .006, 0));
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3 + Math.PI / 2, c = Math.cos(a), n = Math.sin(a);
    const tip = V(c * .56, .025, n * .56);
    stand.add(sq(V(0, .025, 0), tip, .045, s));
    stand.add(at(mesh(box(.09, .008, .09), M.plate), tip.x, .004, tip.z));
    stand.add(sq(V(c * .5, .05, n * .5), V(c * .03, .6, n * .03), .032, s));
    stand.add(at(mesh(box(.07, .05, .07), M.plate), c * .045, .6, n * .045));
  }
  stand.add(at(mesh(box(.09, .09, .09), M.plate), 0, .05, 0));
  stand.add(at(mesh(box(.08, .11, .05), M.black), 0, .5, .05));                  // a small junction box
  stand.add(at(mesh(box(.012, .012, .002), M.green, false), .02, .53, .076));
  // the white mast, its printed foot and a green band
  stand.add(at(mesh(cyl(.07, .075, .03, 24), M.white), 0, H.post + .027, 0));
  bolts(stand, .055, H.post + .044, 6, .005, M.black);
  stand.add(at(mesh(cyl(.034, .034, H.mastTop - H.post - .03, 24), M.white), 0, (H.post + H.mastTop) / 2 + .015, 0));
  stand.add(at(mesh(cyl(.036, .036, .022, 24), M.green), 0, H.post + .16, 0));
  const w = new THREE.CatmullRomCurve3([V(.03, H.mastTop - .02, .03), V(.05, H.post + .2, .045), V(.035, .62, .06), V(.02, .53, .07)]);
  stand.add(mesh(new THREE.TubeGeometry(w, 16, .004, 5), M.white));
}
part('Stand', bake(stand)); await breathe();

// 2 · drivetrain, as in the photo: steel base plate, generator, acetal plate, extrusions, belt, brake disc, bearing
const drive = new THREE.Group();
{
  const b = H.mastTop, t = H.drumTop;
  drive.add(at(mesh(cyl(.105, .105, .006, 48), M.plate), 0, b + .006, 0));
  bolts(drive, .085, b + .01, 6);
  drive.add(at(mesh(cyl(.052, .052, .045, 32), M.gen), 0, b + .034, 0));
  drive.add(at(mesh(cyl(.03, .03, .012, 24), M.steel), 0, b + .062, 0));
  drive.add(at(mesh(cyl(.105, .105, .008, 48), M.white), 0, b + .074, 0));     // acetal plate
  drive.add(at(mesh(cyl(.105, .105, .006, 48), M.plate), 0, t - .004, 0));      // top steel plate
  bolts(drive, .09, t + .001, 8);
  for (let i = 0; i < 4; i++) {
    const a = TAU * i / 4 + Math.PI / 4, x = Math.cos(a) * .088, z = Math.sin(a) * .088;
    const ex = mesh(box(.012, t - b - .01, .012), M.alu); at(ex, x, (b + t) / 2, z); ex.rotation.y = -a; drive.add(ex);
    for (const y of [b + .018, b + .088, t - .016]) { const br = mesh(box(.016, .016, .013), M.aluDark); at(br, x * .86, y, z * .86); br.rotation.y = -a; drive.add(br); }
  }
  const disc = mesh(cyl(.05, .05, .003, 40), M.disc); at(disc, 0, b + .12, 0); drive.add(disc);
  drive.add(at(mesh(cyl(.016, .016, .02, 20), M.white), .055, b + .1, .035));    // idler pulley
  const belt = mesh(new THREE.TorusGeometry(.04, .003, 6, 32), M.rubber); belt.rotation.x = Math.PI / 2; belt.scale.set(1.25, .7, 1); at(belt, .03, b + .1, .015); drive.add(belt);
  drive.add(at(mesh(box(.05, .012, .02), M.black), .05, b + .095, -.03));
  drive.add(at(mesh(box(.026, .014, .016), M.black), -.06, b + .14, .045));      // limit switch
  drive.add(at(mesh(box(.06, .02, .04), M.black), 0, t + .012, 0));             // bearing block
  drive.add(at(mesh(cyl(.016, .016, .025, 20), M.alu), 0, t + .03, 0));
  drive.add(at(mesh(cyl(.011, .011, t - b + .02, 16), M.steel), 0, (b + t) / 2 + .02, 0));
  const w = new THREE.CatmullRomCurve3([V(.05, b + .03, .02), V(.085, b + .01, .05), V(.06, b - .06, .05)]);
  drive.add(mesh(new THREE.TubeGeometry(w, 10, .003, 5), M.black));
}
part('Drivetrain', bake(drive)); await breathe();

// 3 · rotor frame, as built: a stainless shaft up the middle, a Y-shaped aluminium hub plate pair at each of
// three levels, and nine flat white arms with black stripes
const frame = new THREE.Group();
function yPlate(r, w) {   // three rounded lobes round a centre, like the hubs in the photos
  const sh = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3, b = a + TAU / 6, c = Math.cos, n = Math.sin;
    const p0 = [c(a - .32) * w, n(a - .32) * w], p1 = [c(a) * r, n(a) * r], p2 = [c(a + .32) * w, n(a + .32) * w], q = [c(b) * w * .62, n(b) * w * .62];
    if (i === 0) sh.moveTo(...p0); else sh.lineTo(...p0);
    sh.quadraticCurveTo(c(a - .12) * r * 1.02, n(a - .12) * r * 1.02, ...p1);
    sh.quadraticCurveTo(c(a + .12) * r * 1.02, n(a + .12) * r * 1.02, ...p2);
    sh.quadraticCurveTo(...q, c(b + TAU / 6 - .32) * w, n(b + TAU / 6 - .32) * w);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); return g;
}
{
  frame.add(at(mesh(cyl(.0125, .0125, H.top - H.drumTop + .01, 20), M.steel), 0, (H.drumTop + H.top) / 2 + .01, 0));
  const L = R - .05, g = airfoil(.072, .12, L, .0012);
  g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)); g.translate(.05, 0, 0);   // span out along x, chord flat along z
  const band = box(.009, .0102, .078), yp = yPlate(.105, .032);
  for (const y of [H.armLo, H.armMid, H.armHi]) {
    for (const dy of [.008, -.014]) frame.add(at(mesh(yp, M.alu), 0, y + dy, 0));
    frame.add(at(mesh(cyl(.02, .02, .03, 20), M.aluDark), 0, y, 0));        // shaft collar
    for (let i = 0; i < 3; i++) {
      const a = TAU * i / 3, arm = new THREE.Group(); arm.rotation.y = -a; arm.position.y = y;
      arm.add(mesh(g, M.composite));
      for (let k = 1; k <= 4; k++) { const bd = mesh(band, M.black, false); bd.rotation.y = .5; at(bd, .05 + L * k / 5, 0, 0); arm.add(bd); }   // diagonal stripes
      for (const x of [.06, .09]) arm.add(at(mesh(cyl(.004, .004, .026, 8), M.steel, false), x, 0, 0));   // bolts through the hub
      frame.add(arm);
    }
  }
  frame.add(at(mesh(cyl(.016, .016, .02, 20), M.aluDark), 0, H.top + .01, 0));
}
part('Rotor frame', bake(frame), true); await breathe();

// 4 · three blades, as built for 2025-26: two spans of white film over ribs and a spar, joined at mid-height
// by a navy band, with rounded navy caps at both ends; each arm ends in an aluminium fitting at the blade
// holder (azimuth) → pivot (the quarter chord) → blade
const filmTex = canvasTex(256, 512, (g, w, h) => {   // the covering film: faint ribs and the spar showing through
  g.fillStyle = '#EEF0F1'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += h / 9) { g.fillStyle = 'rgba(120,128,138,.16)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, y + 3, w, 2); }
  for (const x of [.28, .62]) { g.fillStyle = 'rgba(120,128,138,.12)'; g.fillRect(x * w, 0, 5, h); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .25})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); }
});
filmTex.wrapS = filmTex.wrapT = THREE.RepeatWrapping;
M.film = phys({ map: filmTex, roughness: .28, clearcoat: .8, clearcoatRoughness: .12, sheen: .3, sheenColor: 0xffffff });
const blades = [];
{
  const span = H.bladeHi - H.bladeLo, cap = .04, bt = .008, mid = .03, segs = lite ? 28 : 48;
  const sec = naca(CHORD, .18, segs);
  const half = (span - 2 * cap - mid) / 2;
  const body = new THREE.ExtrudeGeometry(sec, { depth: half, bevelEnabled: false, curveSegments: 12 }); body.rotateX(-Math.PI / 2);
  const capG = new THREE.ExtrudeGeometry(sec, { depth: cap - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: .005, bevelOffset: -.0006, bevelSegments: lite ? 3 : 5, curveSegments: 12 }); capG.rotateX(-Math.PI / 2);
  const midG = new THREE.ExtrudeGeometry(sec, { depth: mid, bevelEnabled: false, curveSegments: 12 }); midG.rotateX(-Math.PI / 2); midG.scale(1.03, 1, 1.06);
  [body, capG, midG].forEach(g => { g.deleteAttribute('normal'); g.computeVertexNormals(); });
  const uv = body.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 4, uv.getY(k) * 1.4);   // film texture across the chord and up the span
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group(), pivot = new THREE.Group(), blade = new THREE.Group();
    let y = H.bladeLo;
    blade.add(at(mesh(capG, M.navy), 0, y + bt, 0)); y += cap;
    blade.add(at(mesh(body, M.film), 0, y, 0)); y += half;
    blade.add(at(mesh(midG, M.navy), 0, y, 0)); y += mid;
    blade.add(at(mesh(body, M.film), 0, y, 0)); y += half;
    blade.add(at(mesh(capG, M.navy), 0, y + bt, 0));
    blade.rotation.y = Math.PI / 2;                       // chord along the direction of travel; thickness radial
    pivot.add(blade);
    for (const ya of [H.armLo, H.armMid, H.armHi]) pivot.add(at(mesh(rbox(.03, .024, .05, .004), M.alu), -.02, ya, -.01));   // arm fittings
    bake(pivot);
    pivot.position.x = R; holder.add(pivot);
    holder.rotation.y = -TAU * i / 3; holder.userData.pivot = pivot;
    blades.push(part('Blade ' + (i + 1), holder, true));
  }
}

// 5 · the drum over the drivetrain, as photographed: blue woven tarp on a frame, black straps round the top,
// middle and bottom and one down the side, a dark steel top plate with a ring of bolts, and the pillow-block
// bearing the shaft runs in
const tarpTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1F4FC0'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {   // the diamond weave
    const o = (y / 8) % 2 ? 4 : 0; g.fillStyle = `rgba(255,255,255,${.08 + Math.random() * .05})`;
    g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + 4, y + 4); g.lineTo(x + o, y + 8); g.lineTo(x + o - 4, y + 4); g.fill();
  }
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(0,0,30,${.05 + Math.random() * .08})`; g.fillRect(0, Math.random() * h, w, 6 + Math.random() * 20); }   // creases
}, [5, 1]);
M.tarp = phys({ map: tarpTex, roughness: .5, clearcoat: .5, clearcoatRoughness: .3 });
const cover = new THREE.Group();
{
  const h = H.drumTop - H.mastTop - .004, r = .116;
  const c = mesh(new THREE.CylinderGeometry(r, r, h, lite ? 32 : 64, 1, true), M.tarp); c.material.side = THREE.DoubleSide;
  at(c, 0, (H.mastTop + H.drumTop) / 2, 0); cover.add(c);
  for (const y of [H.mastTop + .008, (H.mastTop + H.drumTop) / 2, H.drumTop - .008]) cover.add(at(mesh(cyl(r + .003, r + .003, y === (H.mastTop + H.drumTop) / 2 ? .008 : .016, 48, 1, true), M.black), 0, y, 0));
  const strap = mesh(box(.022, h, .006), M.black); at(strap, Math.cos(.6) * (r + .002), (H.mastTop + H.drumTop) / 2, Math.sin(.6) * (r + .002)); strap.rotation.y = -.6 + Math.PI / 2; cover.add(strap);
  cover.add(at(mesh(cyl(r + .004, r + .004, .006, 64), M.plate), 0, H.drumTop + .001, 0));   // the top plate
  bolts(cover, r - .012, H.drumTop + .006, 10, .005);
  cover.add(at(mesh(rbox(.075, .03, .05, .006), M.black), 0, H.drumTop + .019, 0));          // pillow-block bearing
  cover.add(at(mesh(box(.03, .012, .002), M.red, false), 0, H.drumTop + .024, .0255));       // its label
  for (const x of [-.03, .03]) cover.add(at(mesh(cyl(.006, .006, .012, 6), M.steel, false), x, H.drumTop + .038, 0));
}
part('Cover', bake(cover)); await breathe();

/* the rotor spins round the shaft */
const rotor = new THREE.Group(); rotor.position.copy(T0); scene.add(rotor);

/* ══ staging ══ */
function pallet(x, z, w = 1.2, d = 1.0) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(at(mesh(box(w, .022, d / 7), M.wood), 0, .13, -d / 2 + d / 14 + i * d / 4.6));
  for (const zz of [-d / 2 + .05, 0, d / 2 - .05]) g.add(at(mesh(box(w, .1, .09), M.wood), 0, .06, zz));
  at(g, x, 0, z); hall.add(g); blob(x, z, w + .35, d + .35, .55, 0, true);
}
pallet(-.05, 2.9, 1.4, 1.0); pallet(1.45, 3.35, 1.4, 1.4); pallet(3.4, 2.45, 1.3, 1.1);
for (const x of [2.95, 3.85]) hall.add(at(mesh(box(.16, .12, 1.0), M.foam), x, .2, 2.45));
hall.add(at(mesh(cyl(.06, .08, .03, 16), M.black), 1.45, .155, 3.35));
const PICK = [
  { p: V(-1.75, H.post, 2.45) },
  { p: V(-.4, .14 + (H.mastTop + H.drumTop) / 2 - H.mastTop + .005, 2.9) },
  { p: V(1.45, .17 + (H.drumTop + H.top) / 2 - H.drumTop + .02, 3.35) },
  { p: V(3.4, .275, 2.15), lie: true }, { p: V(3.4, .275, 2.45), lie: true }, { p: V(3.4, .275, 2.75), lie: true },
  { p: V(.3, .14 + (H.drumTop - H.mastTop) / 2 + .005, 2.9) }
];
const GRIP = [V(0, H.post, 0), V(0, (H.mastTop + H.drumTop) / 2, 0), V(0, (H.drumTop + H.top) / 2, 0), null, null, null, V(0, (H.mastTop + H.drumTop) / 2, 0)];
const HANG = [.45, .32, .62, .58, .58, .58, .3];
const gripOf = i => GRIP[i] || V(R, (H.bladeLo + H.bladeHi) / 2, 0);
function slingEnds(i) {
  if (i === 0) return [V(.04, H.post + .01, 0), V(-.04, H.post + .01, 0)];
  if (i >= 3 && i <= 5) return [V(R, H.bladeHi + .005, 0)];   // one lifting eye on the blade's top cap, so no sling crosses an arm
  if (i === 2) return [V(0, H.top + .03, 0), ...[0, 1, 2].map(k => V(Math.cos(TAU * k / 3) * .35, H.armHi + .01, Math.sin(TAU * k / 3) * .35))];
  return [0, 1, 2, 3].map(k => V(Math.cos(TAU * k / 4 + .78) * .108, H.drumTop + .002, Math.sin(TAU * k / 4 + .78) * .108));
}

bake(hall); await breathe();   // the hall never moves: one mesh per material instead of hundreds

/* ══ the overhead crane ══ */
const RUN_Y = 6.4, RUN_Z = 5.6;
const crane = new THREE.Group(); scene.add(crane);
for (const z of [-RUN_Z, RUN_Z]) {
  crane.add(at(mesh(box(22, .35, .18), M.craneSteel, false), 1, RUN_Y, z));
  if (z < 0) for (let x = -8; x <= 10; x += 4.5) crane.add(at(mesh(box(.3, RUN_Y, .3), M.craneSteel, false), x, RUN_Y / 2, z - .25));
}
bake(crane);
const bridge = new THREE.Group(); scene.add(bridge);
{
  bridge.add(at(mesh(box(.42, .6, 2 * RUN_Z + .3), M.yellow), 0, RUN_Y + .55, 0));
  for (const z of [-RUN_Z, RUN_Z]) { bridge.add(at(mesh(box(1.6, .4, .3), M.yellow), 0, RUN_Y + .38, z)); for (const x of [-.6, .6]) bridge.add(at(mesh(cyl(.09, .09, .1, 16).rotateX(Math.PI / 2), M.black), x, RUN_Y + .25, z)); }
  for (let i = 0; i < 6; i++) bridge.add(at(mesh(cyl(.01, .01, .3, 6), M.black, false), .3, RUN_Y + .15, -3 + i * 1.2));
}
bake(bridge);
const trolley = new THREE.Group(); bridge.add(trolley);
{
  trolley.add(at(mesh(box(.9, .28, .7), M.yellow), 0, RUN_Y + 1.0, 0));
  trolley.add(at(mesh(cyl(.17, .17, .6, 24).rotateZ(Math.PI / 2), M.craneSteel), 0, RUN_Y + .72, 0));
  trolley.add(at(mesh(box(.3, .25, .3), M.craneSteel), .52, RUN_Y + .75, 0));
}
bake(trolley);
const hook = new THREE.Group(); scene.add(hook);
{
  hook.add(at(mesh(box(.16, .22, .1), M.yellow), 0, .2, 0));
  hook.add(at(mesh(cyl(.05, .05, .11, 16).rotateX(Math.PI / 2), M.craneSteel), 0, .27, 0));
  const hm = mesh(new THREE.TorusGeometry(.045, .012, 8, 24, Math.PI * 1.4), M.steel); hm.rotation.z = Math.PI * .8; at(hm, 0, .03, 0); hook.add(hm);
  hook.add(at(mesh(cyl(.012, .012, .08, 10), M.steel), 0, .1, 0));
}
bake(hook);
const ropes = [0, 1].map(() => { const r = mesh(cyl(.004, .004, 1, 6), M.craneSteel, false); scene.add(r); return r; });
const slings = new THREE.Group(); scene.add(slings);
const slingPool = Array.from({ length: 4 }, () => { const s = tube(V(0, 0, 0), V(0, 1, 0), .004, M.sling, 6); s.castShadow = false; slings.add(s); return s; });

await breathe();
/* ══ the build ══ */
/* the order a team would really put it together: nothing is ever lowered through a part already in place.
   stand → drivetrain on the mast → the drum cover, lowered over the drivetrain → the rotor frame, its shaft
   dropped into the bearing on the drum's top plate →
   the three blades, each lowered outside the arm tips and slid in to its bracket */
const STEPS = [[0], [1], [6], [2], [3, 4, 5]], ORDER = STEPS.flat();
const PARK = V(1.8, 4.2, 0), HOOK_CLEAR = 4.3;
const finalQ = i => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i >= 3 && i <= 5 ? -TAU * (i - 3) / 3 : 0, 0));
const qLie = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
const _v = V(0, 0, 0), _q = new THREE.Quaternion();
function setPart(g, grip, pos, q) { g.quaternion.copy(q); g.position.copy(pos).sub(_v.copy(grip).applyQuaternion(q)); }
const releaseAt = i => T0.clone().add(gripOf(i).clone().applyQuaternion(finalQ(i))).add(V(0, HANG[i], 0));   // where the hook lets go of part i
function hookTravel(from, to, e) {   // an empty hook: straight up, across above everything, straight down
  const up = Math.max(from.y, to.y, HOOK_CLEAR), out = V(0, 0, 0);
  if (e < .3) return out.copy(from).setY(lerp(from.y, up, sm(e / .3)));
  if (e < .7) { const k = sm((e - .3) / .4); return out.set(lerp(from.x, to.x, k), up, lerp(from.z, to.z, k)); }
  return out.copy(to).setY(lerp(up, to.y, sm((e - .7) / .3)));
}
const F = .22;   // share of each lift spent fetching: the hook travels from the last part to the next
function placeAll(u) {
  let active = -1, p = 0;
  parts.forEach(pt => { pt.state = 'wait'; });
  for (let s = 0; s < STEPS.length; s++) {
    const list = STEPS[s], f = u - s;
    list.forEach((pi, k) => { const a = (f - k / list.length) * list.length; if (a >= 1) parts[pi].state = 'done'; else if (a > 0) { parts[pi].state = 'lift'; active = pi; p = a; } });
  }
  const hookPos = PARK.clone();
  if (active < 0 && u >= STEPS.length) hookPos.copy(hookTravel(releaseAt(ORDER[ORDER.length - 1]), PARK, Math.min(1, (u - STEPS.length) / .4)));   // all in: the hook goes home
  parts.forEach((pt, i) => {
    const g = pt.g, parent = pt.state === 'done' && pt.rotor ? rotor : scene;
    if (g.parent !== parent) parent.add(g);
    const qF = finalQ(i);
    if (pt.state === 'done') { g.quaternion.copy(qF); if (parent === rotor) g.position.set(0, 0, 0); else g.position.copy(T0); return; }
    const grip = gripOf(i), pk = PICK[i];
    const dropAt = T0.clone().add(grip.clone().applyQuaternion(qF)), pickAt = pk.p, qW = pk.lie ? qLie : qF;
    if (pt.state === 'wait') { setPart(g, grip, pickAt, qW); return; }
    const appr = i >= 3 && i <= 5 ? V(1, 0, 0).applyQuaternion(qF).multiplyScalar(.35) : V(0, 0, 0);
    const above = dropAt.clone().add(appr), clear = 3.6, hang = HANG[i];
    let pos, q = qF;
    if (p < F) {
      const k = ORDER.indexOf(i), from = k > 0 ? releaseAt(ORDER[k - 1]) : PARK;
      hookPos.copy(hookTravel(from, pickAt.clone().add(V(0, hang, 0)), p / F)); pos = pickAt; q = qW;
    }
    else if (p < .42) { const e = sm((p - F) / (.42 - F)); pos = pickAt.clone().setY(pickAt.y + e * (clear - pickAt.y)); q = qW.clone().slerp(qF, e); }
    else if (p < .68) { const e = sm((p - .42) / .26); pos = V(lerp(pickAt.x, above.x, e), clear, lerp(pickAt.z, above.z, e)); }
    else if (p < .9) { const e = sm((p - .68) / .22); pos = above.clone().setY(clear + (above.y - clear) * e); }
    else { pos = above.clone().lerp(dropAt, sm((p - .9) / .1)); }
    if (p >= F) hookPos.copy(pos).add(V(0, hang, 0));
    setPart(g, grip, pos, q);
  });
  bridge.position.x = hookPos.x; trolley.position.z = hookPos.z; hook.position.copy(hookPos);
  const top = V(hookPos.x, RUN_Y + .6, hookPos.z), bot = hookPos.clone().add(V(0, .3, 0));
  ropes.forEach((r, k) => { const o = (k - .5) * .06, a = top.clone().add(V(o, 0, 0)), b = bot.clone().add(V(o, 0, 0)); r.position.copy(a).lerp(b, .5); r.scale.y = a.distanceTo(b); });
  slingPool.forEach(s => { s.visible = false; });
  if (active >= 0 && p >= F) {
    const g = parts[active].g; g.updateMatrixWorld(true);
    slingEnds(active).forEach((e, k) => {
      if (k >= slingPool.length) return;
      const w = g.localToWorld(e.clone()), a = hookPos.clone().add(V(0, .02, 0)), s = slingPool[k], d = w.clone().sub(a);
      s.visible = true; s.position.copy(a).addScaledVector(d, .5); s.quaternion.setFromUnitVectors(UP, d.clone().normalize()); s.scale.y = d.length();
    });
  }
}

/* ══ air: dust hanging in the light; once the tunnel runs, smoke from a rake upstream traces the flow
   round the rotor (as in real flow visualisation) ══ */
const smokeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { col: { value: new THREE.Color(0xEEF2F6) }, scale: { value: 400 }, op: { value: 1 } },
  vertexShader: 'attribute float size; attribute float alpha; varying float vA; uniform float scale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vA = alpha; gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 col; uniform float op; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c, c) * 4.; float a = exp(-d * 3.2) * vA * op; if (a < .004) discard; gl_FragColor = vec4(col, a); }'
});
const dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: THREE.UniformsUtils.clone(smokeMat.uniforms), vertexShader: smokeMat.vertexShader, fragmentShader: smokeMat.fragmentShader });
function cloud(n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  return g;
}
// smoke: filaments from a rake of nozzles just inside the outlet, drawn as soft ribbons that thicken and
// break up downstream, worse in the rotor's wake (a crossed pair per filament, so they read from any side)
const ribbonMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  uniforms: { col: { value: new THREE.Color(0xF4F6F8) }, time: { value: 0 }, on: { value: 0 }, op: { value: 1 } },
  vertexShader: `attribute float along; attribute float across; attribute float seed; attribute float wake; attribute vec3 side;
    uniform float time; uniform float on; varying float vA; varying float vX; varying float vS; varying float vW;
    void main(){ vA = along; vX = across; vS = seed; vW = wake;
      float w = (.01 + along * .04 + wake * .05) * (.4 + .6 * on);
      vec3 p = position + side * across * w;
      float sw = (.004 + along * .02 + wake * .07) * on;
      p.y += sin(time * 2.3 + along * 9. + seed * 6.) * sw; p.z += cos(time * 2.9 + along * 7. + seed * 4.) * sw * 1.3;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `uniform vec3 col; uniform float time; uniform float on; uniform float op; varying float vA; varying float vX; varying float vS; varying float vW;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(i), h(i + 1.), f); }
    void main(){
      float edge = 1. - smoothstep(.15, 1., abs(vX));
      float flow = vA * 26. - time * 4.2 + vS * 50.;
      float n = vn(flow) * .55 + vn(flow * 2.3 + 7.) * .3 + vn(flow * 5.1 + 3.) * .15;
      float puff = mix(.75, n * 1.25, clamp(vA * 1.6 + vW, 0., 1.));
      float fade = smoothstep(0., .04, vA) * (1. - smoothstep(.45, 1., vA)) * (1. - vW * .35);
      float a = edge * puff * fade * on * op * .34;
      if (a < .003) discard;
      gl_FragColor = vec4(col, a); }`
});
const smoke = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat); smoke.frustumCulled = false; smoke.renderOrder = 3; scene.add(smoke);
{
  const yLo = T0.y + H.bladeLo, yHi = T0.y + H.bladeHi, rows = lite ? 4 : 5, cols = lite ? 6 : 8;
  const P = [], AL = [], AC = [], SE = [], WK = [], SD = [], IDX = []; let vi = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const y = yLo - .2 + (yHi - yLo + .4) * (r + .5) / rows, z0 = -1.05 + 2.1 * (c + .5) / cols + (r % 2 ? .06 : -.06);
    const band = Math.max(0, 1 - Math.max(0, Math.max(yLo - y, y - yHi)) / .3), a2 = R * R * .5 * band, sg = z0 >= 0 ? 1 : -1, near = Math.min(1, Math.abs(z0) / .12);
    const pts = [], x0 = NOZ_X + .35, x1 = 5.4;
    for (let x = x0; x <= x1; x += .08) {
      let zz = z0 + sg * near * a2 / (Math.sqrt(x * x + z0 * z0) + .35) * Math.exp(-((x / 1.4) ** 2)) * 1.6;
      zz *= 1 + Math.max(0, x - 1) * .05; const yy = NOZ_Y + (y - NOZ_Y) * (1 + Math.max(0, x - 1) * .03);
      pts.push(V(x, yy, zz));
    }
    const seed = Math.random(), n = pts.length;
    for (const side of [V(0, 1, 0), V(0, 0, 1)]) {
      const base = vi;
      pts.forEach((q, k) => {
        const al = k / (n - 1), wk = Math.max(0, Math.min(1, (q.x - .3) / 1.2)) * band;
        for (const ac of [-1, 1]) { P.push(q.x, q.y, q.z); AL.push(al); AC.push(ac); SE.push(seed); WK.push(wk); SD.push(side.x, side.y, side.z); vi++; }
        if (k) { const i = base + (k - 1) * 2; IDX.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      });
    }
  }
  const g = smoke.geometry;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(AL, 1));
  g.setAttribute('across', new THREE.Float32BufferAttribute(AC, 1)); g.setAttribute('seed', new THREE.Float32BufferAttribute(SE, 1));
  g.setAttribute('wake', new THREE.Float32BufferAttribute(WK, 1)); g.setAttribute('side', new THREE.Float32BufferAttribute(SD, 3)); g.setIndex(IDX);
}
const NDU = lite ? 90 : 180, dust = new THREE.Points(cloud(NDU), dustMat); dust.frustumCulled = false; scene.add(dust);
const DU = Array.from({ length: NDU }, () => ({ p: V(-2 + Math.random() * 6, .3 + Math.random() * 4.2, -2.5 + Math.random() * 5), v: V((Math.random() - .5) * .03, (Math.random() - .5) * .015, (Math.random() - .5) * .03), sz: .006 + Math.random() * .01 }));
function air(dt, windOn, time) {
  smoke.visible = windOn > .01; ribbonMat.uniforms.on.value = windOn; ribbonMat.uniforms.time.value = reduceMotion ? 0 : time;
  if (!dust.visible) return;
  const dp = dust.geometry.attributes.position.array, ds = dust.geometry.attributes.size.array, da = dust.geometry.attributes.alpha.array;
  for (let i = 0; i < NDU; i++) {
    const d = DU[i];
    if (!reduceMotion) { d.p.addScaledVector(d.v, dt); d.p.x += windOn * dt * 1.6 * Math.max(0, 1 - Math.abs(d.p.y - NOZ_Y) / 1.6); }
    if (d.p.x > 4.5) d.p.x = -2; if (d.p.x < -2) d.p.x = 4.4; if (d.p.y > 4.6) d.p.y = .3; if (d.p.y < .3) d.p.y = 4.5; if (Math.abs(d.p.z) > 2.6) d.v.z *= -1;
    dp[i * 3] = d.p.x; dp[i * 3 + 1] = d.p.y; dp[i * 3 + 2] = d.p.z; ds[i] = d.sz;
    da[i] = (.35 + .3 * Math.sin(time * .7 + i)) * Math.max(0, 1 - Math.hypot(d.p.x, d.p.z) / 3.2);
  }
  dust.geometry.attributes.position.needsUpdate = dust.geometry.attributes.alpha.needsUpdate = dust.geometry.attributes.size.needsUpdate = true;
}

/* ══ light and theme: the hall's lights on (light theme) or the hall after hours, one work light on the rig (dark) ══ */
waits.push(new Promise(done => new RGBELoader().load('tex/hall-env.hdr', t => {
  t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = pmrem.fromEquirectangular(t).texture; t.dispose(); dirty = true; done();
}, undefined, () => done())));
const hemi = new THREE.HemisphereLight(0xffffff, 0x50555C, .35);
const key = new THREE.DirectionalLight(0xffffff, 2.2);   // the bank of ceiling lights over the rig, as one soft source
key.position.set(1.5, 9, 2.5); key.target.position.set(0, 1.2, 0); key.castShadow = true;
key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 3, far: 14 }); key.shadow.bias = -.0005; key.shadow.normalBias = .025; key.shadow.radius = lite ? 3 : 5;
const spot = new THREE.SpotLight(0xFFE7C4, 0, 14, .42, .75, 1.3); spot.position.set(2.2, 6.6, 3.2); spot.target.position.set(0, 1.9, 0);
spot.castShadow = !lite; spot.shadow.mapSize.set(1024, 1024); spot.shadow.radius = 4; spot.shadow.bias = -.0006;
const fill = new THREE.DirectionalLight(0xBFD2F2, .4); fill.position.set(-5, 3, 4);
scene.add(hemi, key, key.target, spot, spot.target, fill);
let dark = null, envK = 1;
function applyTheme() {
  const d = document.documentElement.getAttribute('data-theme') === 'dark';
  if (d === dark) return; dark = d;
  const bg = d ? 0x07090C : 0x6F757C;
  scene.background = new THREE.Color(bg); scene.fog.color.set(bg); scene.fog.near = d ? 8 : 14; scene.fog.far = d ? 24 : 40;
  renderer.toneMappingExposure = d ? .95 : .92;
  envK = d ? .22 : .62; scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = envK; });
  hemi.intensity = d ? .05 : .22; key.intensity = d ? .3 : 3.2; key.color.set(d ? 0xC9D6EE : 0xffffff);
  spot.intensity = d ? 95 : 0; fill.intensity = d ? .12 : .45;
  M.floor.color.set(d ? 0x5C6066 : 0x80868C); M.wall.color.set(d ? 0x3A3E44 : 0x5A5F66); M.side.color.set(d ? 0x3A3E44 : 0x5A5F66);   // Delft's walls are charcoal, its tiles dark grey
  M.ceiling.color.set(d ? 0x101215 : 0x2A2E33); M.roller.color.set(d ? 0x8F959C : 0xFFFFFF);
  LEDS.forEach((l, k) => { l.visible = !d || k % 3 === 1; }); M.led.color.setScalar(d ? 1.6 : 3);
  ribbonMat.uniforms.col.value.set(d ? 0xDDE6F2 : 0xFFFFFF); ribbonMat.uniforms.op.value = d ? .3 : .32; dust.visible = d;
  dustMat.uniforms.col.value.set(d ? 0xFFE9C8 : 0xFFFFFF); dustMat.uniforms.op.value = d ? .9 : .55;
  dustMat.blending = ribbonMat.blending = d ? THREE.AdditiveBlending : THREE.NormalBlending; dustMat.needsUpdate = ribbonMat.needsUpdate = true;
  dirty = shadowDirty = true;
}

/* ══ camera: one shot per station; side-panel screens and phone-style screens have their own ══
   off: shifts the turbine sideways so it sits beside the text panel (+ right, − left)        */
const SHOT = {
  side: [
    { p: V(5.4, 2.35, 4.9), t: V(-.4, 1.75, .6), f: 40, off: .2 },          // welcome: the hall, the nozzle, the parts on pallets
    { p: V(3.2, 2.2, 3.5), t: V(0, 1.85, .2), f: 38, off: .17 },            // experience: stand and drivetrain going in
    { p: V(-1.0, 2.25, 1.2), t: V(0, 2.02, 0), f: 36, off: -.2 },           // projects: close on the drum and its bearing
    { p: V(1.7, .95, 2.1), t: V(-.15, 2.35, -.1), f: 50, off: .17 },        // story: low, the blades against the nozzle
    { p: V(-3.1, 2.6, 3.5), t: V(.3, 2.25, 0), f: 40, off: -.17 },          // resume: the finished turbine
    { p: V(4.4, 2.0, 3.4), t: V(-.7, 2.1, -.3), f: 38, off: .16 }           // contact: wind on, smoke round the rotor
  ],
  sheet: [
    { p: V(5.6, 2.7, 5.6), t: V(-.5, 1.85, .4), f: 52 },
    { p: V(3.3, 2.4, 3.8), t: V(0, 2.1, .2), f: 50 },
    { p: V(-1.15, 2.35, 1.35), t: V(0, 2.12, 0), f: 48 },
    { p: V(1.5, .95, 1.9), t: V(-.15, 2.4, -.1), f: 60 },
    { p: V(-2.9, 2.5, 3.4), t: V(.3, 2.3, 0), f: 52 },
    { p: V(3.7, 2.1, 3.0), t: V(-.6, 2.15, -.3), f: 54 }
  ]
};
const STATION_U = [0, 1.86, 3.0, 4.0, 5.0, 6];
const NS = STATION_U.length - 1;
let CW = 0, CH = 0;
function size() {   // the canvas's own box (set in index.html); it doesn't change when a phone's toolbar slides in or out
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === CW && h === CH)) return;
  CW = w; CH = h; renderer.setSize(CW, CH, false); dirty = true;
  if (!first) draw();   // resizing clears the picture: put it back before the browser paints
}

/* ══ the loop: draws only when the scroll position, the theme or the size has changed, or while the wind is on ══ */
let liveKmh = 12;
if (window.__wx) window.__wx.on(d => { if (d && d.speed != null) liveKmh = d.speed; });
const _ct = V(0, 0, 0);
function draw() {
  // camera between this station's shot and the next
  const i = Math.min(NS - 1, Math.floor(sShown)), f = sm(sShown - i);
  const L = Hm.sheet ? SHOT.sheet : SHOT.side, a = Hm.fixCam || L[i], b = Hm.fixCam || L[i + 1];   // fixCam: a test view
  camera.position.lerpVectors(a.p, b.p, f); _ct.lerpVectors(a.t, b.t, f);
  camera.fov = lerp(a.f, b.f, f); camera.aspect = CW / CH;
  if (!Hm.sheet && camera.aspect < 1.3) camera.fov *= 1.3 / camera.aspect;   // keep the subject in frame on tall screens
  camera.lookAt(_ct);
  camera.setViewOffset(CW, CH, Hm.sheet ? 0 : -lerp(a.off || 0, b.off || 0, f) * CW, 0, CW, CH);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera); dirty = false;
}
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (document.hidden || document.body.classList.contains('past-end')) return;
  // the scene keeps up with the page: it settles within a tenth of a second or so of the scroll stopping
  const s = Math.max(0, Math.min(NS, Hm.s || 0)), sPrev = sShown;
  sShown += (s - sShown) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 24)); if (Math.abs(s - sShown) < 1e-3) sShown = s;
  const i = Math.min(NS - 1, Math.floor(sShown)), uPrev = uShown, scrolling = sShown !== sPrev;
  uShown = lerp(STATION_U[i], STATION_U[i + 1], sShown - i);
  // rotor: still until the wind is on, then at Toronto's live wind speed
  const windOn = sm((uShown - 5.4) / .5), spinT = reduceMotion ? 0 : windOn * Math.max(.6, Math.min(3, .5 + liveKmh * .07));
  spinV += (spinT - spinV) * (1 - Math.exp(-dt * 1.5)); if (spinT === 0 && spinV < 1e-3) spinV = 0;
  if (!scrolling && !dirty && !shadowDirty && !spinV) return;   // nothing has changed: draw nothing
  frameN++;
  if (lite && !scrolling && !dirty && frameN % 2) { spin += spinV * dt; t += dt; return; }   // the turning rotor alone runs at half rate on phones and weak graphics
  spin += spinV * dt; rotor.rotation.y = -spin; t += dt;
  air(dt, windOn, t);
  if (uShown !== uPrev) { placeAll(Math.min(uShown, 5.999)); shadowDirty = true; }
  // shadows follow every frame on strong hardware, every third while moving on weak, and always once things rest
  const spinning = spinV > 0;
  if ((shadowDirty && (!lite || !scrolling || frameN % 3 === 0)) || (spinning && frameN % (lite ? 6 : 2) === 0)) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  draw();
  // a simple governor: lower the resolution if frames run long
  if (!noGov) {
    if (dt > .03 && dpr > .75) { if (++slowFrames > 30) { dpr = Math.max(.75, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(CW, CH, false); draw(); slowFrames = 0; } }
    else slowFrames = Math.max(0, slowFrames - 1);
  }
}

/* ══ getting ready ══ behind the cover (or the still picture): textures in, shaders compiled, everything sent
   to the graphics card once, so the first scroll has nothing left to prepare */
S.buildProgress = .7; await breathe();
await Promise.race([Promise.all(waits), new Promise(r => setTimeout(r, 8000))]);
size(); applyTheme(); placeAll(0); S.buildProgress = .85; await breathe();
if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
for (const p of waits) { const x = await Promise.race([p, null]); if (x && x.isTexture) { renderer.initTexture(x); } }
await breathe();
{
  const culled = []; scene.traverse(o => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);   // into a single pixel: this pass is only for the upload
  renderer.shadowMap.needsUpdate = true; draw(); renderer.setScissorTest(false); culled.forEach(o => { o.frustumCulled = true; });
}
await breathe();
sShown = Math.max(0, Math.min(NS, Hm.s || 0)); { const i = Math.min(NS - 1, Math.floor(sShown)); uShown = lerp(STATION_U[i], STATION_U[i + 1], sShown - i); }
placeAll(Math.min(uShown, 5.999)); renderer.shadowMap.needsUpdate = true; shadowDirty = false; draw();
first = false; canvas.classList.add('on'); S.has3d = true; S.buildProgress = 1;
new ResizeObserver(size).observe(canvas);
addEventListener('cl-themechange', applyTheme);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.classList.remove('on'); });      // the still picture shows until the graphics card is back
canvas.addEventListener('webglcontextrestored', () => { dirty = shadowDirty = true; canvas.classList.add('on'); });
last = performance.now(); requestAnimationFrame(tick);
Hm.debug = { renderer, scene, camera, tier, parts, placeAll, blades, get frames() { return frameN; }, info: () => renderer.info };
