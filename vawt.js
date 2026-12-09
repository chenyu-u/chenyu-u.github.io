/* ═══════════════════════════════════════════════════════════════════
   vawt.js · the 3D scene behind the home page (index.html)

   The University of Toronto Wind Turbine Design Team's vertical-axis turbine, modelled at real
   scale (metres) from photos of the 2026 turbine at Delft: a square-tube steel stand, a white mast,
   the blue-taped drivetrain drum (steel and acetal plates on aluminium extrusions, generator,
   belt drive, brake disc), a white centre column with three levels of banded arms, and three
   straight NACA 0018 blades with navy ends. It stands on a test table in front of an open-jet
   wind tunnel and is put together by an overhead crane as the visitor scrolls:
     0 parts on pallets · 1 stand · 2 drivetrain · 3 rotor frame · 4 three blades · 5 cover · 6 wind on
   "New": the 2026 to 2027 active pitch system, a swashplate that tilts each blade through every turn.

   index.html sets window.__home.s (0…6, the station, fractional while scrolling between them),
   window.__home.pitch ({ on, amp }) and window.__home.sheet (phone-style layout). x runs downstream.
═══════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const Hm = window.__home = window.__home || {}, S = window.__story || (window.__story = {});
Hm.pitch = Hm.pitch || { on: true, amp: 10 };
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

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite || phone, powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('no3d'); S.has3d = true; throw e; }
let DPR_MAX = Math.min(devicePixelRatio || 1, phone ? 2 : lite ? 1.5 : 2), dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = !phone;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.fog = new THREE.Fog(0, 10, 30);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .05, 60);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, lerp = THREE.MathUtils.lerp;

/* ── textures drawn in a canvas (regenerated for each theme) ── */
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
function speckle(g, w, h, base, amp, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (Math.random() - .5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}
const TEX = {
  floor: d => canvasTex(512, 512, (g, w, h) => {
    speckle(g, w, h, d ? '#22272E' : '#9BA1A8', .1, 9000);
    g.strokeStyle = d ? 'rgba(0,0,0,.55)' : 'rgba(40,44,50,.4)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
  }, [12, 8]),
  wall: d => canvasTex(256, 256, (g, w, h) => {
    speckle(g, w, h, d ? '#262C34' : '#A9B0B8', .07, 2500);
    g.strokeStyle = d ? 'rgba(0,0,0,.3)' : 'rgba(60,64,70,.2)'; g.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
  }, [14, 4]),
  honey: d => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = d ? '#1B2027' : '#9AA1A9'; g.fillRect(0, 0, w, h); g.strokeStyle = d ? '#0E1116' : '#7D848C'; g.lineWidth = 2;
    for (let y = 0; y < h + 16; y += 14) for (let x = 0; x < w + 16; x += 16) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k, X = x + ((y / 14) % 2) * 8 + Math.cos(a) * 8, Y = y + Math.sin(a) * 8; k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); g.stroke(); }
  }, [4, 4])
};
const hazardTex = canvasTex(256, 32, (g, w, h) => {
  g.fillStyle = '#E8B21A'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414';
  for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
}, [10, 1]);
const woodTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#B48A5A'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(90,60,30,${Math.random() * .25})`; g.fillRect(0, y, w, 1 + Math.random() * 2); }
});
const tapeTex = canvasTex(64, 256, (g, w, h) => {   // the drum is wrapped in blue tape: bands of slightly different blue
  for (let y = 0; y < h; y += 12) { const l = 34 + Math.random() * 8; g.fillStyle = `hsl(222,68%,${l}%)`; g.fillRect(0, y, w, 13); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y + 11, w, 1); }
}, [6, 1]);
const discTex = canvasTex(128, 128, (g, w, h) => {   // perforated black brake disc
  g.fillStyle = '#16181B'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3A3F45'; for (let r of [38, 50]) for (let i = 0; i < 18; i++) { const a = TAU * (i + (r === 50 ? .5 : 0)) / 18; g.beginPath(); g.arc(64 + Math.cos(a) * r * .9, 64 + Math.sin(a) * r * .9, 3.2, 0, TAU); g.fill(); }
});
const labelTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#D9DCDF'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8EAEC'; g.fillRect(20, 10, 120, 44); g.fillStyle = '#3B4048'; g.font = 'bold 13px Arial'; g.fillText('GENERATOR', 28, 30); g.font = '10px Arial'; g.fillText('3 PHASE  24 V', 28, 46); });

