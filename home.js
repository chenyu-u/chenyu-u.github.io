/* ═══════════════════════════════════════════════════════════════════
   home.js · "Things that move": the home page gallery.

   One kinetic mobile hangs in a quiet gallery, in the manner of a Calder: thin steel beams balanced on
   wires, red discs at their tips, and at the ends nine small pieces, each a miniature of one part of my
   work. The branches group them: engineering (a vertical-axis turbine, a gear pair, a ceiling-mounted
   robot arm), leadership (a trophy, a briefcase), research (an office tower) and life (a hockey stick and
   puck, a snow-capped peak for the Follow the Wind story, a laptop for the 3D office).

   The beams turn with Toronto's live wind (window.__wx); a key light throws the mobile's shadow on the
   wall. index.html talks to this module through window.__home:
     focus    the piece whose wall label is open (−1: none); the camera comes to it
     dive     the piece the visitor is leaving through; the camera flies into it
     onPick   called with a piece's index when it is clicked in the scene
     redraw   ask for a frame now
═══════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const H = window.__home = window.__home || { focus: -1 }, S = window.__story || (window.__story = {});
H.dive = -1;
const canvas = document.getElementById('gallery');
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
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('no3d'); S.has3d = true; throw e; }
let dpr = Math.min(devicePixelRatio || 1, phone ? 2 : lite ? 1.25 : 1.75);
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, .05, 60);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, lerp = THREE.MathUtils.lerp;
const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o);
function mesh(g, m, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s);
const rbox = (x, y, z, r = .004) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.01, y / 2.01, z / 2.01));
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const noiseTex = (n, base, spread) => canvasTex(n, n, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = base + (Math.random() - .5) * spread; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); g.globalAlpha = .5; g.filter = 'blur(1px)'; g.drawImage(g.canvas, 0, 0);
}, false);

/* ── materials ── */
const M = {
  wall: std({ color: 0xE6E7E3, roughness: .95, roughnessMap: noiseTex(256, 225, 40) }),
  floor: std({ color: 0xCFCFCA, roughness: .32, roughnessMap: noiseTex(256, 120, 90), metalness: 0 }),
  skirting: std({ color: 0xD8D9D5, roughness: .7 }),
  wire: std({ color: 0x1C1D1F, metalness: .7, roughness: .4 }),
  steel: std({ color: 0x23252A, metalness: .6, roughness: .38 }),
  red: phys({ color: 0x9C2414, roughness: .5, clearcoat: .3, clearcoatRoughness: .5 }),
  blackDisc: phys({ color: 0x17181A, roughness: .5, clearcoat: .3 }),
  gel: phys({ color: 0xF5F6F4, roughness: .22, clearcoat: 1, clearcoatRoughness: .06 }),
  navy: phys({ color: 0x1A2B5C, roughness: .25, clearcoat: 1, clearcoatRoughness: .06 }),
  blueTape: phys({ color: 0x2A55B8, roughness: .3, clearcoat: .8 }),
  alu: phys({ color: 0xC9CDD2, metalness: 1, roughness: .28 }),
  aluDark: std({ color: 0x7D848C, metalness: .9, roughness: .35 }),
  brass: phys({ color: 0xC9A24A, metalness: 1, roughness: .26 }),
  gold: phys({ color: 0xE0B44C, metalness: 1, roughness: .16, clearcoat: .4 }),
  chrome: std({ color: 0xE8EAEC, metalness: 1, roughness: .08 }),
  walnut: std({ color: 0x5A3824, roughness: .55 }),
  leather: phys({ color: 0x5B3A26, roughness: .62, sheen: .6, sheenColor: 0x8A6A52, sheenRoughness: .6 }),
  robot: phys({ color: 0xE8E9E6, roughness: .35, clearcoat: .6 }),
  robotJoint: std({ color: 0x2B2E33, metalness: .4, roughness: .45 }),
  orange: phys({ color: 0xE5601E, roughness: .35, clearcoat: .6 }),
  concrete: std({ color: 0xB9B7B0, roughness: .85 }),
  glass: phys({ color: 0x9FB6C8, metalness: .2, roughness: .06, clearcoat: 1, envMapIntensity: 1.4 }),
  carbon: phys({ color: 0x1A1B1D, roughness: .3, clearcoat: .9, clearcoatRoughness: .1 }),
  tape: std({ color: 0xF2F2EE, roughness: .9 }),
  blackTape: std({ color: 0x141516, roughness: .85 }),
  puck: std({ color: 0x0E0F10, roughness: .6 }),
  rock: std({ vertexColors: true, roughness: .9 }),
  laptop: phys({ color: 0xB9BEC4, metalness: .9, roughness: .3 }),
  keys: std({ color: 0x202226, roughness: .7 })
};