/* ── materials ── */
const std = o => new THREE.MeshStandardMaterial(o);
const M = {
  composite: new THREE.MeshPhysicalMaterial({ color: 0xF1F3F5, roughness: .34, clearcoat: .45, clearcoatRoughness: .3 }),
  navy: new THREE.MeshPhysicalMaterial({ color: 0x1B2A55, roughness: .4, clearcoat: .4 }),
  white: std({ color: 0xF2F2EE, roughness: .55 }),
  alu: std({ color: 0xC9CED4, metalness: .92, roughness: .32 }),
  aluDark: std({ color: 0x8E959D, metalness: .85, roughness: .42 }),
  steel: std({ color: 0xA7ADB3, metalness: .95, roughness: .25 }),
  plate: std({ color: 0x53585F, metalness: .75, roughness: .45 }),
  stand: std({ color: 0x77726B, metalness: .65, roughness: .55 }),
  tape: new THREE.MeshPhysicalMaterial({ map: tapeTex, roughness: .35, clearcoat: .6, clearcoatRoughness: .2 }),
  disc: std({ map: discTex, metalness: .5, roughness: .5 }),
  gen: std({ map: labelTex, metalness: .6, roughness: .35 }),
  black: std({ color: 0x1A1C1F, roughness: .6, metalness: .2 }),
  rubber: std({ color: 0x121314, roughness: .9 }),
  green: std({ color: 0x3E9B4F, roughness: .5 }),
  red: std({ color: 0xC0392B, roughness: .5 }),
  yellow: std({ color: 0xE3A912, roughness: .45, metalness: .15 }),
  craneSteel: std({ color: 0x3B4148, roughness: .55, metalness: .6 }),
  tableTop: std({ color: 0x3C66A8, roughness: .62, metalness: .15 }),
  tableSide: std({ color: 0x23488A, roughness: .6, metalness: .2 }),
  hazard: std({ map: hazardTex, roughness: .6 }),
  floor: std({ roughness: .55, metalness: .05 }),
  wall: std({ roughness: .9 }),
  nozzleBlue: std({ color: 0x1F4596, roughness: .55, metalness: .3 }),
  nozzleIn: std({ color: 0x9AA3AD, roughness: .7 }),
  housing: std({ color: 0x2C333C, roughness: .7, metalness: .2, side: THREE.BackSide }),
  honey: std({ roughness: .9 }),
  wood: std({ map: woodTex, roughness: .85 }),
  foam: std({ color: 0x2B2F35, roughness: .95 }),
  led: new THREE.MeshBasicMaterial({ color: 0xCFE0FF }),
  door: std({ color: 0x59606A, roughness: .6, metalness: .3 }),
  sling: std({ color: 0x2F6FD6, roughness: .8 }),
  orange: std({ color: 0xF06A1D, roughness: .6 }),
  fresh: new THREE.MeshStandardMaterial({ color: 0x3D8BFF, roughness: .35, metalness: .4, emissive: 0x1D5BD8, emissiveIntensity: .35 })   // the new pitch parts
};

const mesh = (geo, mat, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; };
const cyl = (r1, r2, h, n = 32) => new THREE.CylinderGeometry(r1, r2, h, lite ? Math.max(10, n >> 1) : n);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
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

/* ══ the hall ══ */
const TABLE_H = .62, T0 = V(0, TABLE_H, 0);
const hall = new THREE.Group(); scene.add(hall);
{
  const fl = mesh(new THREE.PlaneGeometry(40, 26), M.floor, false, true); fl.rotation.x = -Math.PI / 2; hall.add(fl);
  hall.add(at(mesh(new THREE.PlaneGeometry(40, 9), M.wall, false, true), 0, 4.5, -6.2));
  const side = mesh(new THREE.PlaneGeometry(26, 9), M.wall, false, true); side.rotation.y = Math.PI / 2; at(side, -9, 4.5, 0); hall.add(side);
  // grey double doors in the back wall
  for (const x of [5.6, 6.75]) { hall.add(at(mesh(box(1.1, 2.6, .06), M.door, false), x, 1.3, -6.17)); hall.add(at(mesh(box(.04, .3, .04), M.aluDark, false), x + (x < 6 ? .45 : -.45), 1.15, -6.12)); }
  hall.add(at(mesh(box(2.4, .08, .08), M.aluDark, false), 6.17, 2.64, -6.15));
  // roof beams and light strips
  for (let x = -8; x <= 10; x += 3) {
    hall.add(at(mesh(box(.18, .45, 16), M.craneSteel, false, false), x, 8.2, 0));
    for (const z of [-2.2, 2.2]) hall.add(at(mesh(box(.12, .04, 3.2), M.led, false, false), x + 1.5, 7.9, z));
  }
}

/* the open-jet nozzle: a blue frame round an outlet with chamfered corners, the contraction behind it */
const NOZ_X = -2.6, NOZ_Y = 2.25, NOZ_S = 3.0;
const noz = new THREE.Group(); hall.add(noz);
{
  const f = .45, o = NOZ_S / 2 + f / 2;
  noz.add(at(mesh(box(.5, f, NOZ_S + 2 * f), M.nozzleBlue), NOZ_X, NOZ_Y + o, 0));
  noz.add(at(mesh(box(.5, f, NOZ_S + 2 * f), M.nozzleBlue), NOZ_X, NOZ_Y - o, 0));
  noz.add(at(mesh(box(.5, NOZ_S, f), M.nozzleBlue), NOZ_X, NOZ_Y, o));
  noz.add(at(mesh(box(.5, NOZ_S, f), M.nozzleBlue), NOZ_X, NOZ_Y, -o));
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // chamfer gussets in the corners of the outlet
    const c = mesh(box(.5, .62, .62), M.nozzleBlue); c.rotation.x = Math.PI / 4; at(c, NOZ_X, NOZ_Y + sy * NOZ_S / 2, sz * NOZ_S / 2); noz.add(c);
  }
  const L = 3.2, S2 = NOZ_S * 1.8, a = NOZ_S / 2, b = S2 / 2, x0 = NOZ_X - .25, x1 = x0 - L, Y = NOZ_Y;
  const quad = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const q = new THREE.Group(); q.add(mesh(g, M.nozzleIn, false, true), mesh(g, M.housing, true, true)); return q; };
  noz.add(quad([[x0, Y + a, -a], [x0, Y + a, a], [x1, Y + b, b], [x1, Y + b, -b]]));
  noz.add(quad([[x0, Y - a, a], [x0, Y - a, -a], [x1, Y - b, -b], [x1, Y - b, b]]));
  noz.add(quad([[x0, Y + a, a], [x0, Y - a, a], [x1, Y - b, b], [x1, Y + b, b]]));
  noz.add(quad([[x0, Y - a, -a], [x0, Y + a, -a], [x1, Y + b, -b], [x1, Y - b, -b]]));
  const hc = mesh(new THREE.PlaneGeometry(S2, S2).rotateY(Math.PI / 2), M.honey, false, false); at(hc, x1, Y, 0); hc.userData.keep = true; noz.add(hc);
  for (const z of [-1.9, 1.9]) noz.add(at(mesh(box(.3, NOZ_Y - NOZ_S / 2 - f, .3), M.nozzleBlue), NOZ_X, (NOZ_Y - NOZ_S / 2 - f) / 2, z));
  for (let i = -6; i <= 6; i++) for (const sy of [1, -1]) noz.add(at(mesh(cyl(.016, .016, .02, 6).rotateZ(Math.PI / 2), M.steel, false), NOZ_X + .26, NOZ_Y + sy * (NOZ_S / 2 + .22), i * .28));
}

/* the test table and the clutter of a working hall */
{
  const W = 2.8, D = 2.2, t = new THREE.Group(); hall.add(t);
  t.add(at(mesh(box(W, .06, D), M.tableTop), .2, TABLE_H - .03, 0));
  t.add(at(mesh(box(W - .1, TABLE_H - .06, D - .1), M.tableSide), .2, (TABLE_H - .06) / 2, 0));
  for (const z of [D / 2 + .005, -D / 2 - .005]) t.add(at(mesh(box(W + .01, .05, .01), M.hazard, false), .2, TABLE_H - .035, z));
  t.add(at(mesh(box(W + .02, .03, .05), M.alu), .2, TABLE_H - .015, D / 2 + .03));   // aluminium edge rail
  const lap = new THREE.Group(); lap.add(at(mesh(box(.33, .015, .23), M.aluDark), 0, 0, 0));
  const scr = mesh(box(.33, .22, .01), M.aluDark); scr.rotation.x = -.35; at(scr, 0, .1, -.12); lap.add(scr);
  at(lap, 1.25, TABLE_H + .01, .75); lap.rotation.y = -.6; t.add(lap);
  t.add(at(mesh(box(.2, .1, .14), std({ color: 0xE9B44C, roughness: .6 })), 1.15, TABLE_H + .05, -.8));
  // wooden crate with a painted lid, as on the team's table at Delft
  const cr = new THREE.Group(); cr.add(at(mesh(box(.5, .3, .36), M.wood), 0, .15, 0));
  const lid = mesh(box(.5, .02, .38), std({ color: 0x2E5CA6, roughness: .7 })); lid.rotation.z = .5; at(lid, -.3, .34, 0); cr.add(lid);
  at(cr, -.7, TABLE_H, .7); cr.rotation.y = .4; t.add(cr);
  // pitot-static probe on its own stand, upstream of the turbine
  const pt = new THREE.Group();
  pt.add(tube(V(0, 0, 0), V(0, 1.55, 0), .011, M.black)); pt.add(tube(V(0, 1.55, 0), V(-.25, 1.55, 0), .005, M.steel));
  for (let i = 0; i < 3; i++) { const a = TAU * i / 3; pt.add(tube(V(0, .5, 0), V(Math.cos(a) * .3, .01, Math.sin(a) * .3), .007, M.black)); }
  at(pt, -1.0, TABLE_H, -.8); t.add(pt);
  // floor markings, ladder, tool chest, cones, cable reel
  const paint = std({ color: 0xD9A417, roughness: .7 });
  for (const z of [1.75, -1.75]) hall.add(at(mesh(box(5.2, .004, .09), paint, false, true), .4, .002, z));
  hall.add(at(mesh(box(.09, .004, 3.5), paint, false, true), 3.0, .002, 0));
  const lad = new THREE.Group(), lm = std({ color: 0xC4CACF, metalness: .8, roughness: .35 });
  for (const s of [-1, 1]) { lad.add(tube(V(-.25, 0, s * .22), V(0, 1.9, s * .18), .015, lm)); lad.add(tube(V(.35, 0, s * .22), V(0, 1.9, s * .18), .015, lm)); }
  for (let i = 1; i < 6; i++) { const y = i * .32; lad.add(at(mesh(box(.09, .02, .42), lm), -.25 + y / 1.9 * .25, y, 0)); }
  lad.add(at(mesh(box(.3, .04, .42), M.red), 0, 1.9, 0)); at(lad, -4.2, 0, -4.6); lad.rotation.y = .5; hall.add(lad);
  const tc = new THREE.Group(); tc.add(at(mesh(box(1.1, .95, .5), std({ color: 0xB0281E, roughness: .45, metalness: .3 })), 0, .55, 0));
  for (let i = 0; i < 6; i++) tc.add(at(mesh(box(1.0, .01, .01), M.steel, false), 0, .2 + i * .13, .255));
  at(tc, 2.6, 0, -5.8); hall.add(tc);
  for (const z of [1.75, -1.75]) { const c = new THREE.Group(); c.add(at(mesh(cyl(.02, .12, .45, 16), M.orange), 0, .25, 0)); c.add(at(mesh(box(.3, .03, .3), M.black), 0, .015, 0)); at(c, 3.0, 0, z); hall.add(c); }
  const reel = new THREE.Group();
  for (const z of [-.12, .12]) reel.add(at(mesh(cyl(.22, .22, .04, 24).rotateX(Math.PI / 2), M.yellow), 0, .24, z));
  reel.add(at(mesh(cyl(.16, .16, .22, 24).rotateX(Math.PI / 2), M.black), 0, .24, 0)); at(reel, 1.6, 0, -2.3); hall.add(reel);
}