/* ══ the gallery: plaster wall, polished concrete floor, skirting ══ */
const WALL_Z = -1.15;
{
  const wall = mesh(new THREE.PlaneGeometry(18, 9), M.wall, false, true); at(wall, 0, 4.5, WALL_Z); scene.add(wall);
  const floor = mesh(new THREE.PlaneGeometry(18, 12), M.floor, false, true); floor.rotation.x = -Math.PI / 2; at(floor, 0, 0, 4); scene.add(floor);
  scene.add(at(mesh(new THREE.BoxGeometry(18, .1, .02), M.skirting, false, true), 0, .05, WALL_Z + .01));
}

/* ══ the pieces, each built hanging from its top (y = 0) ══ */
const P = {};
P.turbine = () => {   // the team's vertical-axis turbine in miniature, hung by its shaft; the rotor turns
  const g = new THREE.Group(), rotor = new THREE.Group();
  g.add(at(mesh(cyl(.005, .005, .34, 10), M.alu), 0, -.17, 0));
  g.add(at(mesh(cyl(.026, .026, .05, 28), M.blueTape), 0, -.315, 0));
  g.add(at(mesh(cyl(.028, .028, .006, 28), M.alu), 0, -.287, 0));
  const blade = new THREE.ExtrudeGeometry(naca(.034, .18), { depth: .2, bevelEnabled: true, bevelThickness: .004, bevelSize: .0015, bevelSegments: 3 }); blade.rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3, b = new THREE.Group(); b.rotation.y = -a;
    const bl = mesh(blade, M.gel); bl.rotation.y = Math.PI / 2; at(bl, .1, -.27, 0); b.add(bl);
    for (const y of [-.25, -.165, -.08]) { b.add(at(mesh(rbox(.1, .003, .016, .0012), M.gel), .05, y, 0)); b.add(at(mesh(new THREE.BoxGeometry(.012, .0035, .017), M.navy), .065, y, 0)); }
    b.add(at(mesh(cyl(.0055, .0055, .012, 12), M.navy), .1, -.274, 0)); rotor.add(b);
  }
  rotor.add(at(mesh(cyl(.012, .012, .2, 16), M.gel), 0, -.165, 0));
  g.add(rotor); g.userData.tick = (dt, w) => { rotor.rotation.y -= dt * (1.2 + w * .12); };
  g.userData.size = .36; g.userData.center = -.17; return g;
};
function naca(c, t) {
  const s = new THREE.Shape(), N = 24, pts = [];
  for (let i = 0; i <= N; i++) { const x = (1 - Math.cos(Math.PI * i / N)) / 2, y = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4); pts.push([x, y]); }
  pts.forEach(([x, y], i) => i ? s.lineTo((x - .25) * c, y * c) : s.moveTo((x - .25) * c, y * c));
  for (let i = N - 1; i > 0; i--) s.lineTo((pts[i][0] - .25) * c, -pts[i][1] * c);
  s.closePath(); return s;
}
function gearGeo(teeth, r, depth) {   // a spur gear: involute-ish teeth from a trapezoid profile, a bore and four lightening holes
  const s = new THREE.Shape(), m = r * 2 / teeth, ro = r + m, rr = r - 1.25 * m, N = teeth;
  for (let i = 0; i < N; i++) {
    const a0 = TAU * i / N, w = TAU / N;
    const pts = [[rr, a0], [rr, a0 + w * .12], [ro, a0 + w * .3], [ro, a0 + w * .5], [rr, a0 + w * .68], [rr, a0 + w]];
    pts.forEach(([rad, a], k) => { const x = Math.cos(a) * rad, y = Math.sin(a) * rad; if (i === 0 && k === 0) s.moveTo(x, y); else s.lineTo(x, y); });
  }
  const bore = new THREE.Path(); bore.absarc(0, 0, r * .16, 0, TAU, true); s.holes.push(bore);
  for (let k = 0; k < 4; k++) { const h = new THREE.Path(), a = TAU * k / 4 + .4; h.absarc(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .18, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0012, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -depth / 2); return g;
}
P.gears = () => {   // a gear pair on a small steel plate, meshing as they turn
  const g = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group(), r1 = .07, r2 = .045;
  a.add(mesh(gearGeo(24, r1, .016), M.brass)); b.add(mesh(gearGeo(15, r2, .016), M.chrome));
  a.position.set(-.03, -.13, 0); b.position.set(-.03 + r1 + r2 + .0015, -.13, 0); b.rotation.z = Math.PI / 15;
  const plate = mesh(rbox(.24, .17, .006, .01), M.steel); at(plate, .03, -.12, -.016); g.add(plate, a, b);
  for (const p of [a.position, b.position]) g.add(at(mesh(cyl(.008, .008, .03, 16).rotateX(Math.PI / 2), M.alu), p.x, p.y, -.004));
  g.add(at(mesh(cyl(.003, .003, .03, 8), M.wire), .03, -.02, -.016));
  g.userData.tick = (dt, w) => { const s = dt * (.5 + w * .04); a.rotation.z += s; b.rotation.z -= s * r1 / r2; };
  g.userData.size = .26; g.userData.center = -.12; return g;
};
P.robot = () => {   // a ceiling-mounted six-axis arm: the base is at the top, the links hang below and move
  const g = new THREE.Group(), j1 = new THREE.Group(), j2 = new THREE.Group(), j3 = new THREE.Group(), j4 = new THREE.Group();
  g.add(at(mesh(cyl(.05, .05, .012, 32), M.robotJoint), 0, -.006, 0));
  g.add(at(mesh(cyl(.038, .044, .04, 32), M.robot), 0, -.032, 0));
  j1.position.y = -.052; g.add(j1);
  j1.add(at(mesh(cyl(.034, .034, .03, 28), M.orange), 0, -.015, 0));
  j2.position.set(0, -.04, 0); j1.add(j2);
  j2.add(at(mesh(cyl(.026, .026, .05, 24).rotateX(Math.PI / 2), M.robotJoint), 0, 0, 0));
  j2.add(at(mesh(rbox(.036, .13, .03, .012), M.robot), 0, -.065, 0));
  j3.position.y = -.13; j2.add(j3);
  j3.add(at(mesh(cyl(.02, .02, .042, 24).rotateX(Math.PI / 2), M.robotJoint), 0, 0, 0));
  j3.add(at(mesh(rbox(.028, .1, .026, .01), M.robot), 0, -.05, 0));
  j4.position.y = -.1; j3.add(j4);
  j4.add(at(mesh(cyl(.014, .014, .03, 20).rotateX(Math.PI / 2), M.orange), 0, 0, 0));
  j4.add(at(mesh(cyl(.012, .012, .03, 20), M.robotJoint), 0, -.02, 0));
  for (const s of [-1, 1]) j4.add(at(mesh(rbox(.006, .03, .01, .002), M.aluDark), s * .009, -.048, 0));
  let ph = Math.random() * 10;
  g.userData.tick = (dt) => { ph += dt * .6; j1.rotation.y = Math.sin(ph * .7) * .8; j2.rotation.z = .5 + Math.sin(ph) * .35; j3.rotation.z = -.9 + Math.sin(ph * 1.3 + 1) * .4; j4.rotation.z = .3 + Math.sin(ph * 1.7) * .3; };
  g.userData.size = .3; g.userData.center = -.14; return g;
};
P.trophy = () => {   // a gilt cup on a walnut base, hung by a ring at the rim
  const g = new THREE.Group(), pr = [];
  const prof = [[0, 0], [.05, 0], [.05, .012], [.016, .02], [.012, .06], [.02, .075], [.05, .1], [.062, .15], [.064, .17], [.06, .17], [.055, .12], [.02, .085], [0, .085]];
  prof.forEach(([x, y]) => pr.push(new THREE.Vector2(x, y)));
  const cup = mesh(new THREE.LatheGeometry(pr, 48), M.gold); at(cup, 0, -.2, 0); g.add(cup);
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(.024, .004, 10, 24, Math.PI * 1.2), M.gold); h.rotation.z = s > 0 ? -1.4 : Math.PI + 1.4; at(h, s * .068, -.07, 0); g.add(h); }
  g.add(at(mesh(rbox(.11, .035, .11, .005), M.walnut), 0, -.218, 0));
  g.add(at(mesh(new THREE.BoxGeometry(.06, .015, .002), M.gold), 0, -.218, .056));
  g.add(at(mesh(new THREE.TorusGeometry(.008, .0018, 8, 20), M.gold), 0, -.022, 0));
  g.userData.size = .24; g.userData.center = -.12; return g;
};
P.briefcase = () => {   // leather case hung by its handle
  const g = new THREE.Group();
  g.add(at(mesh(rbox(.24, .17, .065, .014), M.leather), 0, -.115, 0));
  g.add(at(mesh(new THREE.BoxGeometry(.244, .006, .068), M.walnut), 0, -.06, 0));
  const hd = mesh(new THREE.TorusGeometry(.035, .008, 12, 28, Math.PI), M.leather); at(hd, 0, -.03, 0); g.add(hd);
  for (const s of [-1, 1]) { g.add(at(mesh(rbox(.024, .016, .008, .002), M.brass), s * .07, -.05, .034)); g.add(at(mesh(rbox(.014, .012, .012, .002), M.brass), s * .035, -.03, 0)); }
  g.userData.size = .26; g.userData.center = -.11; return g;
};
const facadeTex = canvasTex(128, 256, (gx, w, h) => {
  gx.fillStyle = '#8FA3B3'; gx.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 16) for (let x = 4; x < w; x += 16) { const l = 45 + Math.random() * 25; gx.fillStyle = `hsl(205,22%,${l}%)`; gx.fillRect(x, y, 12, 12); }
  gx.fillStyle = '#C9C7C0'; for (let y = 0; y < h; y += 16) gx.fillRect(0, y, w, 3); for (let x = 0; x < w; x += 16) gx.fillRect(x, 0, 2, h);
});
P.building = () => {   // a glass and concrete tower: research on buildings that run themselves
  const g = new THREE.Group(), side = phys({ map: facadeTex, metalness: .3, roughness: .12, clearcoat: 1 });
  g.add(at(mesh(new THREE.BoxGeometry(.1, .3, .1), side), 0, -.19, 0));
  g.add(at(mesh(rbox(.112, .018, .112, .003), M.concrete), 0, -.035, 0));
  g.add(at(mesh(rbox(.116, .03, .116, .003), M.concrete), 0, -.352, 0));
  g.add(at(mesh(new THREE.BoxGeometry(.04, .02, .03), M.aluDark), -.02, -.016, .01));
  g.add(at(mesh(cyl(.0025, .0025, .03, 8), M.aluDark), .03, -.015, -.02));
  g.userData.size = .38; g.userData.center = -.19; return g;
};
P.hockey = () => {   // a stick and a puck, hung from the stick's knob
  const g = new THREE.Group(), stick = new THREE.Group();
  stick.add(at(mesh(rbox(.024, .5, .015, .004), M.carbon), 0, -.25, 0));
  stick.add(at(mesh(cyl(.0135, .0135, .05, 16), M.blackTape), 0, -.03, 0));
  const blade = mesh(rbox(.12, .045, .008, .004), M.carbon); blade.rotation.z = .12; at(blade, .05, -.505, 0); stick.add(blade);
  const tp = mesh(rbox(.08, .04, .0095, .002), M.tape); tp.rotation.z = .12; at(tp, .065, -.505, 0); stick.add(tp);
  stick.rotation.z = .12; g.add(stick);
  const pk = mesh(cyl(.038, .038, .025, 32).rotateX(Math.PI / 2), M.puck); at(pk, .14, -.47, .03); g.add(pk);
  g.add(at(mesh(cyl(.0012, .0012, .45, 6), M.wire), .14, -.22, .03));
  g.userData.size = .5; g.userData.center = -.27; return g;
};
P.mountain = () => {   // a ridge of the Rockies, snow on the upper slopes: the start of Follow the Wind
  const n2 = (x, z) => Math.sin(x * 9.1 + 1.3) * Math.cos(z * 7.7 - .4) * .5 + Math.sin(x * 21 + z * 17) * .25 + Math.sin(x * 43 - z * 39 + 2) * .12;
  const geo = new THREE.PlaneGeometry(.32, .26, 64, 52); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const peaks = [[-.03, -.01, .2], [.08, .03, .14], [-.11, .05, .1]];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); let h = 0;
    for (const [px, pz, ph] of peaks) { const d = Math.hypot(x - px, (z - pz) * 1.3); h = Math.max(h, ph * Math.max(0, 1 - d / .14) ** 1.35); }
    const edge = Math.min(1, Math.min(.16 - Math.abs(x), .13 - Math.abs(z)) / .03);
    h = (h + Math.max(0, n2(x, z)) * .02 * (h > .01 ? 1 : .3)) * Math.max(0, edge);
    pos.setY(i, h);
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, col = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), slope = nrm.getY(i), x = pos.getX(i), z = pos.getZ(i);
    const snow = y > .085 + n2(x * 2, z * 2) * .025 && slope > .45;
    const c = snow ? [.93, .94, .96] : y < .012 ? [.33, .37, .27] : [.33 + y * .6, .33 + y * .55, .34 + y * .5];
    col.push(...c);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const g = new THREE.Group(), m = mesh(geo, M.rock); at(m, 0, -.2, 0); g.add(m);
  g.add(at(mesh(rbox(.33, .02, .27, .004), M.walnut), 0, -.212, 0));
  g.add(at(mesh(cyl(.0012, .0012, .2, 6), M.wire), 0, -.1, 0));
  g.userData.size = .32; g.userData.center = -.15; return g;
};
const screenTex = canvasTex(256, 160, (gx, w, h) => {   // the site, small, on the laptop's screen
  gx.fillStyle = '#E6E7E3'; gx.fillRect(0, 0, w, h);
  gx.fillStyle = '#15181C'; gx.font = '800 30px Arial'; gx.fillText('Chenyu Li', 14, 46);
  gx.fillStyle = '#4B535C'; gx.font = '600 11px Arial'; gx.fillText('Mechanical Engineering', 15, 64);
  gx.strokeStyle = '#15181C'; gx.lineWidth = 1.2; gx.beginPath(); gx.moveTo(170, 18); gx.lineTo(240, 18); gx.moveTo(205, 18); gx.lineTo(205, 60); gx.stroke();
  gx.fillStyle = '#B4321F'; gx.beginPath(); gx.arc(172, 70, 7, 0, TAU); gx.fill(); gx.fillStyle = '#15181C'; gx.fillRect(232, 62, 10, 16);
  for (let i = 0; i < 4; i++) { gx.fillStyle = 'rgba(21,24,28,.14)'; gx.fillRect(15, 92 + i * 14, 90 + (i % 2) * 40, 6); }
});
P.laptop = () => {   // the laptop from the 3D office, open, hung by the top of its lid
  const g = new THREE.Group(), lid = new THREE.Group();
  lid.add(at(mesh(rbox(.2, .13, .006, .004), M.laptop), 0, -.065, 0));
  const sc = mesh(new THREE.PlaneGeometry(.186, .116), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); at(sc, 0, -.065, .0032); lid.add(sc);
  g.add(lid);
  const base = new THREE.Group(); base.add(at(mesh(rbox(.2, .008, .14, .004), M.laptop), 0, 0, .07));
  base.add(at(mesh(new THREE.BoxGeometry(.17, .001, .06), M.keys), 0, .0045, .045)); base.add(at(mesh(new THREE.BoxGeometry(.06, .001, .035), M.aluDark), 0, .0045, .11));
  base.rotation.x = .25; base.position.y = -.13; g.add(base);
  g.userData.size = .24; g.userData.center = -.1; return g;
};