/* ══ the turbine ══ heights in metres above the table top */
const H = { post: .86, mastTop: 1.18, drumTop: 1.36, swash: 1.43, armLo: 1.52, armMid: 1.84, armHi: 2.16, bladeLo: 1.50, bladeHi: 2.18, top: 2.21 };
const R = .62, CHORD = .10;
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
part('Stand', bake(stand));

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
part('Drivetrain', bake(drive));

// 3 · rotor frame: shaft, the white centre column, aluminium hub plates and nine banded arms
const frame = new THREE.Group();
{
  frame.add(at(mesh(cyl(.012, .012, H.armLo - H.drumTop, 16), M.steel), 0, (H.drumTop + H.armLo) / 2 + .02, 0));
  frame.add(at(mesh(box(.07, H.top - H.armLo + .03, .07), M.white), 0, (H.armLo + H.top) / 2 - .015, 0));
  const L = R - .05, g = airfoil(.072, .15, L, .0015);
  g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)); g.translate(.04, 0, 0);   // span out along x, chord flat along z
  const band = box(.008, .0122, .078);
  for (const y of [H.armLo, H.armMid, H.armHi]) {
    const pl = mesh(box(.12, .008, .12), M.alu); at(pl, 0, y + .012, 0); pl.rotation.y = .1; frame.add(pl);
    frame.add(at(mesh(box(.12, .008, .12), M.alu), 0, y - .012, 0));
    for (let i = 0; i < 3; i++) {
      const a = TAU * i / 3, arm = new THREE.Group(); arm.rotation.y = -a; arm.position.y = y;
      arm.add(mesh(g, M.composite));
      for (let k = 1; k <= 4; k++) arm.add(at(mesh(band, M.black, false), .04 + L * k / 5, 0, 0));
      arm.add(at(mesh(box(.04, .03, .05), M.alu), R - .02, 0, 0));
      frame.add(arm);
    }
  }
  frame.add(at(mesh(cyl(.03, .02, .03, 20), M.aluDark), 0, H.top + .01, 0));
}
part('Rotor frame', bake(frame), true);

// 4 · three blades. holder (azimuth) → pivot (pitch axis at the quarter chord) → blade
const blades = [];
{
  const span = H.bladeHi - H.bladeLo, tip = .045;
  const gW = airfoil(CHORD, .18, span - 2 * tip, .002), gN = airfoil(CHORD, .18, tip, .002);
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group(), pivot = new THREE.Group(), blade = new THREE.Group();
    blade.add(at(mesh(gN, M.navy), 0, H.bladeLo, 0));
    blade.add(at(mesh(gW, M.composite), 0, H.bladeLo + tip, 0));
    blade.add(at(mesh(gN, M.navy), 0, H.bladeHi - tip, 0));
    blade.rotation.y = Math.PI / 2;                       // chord along the direction of travel
    bake(blade);
    const horn = at(mesh(box(.012, .008, .05), M.fresh, false), -.012, H.bladeLo + .01, -.03); horn.userData.keep = true; pivot.add(horn);
    pivot.add(blade); pivot.position.x = R; holder.add(pivot);
    holder.rotation.y = -TAU * i / 3; holder.userData.pivot = pivot; holder.userData.horn = horn;
    blades.push(part('Blade ' + (i + 1), holder, true));
  }
}

// 5 · the blue-taped drum over the drivetrain
const cover = new THREE.Group();
{
  const c = mesh(new THREE.CylinderGeometry(.113, .113, H.drumTop - H.mastTop - .004, lite ? 24 : 48, 1, true), M.tape); c.material.side = THREE.DoubleSide;
  at(c, 0, (H.mastTop + H.drumTop) / 2, 0); cover.add(c);
  for (const y of [H.mastTop + .003, H.drumTop - .003]) cover.add(at(mesh(new THREE.TorusGeometry(.113, .003, 6, 40).rotateX(Math.PI / 2), M.tape), 0, y, 0));
}
part('Cover', bake(cover));

/* the new active pitch system: actuators and a fixed lower ring (on the drum), a rotating upper
   ring, and a push rod from the upper ring to each blade's pitch horn */
const swash = new THREE.Group(), swashRing = new THREE.Group(), swashTop = new THREE.Group(), rods = [];
{
  for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + Math.PI / 6; swash.add(at(mesh(cyl(.007, .007, H.swash - H.drumTop - .01, 10), M.fresh), Math.cos(a) * .07, (H.drumTop + H.swash) / 2, Math.sin(a) * .07)); }
  swashRing.add(mesh(new THREE.TorusGeometry(.075, .007, 8, 40).rotateX(Math.PI / 2), M.fresh));
  swashRing.add(mesh(cyl(.075, .075, .006, 32), M.alu));
  swashRing.position.y = H.swash; swash.add(swashRing);
  swashTop.add(mesh(new THREE.TorusGeometry(.082, .005, 8, 40).rotateX(Math.PI / 2), M.alu));
  swashTop.position.y = H.swash + .012;
  for (let i = 0; i < 3; i++) { const r = tube(V(0, 0, 0), V(0, 1, 0), .0035, M.fresh, 8); r.userData.keep = true; rods.push(r); scene.add(r); }
  swash.position.copy(T0); scene.add(swash);
}

/* the rotor spins round the shaft */
const rotor = new THREE.Group(); rotor.position.copy(T0); scene.add(rotor);
rotor.add(swashTop);

/* ══ staging ══ */
function pallet(x, z, w = 1.2, d = 1.0) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(at(mesh(box(w, .022, d / 7), M.wood), 0, .13, -d / 2 + d / 14 + i * d / 4.6));
  for (const zz of [-d / 2 + .05, 0, d / 2 - .05]) g.add(at(mesh(box(w, .1, .09), M.wood), 0, .06, zz));
  at(g, x, 0, z); hall.add(g);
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
  if (i >= 3 && i <= 5) return [V(R, H.bladeHi - .03, 0), V(R, H.bladeLo + .25, 0)];
  if (i === 2) return [V(0, H.top + .03, 0), ...[0, 1, 2].map(k => V(Math.cos(TAU * k / 3) * .35, H.armHi + .01, Math.sin(TAU * k / 3) * .35))];
  return [0, 1, 2, 3].map(k => V(Math.cos(TAU * k / 4 + .78) * .09, H.drumTop + .005, Math.sin(TAU * k / 4 + .78) * .09));
}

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

/* ══ the build ══ */
const STEPS = [[0], [1], [2], [3, 4, 5], [6]];
const PARK = V(1.8, 4.2, 0);
const finalQ = i => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i >= 3 && i <= 5 ? -TAU * (i - 3) / 3 : 0, 0));
const qLie = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
const _v = V(0, 0, 0), _q = new THREE.Quaternion();
function setPart(g, grip, pos, q) { g.quaternion.copy(q); g.position.copy(pos).sub(_v.copy(grip).applyQuaternion(q)); }
function placeAll(u) {
  let active = -1, p = 0;
  parts.forEach(pt => { pt.state = 'wait'; });
  for (let s = 0; s < STEPS.length; s++) {
    const list = STEPS[s], f = u - s;
    list.forEach((pi, k) => { const a = (f - k / list.length) * list.length; if (a >= 1) parts[pi].state = 'done'; else if (a > 0) { parts[pi].state = 'lift'; active = pi; p = a; } });
  }
  const hookPos = PARK.clone();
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
    if (p < .16) { hookPos.lerpVectors(PARK, pickAt.clone().add(V(0, hang, 0)), sm(p / .16)); pos = pickAt; q = qW; }
    else if (p < .4) { const e = sm((p - .16) / .24); pos = pickAt.clone().setY(pickAt.y + e * (clear - pickAt.y)); q = qW.clone().slerp(qF, e); }
    else if (p < .68) { const e = sm((p - .4) / .28); pos = V(lerp(pickAt.x, above.x, e), clear, lerp(pickAt.z, above.z, e)); }
    else if (p < .9) { const e = sm((p - .68) / .22); pos = above.clone().setY(clear + (above.y - clear) * e); }
    else { pos = above.clone().lerp(dropAt, sm((p - .9) / .1)); }
    if (p >= .16) hookPos.copy(pos).add(V(0, hang, 0));
    setPart(g, grip, pos, q);
  });
  bridge.position.x = hookPos.x; trolley.position.z = hookPos.z; hook.position.copy(hookPos);
  const top = V(hookPos.x, RUN_Y + .6, hookPos.z), bot = hookPos.clone().add(V(0, .3, 0));
  ropes.forEach((r, k) => { const o = (k - .5) * .06, a = top.clone().add(V(o, 0, 0)), b = bot.clone().add(V(o, 0, 0)); r.position.copy(a).lerp(b, .5); r.scale.y = a.distanceTo(b); });
  slingPool.forEach(s => { s.visible = false; });
  if (active >= 0 && p >= .16) {
    const g = parts[active].g; g.updateMatrixWorld(true);
    slingEnds(active).forEach((e, k) => {
      if (k >= slingPool.length) return;
      const w = g.localToWorld(e.clone()), a = hookPos.clone().add(V(0, .02, 0)), s = slingPool[k], d = w.clone().sub(a);
      s.visible = true; s.position.copy(a).addScaledVector(d, .5); s.quaternion.setFromUnitVectors(UP, d.clone().normalize()); s.scale.y = d.length();
    });
  }
}