/* ══ the mobile: beams balanced on wires; each node hangs from its top ══ */
const pieces = [], beams = [];
function wire(len) { return at(mesh(cyl(.0011, .0011, len, 6), M.wire, true, false), 0, -len / 2, 0); }
function beam(L, R, len, left, right, disc) {
  const node = new THREE.Group(), arm = new THREE.Group();
  node.add(wire(len)); arm.position.y = -len; node.add(arm);
  const bar = mesh(cyl(.0042, .0042, L + R, 8).rotateZ(Math.PI / 2), M.steel); at(bar, (R - L) / 2, 0, 0); arm.add(bar);
  arm.add(at(mesh(new THREE.TorusGeometry(.008, .0022, 8, 16), M.steel), 0, .004, 0));
  if (disc) {   // a Calder disc beyond one end, as a counterweight
    const d = mesh(cyl(disc.r, disc.r, .004, 40).rotateX(Math.PI / 2), disc.black ? M.blackDisc : M.red);
    const x = disc.side < 0 ? -L - disc.r * .9 : R + disc.r * .9; at(d, x, 0, 0); d.rotation.y = disc.turn || 0; arm.add(d);
    arm.add(at(mesh(cyl(.0042, .0042, disc.r * .9, 8).rotateZ(Math.PI / 2), M.steel), disc.side < 0 ? -L - disc.r * .45 : R + disc.r * .45, 0, 0));
  }
  if (left) { left.position.x = -L; arm.add(left); }
  if (right) { right.position.x = R; arm.add(right); }
  const k = beams.length;   // at rest each beam lies across the wall, so the mobile reads flat, as a mobile is usually shown
  beams.push({ arm, ph: k * 1.7, w: .16 + (k % 4) * .05, base: (k % 2 ? -.12 : .12) });
  return node;
}
const SC = 1.5;   // the pieces are shown a little larger than life against the beams, as models in a gallery
function piece(i, build, len) {
  const node = new THREE.Group(), obj = build();
  obj.scale.setScalar(SC); obj.userData.size *= SC;
  node.add(wire(len)); obj.position.y = -len; node.add(obj);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(obj.userData.size * .62, 12, 8), new THREE.MeshBasicMaterial()); hit.visible = false; at(hit, 0, obj.userData.center, 0); obj.add(hit);
  obj.traverse(o => { if (o.isMesh && o !== hit) { o.castShadow = true; } });
  pieces[i] = { node, obj, hit, i, ph: i * 2.3, face: [-.3, .2, .6, .3, -.25, .5, .1, -.35, -.5][i] };
  hit.userData.piece = i;
  return node;
}
// 0 turbine · 1 gears · 2 robot · 3 trophy · 4 briefcase · 5 building · 6 hockey · 7 mountain · 8 laptop
const mobile = beam(.6, .62, .3,
  beam(.36, .3, .3,                                                    // engineering
    piece(0, P.turbine, .2),
    beam(.2, .2, .34, piece(1, P.gears, .14), piece(2, P.robot, .16)),
    { side: -1, r: .08 }),
  beam(.3, .34, .26,
    beam(.22, .22, .3, piece(3, P.trophy, .14), piece(4, P.briefcase, .12), { side: 1, r: .05, black: true }),     // leadership
    beam(.26, .24, .3,
      piece(5, P.building, .14),                                       // research
      beam(.28, .24, .34, piece(6, P.hockey, .12), beam(.16, .16, .3, piece(7, P.mountain, .14), piece(8, P.laptop, .12)), { side: 1, r: .05 })),   // life
    { side: -1, r: .06, turn: .3 }),
  { side: 1, r: .1 });