/* ══ wind: streamlines from the nozzle, parting round the rotor, with pulses riding them ══ */
const windMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { col: { value: new THREE.Color() }, hot: { value: new THREE.Color() }, time: { value: 0 }, speed: { value: .6 }, base: { value: .06 }, pulse: { value: .4 } },
  vertexShader: 'attribute float along; attribute float seed; attribute float fade; varying float vA; varying float vS; varying float vF; void main(){ vA = along; vS = seed; vF = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 col; uniform vec3 hot; uniform float time; uniform float speed; uniform float base; uniform float pulse; varying float vA; varying float vS; varying float vF;' +
    'void main(){ float ph = fract(vA * .28 - time * speed * .28 + vS); float p = pow(ph, 14.) ; float a = vF * (base + pulse * p); gl_FragColor = vec4(mix(col, hot, p), clamp(a, 0., 1.)); }'
});
const wind = new THREE.LineSegments(new THREE.BufferGeometry(), windMat); wind.frustumCulled = false; scene.add(wind);
function buildWind() {
  const rows = lite ? 6 : 7, cols = lite ? 7 : 9, pos = [], along = [], seed = [], fade = [];
  const yLo = T0.y + H.bladeLo, yHi = T0.y + H.bladeHi;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const y = NOZ_Y - NOZ_S / 2 + .15 + (NOZ_S - .3) * (r + .2 + Math.random() * .6) / rows;
    const z0 = -NOZ_S / 2 + .15 + (NOZ_S - .3) * (c + .2 + Math.random() * .6) / cols;
    const band = Math.max(0, 1 - Math.max(0, Math.max(yLo - y, y - yHi)) / .35), a2 = R * R * .5 * band;
    const sg = z0 >= 0 ? 1 : -1, near = Math.min(1, Math.abs(z0) / .12), sd = Math.random(), base = .6 + Math.random() * .7;
    let prev = null, idx = 0;
    for (let x = NOZ_X + .3; x <= 4.2; x += .07, idx++) {
      let zz = z0 + sg * near * a2 / (Math.sqrt(x * x + z0 * z0) + .35) * Math.exp(-((x / 1.4) ** 2)) * 1.6;
      let yy = y;
      if (x > 0 && band > 0) zz += Math.sin(x * 2.2 + z0 * 9) * .008 * Math.min(1, x / 1.2) * band;
      zz *= 1 + Math.max(0, x - 1) * .04; yy = NOZ_Y + (yy - NOZ_Y) * (1 + Math.max(0, x - 1) * .03);
      const p = V(x, yy, zz), sv = idx * .07, f = Math.min(1, (x - NOZ_X - .3) / .5) * Math.max(0, 1 - Math.max(0, x - 1.8) / 2.2) * base;
      if (prev) { pos.push(prev.p.x, prev.p.y, prev.p.z, p.x, p.y, p.z); along.push(prev.sv, sv); seed.push(sd, sd); fade.push(prev.f, f); }
      prev = { p, sv, f };
    }
  }
  const g = wind.geometry;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1)); g.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1));
}
buildWind();

/* ══ light and theme ══ */
const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, .9);
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(4, 9, 5); key.target.position.set(0, 1.6, 0); key.castShadow = !phone;
key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 3;
const spot = new THREE.SpotLight(0xCFDCFF, 0, 16, .55, .6, 1.4); spot.position.set(.5, 7.6, 1.5); spot.target.position.set(0, 1.6, 0);
const rim = new THREE.DirectionalLight(0x5F86D8, 0); rim.position.set(-6, 4, -6);
scene.add(hemi, key, key.target, spot, spot.target, rim);
let dark = null;
function applyTheme() {
  const d = document.documentElement.getAttribute('data-theme') === 'dark';
  if (d === dark) return; dark = d;
  const bg = d ? 0x0B1626 : 0xD5DBE1;
  scene.background = new THREE.Color(bg); scene.fog.color.set(bg); scene.fog.near = d ? 9 : 14; scene.fog.far = d ? 26 : 38;
  scene.environmentIntensity = d ? .35 : .8; renderer.toneMappingExposure = d ? .95 : 1.05;
  hemi.color.set(d ? 0x6F86B0 : 0xffffff); hemi.groundColor.set(d ? 0x0A0F18 : 0xB9BFC6); hemi.intensity = d ? .45 : .9;
  key.color.set(d ? 0xDDE6FF : 0xffffff); key.intensity = d ? 2.2 : 2.6; spot.intensity = d ? 40 : 0; rim.intensity = d ? 1.2 : 0;
  ['floor', 'wall', 'honey'].forEach(k => { const m = M[k]; if (m.map) m.map.dispose(); m.map = TEX[k](d); m.needsUpdate = true; });
  M.nozzleIn.color.set(d ? 0x9AA3AD : 0xF1F3F5); M.housing.color.set(d ? 0x2C333C : 0xAEB5BD); M.door.color.set(d ? 0x59606A : 0xC9CED3);
  M.led.color.set(d ? 0xCFE0FF : 0xffffff);
  windMat.uniforms.col.value.set(d ? 0x9DBBEE : 0x2B4E8C); windMat.uniforms.hot.value.set(d ? 0xE6F0FF : 0x123A82);
  windMat.blending = d ? THREE.AdditiveBlending : THREE.NormalBlending; windMat.needsUpdate = true;
  windBoost = d ? 1 : 1.8;
  dirty = shadowDirty = true;
}
let windBoost = 1;

/* ══ camera: one shot per station; side-panel screens and phone-style screens have their own ══
   off: shifts the turbine sideways so it sits beside the text panel (+ right, − left)        */
const SHOT = {
  side: [
    { p: V(5.2, 2.6, 4.6), t: V(-.3, 1.7, 1.0), f: 42, off: .18 },
    { p: V(3.3, 2.25, 3.6), t: V(0, 1.95, .2), f: 40, off: .17 },
    { p: V(-.92, 2.02, 1.08), t: V(0, 1.86, 0), f: 36, off: -.2 },
    { p: V(1.6, .95, 2.0), t: V(-.15, 2.35, -.1), f: 50, off: .17 },
    { p: V(-3.1, 2.6, 3.5), t: V(.3, 2.25, 0), f: 40, off: -.17 },
    { p: V(1.85, 2.3, 2.05), t: V(0, 2.12, 0), f: 44, off: -.18 },
    { p: V(4.3, 2.1, 3.3), t: V(-.7, 2.15, -.3), f: 40, off: .18 }
  ],
  sheet: [
    { p: V(5.8, 3.1, 5.6), t: V(-.5, 1.9, .5), f: 50 },
    { p: V(3.4, 2.45, 3.8), t: V(0, 2.2, .2), f: 48 },
    { p: V(-1.0, 2.08, 1.1), t: V(0, 1.9, 0), f: 48 },
    { p: V(1.4, .95, 1.8), t: V(-.15, 2.4, -.1), f: 58 },
    { p: V(-2.9, 2.5, 3.4), t: V(.3, 2.3, 0), f: 50 },
    { p: V(1.8, 2.35, 2.1), t: V(0, 2.18, 0), f: 54 },
    { p: V(3.6, 2.1, 2.8), t: V(-.6, 2.15, -.3), f: 52 }
  ]
};
const STATION_U = [0, 1.86, 2.3, 2.88, 3.64, 6, 6];
const NS = STATION_U.length - 1;
let CW = 1, CH = 1;
function size() {
  CW = innerWidth; CH = innerHeight;
  renderer.setSize(CW, CH, false); camera.aspect = CW / CH; dirty = true;
}

/* ══ callouts: labels in index.html pinned to points on the model ══ */
const callouts = [].slice.call(document.querySelectorAll('.co')).map(el => ({ el, st: +el.dataset.st, anchor: el.dataset.anchor, box: el.querySelector('.co-box'), dot: el.querySelector('.co-dot'), line: el.querySelector('.co-line'), shown: 0 }));
const ANCHOR = {
  drive: () => parts[1].g.localToWorld(V(.1, H.mastTop + .06, .05)),
  generator: () => parts[1].g.localToWorld(V(.03, H.mastTop + .04, .05)),
  nozzle: () => V(NOZ_X + .25, NOZ_Y + NOZ_S / 2 + .22, -NOZ_S / 2 + .6),
  blade: () => parts[4].g.localToWorld(V(R, H.bladeHi - .15, 0)),
  swash: () => V(T0.x + .06, T0.y + H.swash, T0.z + .07),
  rotor: () => rotor.localToWorld(V(R * .7, H.armHi, R * .7))
};
const _p = V(0, 0, 0);
function placeCallouts(s, sheet) {
  const near = Math.round(s), settle = 1 - sm((Math.abs(s - near) - .08) / .2);
  const panel = document.querySelector('.st.cur .panel'), pr = panel ? panel.getBoundingClientRect() : null, onLeft = !panel || panel.parentNode.getAttribute('data-side') !== 'right';
  callouts.forEach(c => {
    let want = c.st === near ? settle : 0;
    if (c.anchor === 'swash' && !(Hm.pitch.on)) want = 0;
    c.shown += (want - c.shown) * .25; if (c.shown < .01) c.shown = 0;
    c.el.style.opacity = c.shown.toFixed(3); c.el.classList.toggle('on', c.shown > .5);
    if (!c.shown) return;
    _p.copy(ANCHOR[c.anchor]()).project(camera);
    const ax = (_p.x + 1) / 2 * CW, ay = (1 - _p.y) / 2 * CH, bw = c.box.offsetWidth, bh = c.box.offsetHeight;
    let bx, by;
    if (sheet) {
      const limit = pr ? pr.top - 16 : CH * .5, hud = document.querySelector('.hud'), floor = hud && hud.offsetParent ? hud.getBoundingClientRect().bottom + 10 : 76;
      bx = Math.max(12, Math.min(CW - bw - 12, ax - bw / 2)); by = Math.max(floor, Math.min(limit - bh, ay - bh - 46));
      if (limit - bh < floor || ay > limit + 8) { c.el.style.opacity = '0'; return; }   // no room above the sheet: leave the label out
    } else {
      const left = onLeft;   // the panel is on the left: put the label between it and the model
      bx = left ? ax - bw - 46 : ax + 46; by = ay - bh - 34;
      if (pr && left && bx < pr.right + 16) bx = ax + 46;
      if (pr && !left && bx + bw > pr.left - 16) bx = ax - bw - 46;
      bx = Math.max(12, Math.min(CW - bw - 70, bx)); by = Math.max(80, Math.min(CH - bh - 70, by));
    }
    const ex = bx + (bx > ax ? 0 : bw), ey = by + bh, dx = ex - ax, dy = ey - ay;
    c.box.style.transform = `translate(${bx | 0}px,${by | 0}px)`;
    c.dot.style.transform = `translate(${ax - 5 | 0}px,${ay - 5 | 0}px)`;
    c.line.style.width = Math.hypot(dx, dy).toFixed(1) + 'px';
    c.line.style.transform = `translate(${ax}px,${ay}px) rotate(${Math.atan2(dy, dx)}rad)`;
  });
}