const HANG = V(-.25, 3.75, -.1);
mobile.position.copy(HANG); scene.add(mobile);
scene.add(at(mesh(cyl(.0011, .0011, 2, 6), M.wire, false, false), HANG.x, HANG.y + 1, HANG.z));   // up to the ceiling

/* ══ light: a key spot throws the mobile's shadow on the wall; the room fills in ══ */
const hemi = new THREE.HemisphereLight(0xffffff, 0xBDB8AE, .5);
const key = new THREE.SpotLight(0xffffff, 60, 22, .42, .45, 1.3);
key.position.set(-1.2, 6.8, 6.2); key.target.position.set(.3, 2.5, WALL_Z);
key.castShadow = true; key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); key.shadow.bias = -.0003; key.shadow.normalBias = .01; key.shadow.camera.near = 2; key.shadow.camera.far = 14;
const fill = new THREE.DirectionalLight(0xDDE6F5, .5); fill.position.set(3, 3, 4);
scene.add(hemi, key, key.target, fill);
let dark = null;
function applyTheme() {
  const d = document.documentElement.getAttribute('data-theme') === 'dark';
  if (d === dark) return; dark = d;
  M.wall.color.set(d ? 0x2A2D31 : 0xF1F1EE); M.floor.color.set(d ? 0x3A3B3D : 0xD9D8D3); M.skirting.color.set(d ? 0x2E3135 : 0xE2E2DE);
  scene.background = new THREE.Color(d ? 0x111214 : 0xE6E7E3);
  hemi.intensity = d ? .08 : .55; key.intensity = d ? 110 : 55; key.color.set(d ? 0xFFE2BC : 0xFFFFFF); key.penumbra = d ? .35 : .45;
  fill.intensity = d ? .06 : .4; renderer.toneMappingExposure = d ? 1 : .98;
  scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = d ? .18 : .85; });
  dirty = true;
}