/* ══ the loop: draws while something moves; the wind keeps it alive once the cover is gone ══ */
let dirty = true, shadowDirty = true, uShown = 0, sShown = 0, spin = 0, spinV = 0, ampShown = 0, last = performance.now(), first = true, t = 0;
let liveKmh = 12;
if (window.__wx) window.__wx.on(d => { if (d && d.speed != null) liveKmh = d.speed; });
let slowFrames = 0, frameN = 0;
const _cp = V(0, 0, 0), _ct = V(0, 0, 0);
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (document.hidden || (S.coverOpaque && !first) || document.body.classList.contains('past-end')) return;
  frameN++;
  const s = Math.max(0, Math.min(NS, Hm.s || 0));
  const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 5);
  const sPrev = sShown; sShown += (s - sShown) * k; if (Math.abs(s - sShown) < 1e-4) sShown = s;
  const i = Math.min(NS - 1, Math.floor(sShown)), f = sm(sShown - i);
  const uT = lerp(STATION_U[i], STATION_U[i + 1], sShown - i), uPrev = uShown;
  uShown = uT;
  // rotor: still until the wind is on; slow at the pitch station so the blades can be watched, live wind at the end
  const windOn = sm((uShown - 5.4) / .5);
  const spinT = reduceMotion ? 0 : windOn * lerp(.75, Math.max(.6, Math.min(3, .5 + liveKmh * .07)), sm(sShown - 5));
  spinV += (spinT - spinV) * (1 - Math.exp(-dt * 1.5));
  spin += spinV * dt; rotor.rotation.y = -spin;
  // pitch: amplitude eases in and out with the switch
  const ampT = Hm.pitch.on && uShown > 2.95 ? Hm.pitch.amp : 0;
  ampShown += (ampT - ampShown) * (1 - Math.exp(-dt * 4));
  const moving = sShown !== sPrev || uShown !== uPrev || spinV > 1e-3 || Math.abs(ampT - ampShown) > .01 || dirty;
  // the wind's pulses always move (that is the scene's life); on weak hardware, at 30 fps while nothing else moves
  if (!moving && lite && frameN % 2) return;
  t += dt;
  windMat.uniforms.time.value = reduceMotion ? 0 : t;
  windMat.uniforms.speed.value = lerp(.7, 2.6, windOn);
  windMat.uniforms.base.value = lerp(.045, .1, windOn) * windBoost;
  windMat.uniforms.pulse.value = lerp(.45, 1, windOn) * Math.min(1.4, windBoost);

  if (uShown !== uPrev || first) { placeAll(Math.min(uShown, 5.999)); shadowDirty = true; }
  // blades pitch through each turn: θ = A sin ψ, ψ the blade's angle round the shaft from downstream
  const swOn = ampShown > .05 && parts[2].state === 'done';
  swash.visible = swOn; swashTop.visible = swOn;
  const A = THREE.MathUtils.degToRad(ampShown), tilt = A * .55;
  swashRing.rotation.x = tilt; swashTop.rotation.x = tilt;
  rotor.updateMatrixWorld(true);
  blades.forEach((h, n) => {
    const pv = h.userData.pivot; h.updateMatrixWorld(true);
    const w = pv.getWorldPosition(_cp), psi = Math.atan2(-(w.z - T0.z), w.x - T0.x);
    pv.rotation.y = parts[3 + n].state === 'done' ? A * Math.sin(psi) : 0;
    const rod = rods[n]; rod.visible = swOn && parts[3 + n].state === 'done';
    if (rod.visible) {
      pv.updateMatrixWorld(true);
      const top = h.userData.horn.getWorldPosition(_ct);
      const rr = .078, bx = Math.cos(psi) * rr, bz = -Math.sin(psi) * rr, by = H.swash + .012 - bz * Math.tan(tilt);
      const a = V(T0.x + bx, T0.y + by, T0.z + bz), d = top.clone().sub(a);
      rod.position.copy(a).addScaledVector(d, .5); rod.quaternion.setFromUnitVectors(UP, d.clone().normalize()); rod.scale.y = d.length();
    }
    h.userData.horn.visible = swOn;
  });
  Hm.pitchNow = THREE.MathUtils.radToDeg(blades[0].userData.pivot.rotation.y);

  // camera between this station's shot and the next
  const L = Hm.sheet ? SHOT.sheet : SHOT.side, a = L[i], b = L[i + 1];
  camera.position.lerpVectors(a.p, b.p, f); _ct.lerpVectors(a.t, b.t, f);
  camera.fov = lerp(a.f, b.f, f); camera.aspect = CW / CH;
  // keep the subject in frame on very tall or very wide screens
  const ar = CW / CH; if (!Hm.sheet && ar < 1.3) camera.fov *= 1.3 / ar;
  camera.lookAt(_ct);
  const off = Hm.sheet ? 0 : lerp(a.off || 0, b.off || 0, f);
  camera.setViewOffset(CW, CH, -off * CW, Hm.sheet ? CH * .26 : 0, CW, CH);
  camera.updateProjectionMatrix();

  if (renderer.shadowMap.enabled && (shadowDirty || (!lite && spinV > 1e-3 && frameN % 3 === 0))) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  renderer.render(scene, camera);
  placeCallouts(sShown, Hm.sheet);
  // a simple governor: while things move (a frame every vsync), lower the resolution if frames run long
  if (moving && !first) {
    if (dt > .03) { if (++slowFrames > 45 && dpr > .75) { dpr = Math.max(.75, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(CW, CH, false); slowFrames = 0; } }
    else slowFrames = Math.max(0, slowFrames - 2);
  }
  dirty = false;
  if (first) {
    first = false; canvas.classList.add('on'); S.has3d = true; S.buildProgress = 1;
    try { if (dpr < 1 && tier === 'high') localStorage.setItem('cl-gfx', 'low'); } catch (e) {}
  }
}
addEventListener('resize', size);
addEventListener('cl-themechange', applyTheme);
Hm.redraw = () => { dirty = true; };
size(); applyTheme(); placeAll(0);
S.buildProgress = .7;
(renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(() => requestAnimationFrame(tick));
Hm.debug = { renderer, scene, camera, tier, parts, placeAll, blades, swash, info: () => renderer.info };