/* ══ camera: the whole mobile beside the introduction; or a close look at one piece ══ */
let CW = innerWidth, CH = innerHeight, dirty = true;
const sheetMQ = matchMedia('(max-width: 760px), (max-width: 1100px) and (orientation: portrait)');
const camPos = V(0, 2.75, 7), camTgt = V(.25, 2.75, 0), _p = V(0, 0, 0), _t = V(0, 0, 0), _w = V(0, 0, 0);
let fov = 32, off = 0, offY = 0;
function overview() {
  const sheet = sheetMQ.matches, ar = CW / CH;
  if (sheet) { const d = 6.4 / Math.min(1, ar * 1.6), th = .72; _t.set(-.1, 2.75, 0); _p.set(Math.sin(th) * d - .1, 3.05, Math.cos(th) * d); return { fov: 34, off: 0, offY: -.13 }; }   // phones: from the side, so the mobile fits the width
  const d = 5.9 * Math.max(1, 1.55 / ar); _t.set(0, 2.76, 0); _p.set(0, 2.88, d);
  return { fov: 30, off: -.16, offY: 0 };
}
function closeUp(i, diving) {
  const pc = pieces[i]; pc.hit.getWorldPosition(_w);
  const sheet = sheetMQ.matches, d = diving ? pc.obj.userData.size * .35 : pc.obj.userData.size * (sheet ? 4.6 : 4.4) + .55;
  _t.copy(_w); _p.set(_w.x + .15 * (diving ? 0 : 1), _w.y + .06, _w.z + d);
  return { fov: 30, off: sheet ? 0 : -.03, offY: sheet ? .24 : 0 };
}

/* ══ picking and tags ══ */
const tagsEl = document.getElementById('tags'), names = [...document.querySelectorAll('.catalogue button')].map(b => b.textContent.replace(/^\d+/, '').trim());
const tags = pieces.map((p, i) => { const t = document.createElement('span'), n = document.createElement('span'); t.className = 'tag'; t.innerHTML = `<i>${i + 1}</i>`; n.textContent = names[i] || ''; t.appendChild(n); tagsEl.appendChild(t); return t; });
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), hits = pieces.map(p => p.hit);
let hover = -1, down = null;
function pick(e) {
  const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.piece : -1;
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || document.body.classList.contains('loading')) return;
  if (e.target !== canvas && !e.target.closest('.tags')) { if (hover >= 0) { hover = -1; document.body.classList.remove('picking'); } return; }
  const h = pick(e); if (h !== hover) { hover = h; document.body.classList.toggle('picking', h >= 0); }
});
canvas.style.pointerEvents = 'auto';
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return; down = null;
  const h = pick(e); if (h >= 0 && H.onPick) H.onPick(h); else if (H.focus >= 0 && H.onPick) H.onPick(H.focus);
});

/* ══ the loop ══ */
let wind = 12; if (window.__wx) window.__wx.on(d => { if (d && d.speed != null) wind = d.speed; });
let last = performance.now(), t = 0, first = true, frameN = 0, slow = 0, focusK = 0;
const _c = V(0, 0, 0);
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (document.hidden || (S.coverOpaque && !first)) return;
  frameN++; if (lite && frameN % 2 && !dirty && !first) return;
  const step = reduceMotion ? 0 : dt * (lite ? 2 : 1) * (lite && frameN % 2 === 0 ? 1 : 1); t += step;
  // the mobile: each beam swings about its wire, more in a stronger wind and less while a piece is being read
  focusK += ((H.focus >= 0 ? 1 : 0) - focusK) * (1 - Math.exp(-dt * 2));
  const amp = Math.min(.75, .22 + wind * .025) * (1 - focusK * .75);
  beams.forEach((b, k) => { b.arm.rotation.y = b.base + amp * Math.sin(t * b.w + b.ph) + .12 * Math.sin(t * b.w * 2.3 + k); });
  pieces.forEach(p => { p.obj.rotation.y = p.face + .45 * Math.sin(t * .35 + p.ph); if (p.obj.userData.tick && !reduceMotion) p.obj.userData.tick(step, wind); });
  mobile.updateMatrixWorld(true);

  // camera
  const shot = H.dive >= 0 ? closeUp(H.dive, true) : H.focus >= 0 ? closeUp(H.focus, false) : overview();
  const k = first || reduceMotion ? 1 : 1 - Math.exp(-dt * (H.dive >= 0 ? 4 : 2.4));
  camPos.lerp(_p, k); camTgt.lerp(_t, k); fov = lerp(fov, shot.fov, k); off = lerp(off, shot.off, k); offY = lerp(offY, shot.offY, k);
  _c.copy(camPos); if (!reduceMotion && H.dive < 0) { _c.x += Math.sin(t * .13) * .05; _c.y += Math.sin(t * .17) * .03; }
  camera.position.copy(_c); camera.lookAt(camTgt); camera.fov = fov; camera.aspect = CW / CH;
  camera.setViewOffset(CW, CH, off * CW, offY * CH, CW, CH); camera.updateProjectionMatrix();

  if (!lite || frameN % 4 === 0 || first) key.shadow.needsUpdate = true;
  renderer.shadowMap.autoUpdate = !lite; if (lite) renderer.shadowMap.needsUpdate = frameN % 4 === 0 || first;
  renderer.render(scene, camera);

  // tags beside each piece (wide screens)
  if (!sheetMQ.matches && !document.body.classList.contains('reading')) pieces.forEach((p, i) => {
    p.hit.getWorldPosition(_w); const r = p.obj.userData.size * .5; _w.x += r;
    _w.project(camera); const x = (_w.x * .5 + .5) * CW + 8, y = (-_w.y * .5 + .5) * CH - 10;
    const el = tags[i]; el.style.transform = `translate(${x | 0}px, ${y | 0}px)`; el.classList.toggle('hot', i === hover || i === H.focus);
  });

  // a simple governor
  if (!first) { if (dt > .034) { if (++slow > 60 && dpr > .75) { dpr = Math.max(.75, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(CW, CH, false); slow = 0; } } else slow = Math.max(0, slow - 2); }
  dirty = false;
  if (first) { first = false; canvas.classList.add('on'); S.has3d = true; S.buildProgress = 1; }
}
function size() { CW = innerWidth; CH = innerHeight; renderer.setSize(CW, CH, false); dirty = true; }
addEventListener('resize', size);
addEventListener('cl-themechange', applyTheme);
H.redraw = () => { dirty = true; };
size(); applyTheme();
(renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(() => requestAnimationFrame(tick));
H.debug = { renderer, scene, camera, tier, pieces, info: () => renderer.info };
