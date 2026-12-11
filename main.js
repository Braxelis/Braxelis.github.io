import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

window.__gl = true;
document.documentElement.classList.remove('no-gl');
document.body.classList.remove('no-gl');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (a, b, t) => clamp((t - a) / (b - a));
const ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = t => t * t * (3 - 2 * t);

/* ---------- Sections & layout ---------- */
const hero = $('#intro'), skills = $('#competences'), projects = $('#projets');
const track = $('.track', projects);
const caps = $$('.cap', hero).map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
const hint = $('.hint', hero);
const me = $('.me', hero);
const catEls = $$('.cats > li', skills);
let vw = innerWidth, vh = innerHeight, geo = {}, pinRail = false;

function layout() {
  vw = innerWidth; vh = innerHeight;
  pinRail = !reduce && vw >= 800;
  projects.classList.toggle('pin', pinRail);
  projects.style.height = pinRail ? (track.scrollWidth - vw + vh * 1.15) + 'px' : '';
  for (const [k, el] of Object.entries({ hero, skills, projects })) {
    const r = el.getBoundingClientRect();
    geo[k] = { top: r.top + scrollY, h: r.height };
  }
  sizeGL();
  dirty = true;
}
const prog = (g, y) => clamp((y - g.top) / Math.max(1, g.h - vh));
const enter = (g, y) => clamp((y - (g.top - vh)) / vh);

/* ---------- Three.js scene ---------- */
const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.classList.add('no-gl');
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, vw / vh, 0.1, 100);
const FOV_T = Math.tan(THREE.MathUtils.degToRad(16));

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
}
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 6, 4); scene.add(key);
const rim = new THREE.DirectionalLight(0x5aa2ff, 2.2); rim.position.set(-5, 3, -5); scene.add(rim);

/* Laptop, built from primitives */
const alu = new THREE.MeshStandardMaterial({ color: 0x8b8e94, metalness: .92, roughness: .34 });
const keyMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, metalness: .1, roughness: .7 });
const laptop = new THREE.Group(); scene.add(laptop);

laptop.add(new THREE.Mesh(new RoundedBoxGeometry(3.2, .12, 2.2, 4, .05), alu));
const COLS = 14, ROWS = 5;
const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(.17, .02, .17, 2, .008), keyMat, COLS * ROWS);
{ const m = new THREE.Matrix4(); let i = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
    keys.setMatrixAt(i++, m.makeTranslation((c - (COLS - 1) / 2) * .2, .062, -.86 + r * .2)); }
laptop.add(keys);
const pad = new THREE.Mesh(new RoundedBoxGeometry(1.1, .01, .62, 2, .004),
  new THREE.MeshStandardMaterial({ color: 0x5d6066, metalness: .8, roughness: .28 }));
pad.position.set(0, .06, .56); laptop.add(pad);

const hinge = new THREE.Group(); hinge.position.set(0, .09, -1.1); laptop.add(hinge);
const lid = new THREE.Mesh(new RoundedBoxGeometry(3.2, 2.1, .07, 4, .03), alu);
lid.position.set(0, 1.05, -.035); hinge.add(lid);
const bezel = new THREE.Mesh(new THREE.PlaneGeometry(3.12, 2.02), new THREE.MeshBasicMaterial({ color: 0x050506 }));
bezel.position.set(0, 1.05, .001); hinge.add(bezel);

/* Screen: a code editor drawn on a canvas, typed as you scroll */
const sc = document.createElement('canvas'); sc.width = 1600; sc.height = 1000;
const sx = sc.getContext('2d');
const screenTex = new THREE.CanvasTexture(sc);
screenTex.colorSpace = THREE.SRGBColorSpace;
screenTex.anisotropy = 8;
const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, color: 0x000000, toneMapped: false });
const SCREEN_Y = 1.08;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.85), screenMat);
screen.position.set(0, SCREEN_Y, .002); hinge.add(screen);
const glow = new THREE.PointLight(0x9cc8ff, 0, 4); glow.position.set(0, .9, .6); hinge.add(glow);

const CODE = [
  '// Bonjour, je suis Bryan (Braxelis).',
  '',
  'const bryan = {',
  '  role: "Product Owner Junior",',
  '  chez: "Viessmann Climate Solutions",',
  '  formation: "Développement logiciel et web",',
  '  outils: ["Jira", "Confluence", "Git"],',
  '  ecole: "HETIC, Mastère CTO & Tech Lead",',
  '};',
  '',
  'async function livrer(besoin) {',
  '  const backlog = await cadrer(besoin);',
  '  const produit = await piloter(backlog);',
  '  return deployer(produit);',
  '}',
  'livrer("ton prochain produit");',
];
const TOTAL = CODE.reduce((s, l) => s + l.length, 0);
const TOK = /(\/\/.*$|"[^"]*"|\b(?:const|async|function|await|return|true)\b|\b\w+(?=\())/g;
const tokColor = t => t.startsWith('//') ? '#6e7681' : t.startsWith('"') ? '#a5d6ff'
  : /^(const|async|function|await|return|true)$/.test(t) ? '#ff7b72' : '#d2a8ff';
let typed = -1;

function drawScreen(n) {
  typed = n;
  const W = sc.width, H = sc.height;
  sx.fillStyle = '#0d1117'; sx.fillRect(0, 0, W, H);
  sx.fillStyle = '#161b22'; sx.fillRect(0, 0, W, 78);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { sx.fillStyle = c; sx.beginPath(); sx.arc(44 + i * 34, 39, 11, 0, 7); sx.fill(); });
  sx.fillStyle = '#0d1117'; sx.fillRect(170, 16, 250, 62);
  sx.fillStyle = '#e6edf3'; sx.font = '500 26px "JetBrains Mono", monospace'; sx.fillText('bryan.ts', 196, 56);
  sx.font = '34px "JetBrains Mono", monospace';
  let left = n, y = 150, cx = 150, cy = 150;
  CODE.forEach((line, i) => {
    sx.fillStyle = '#3d444d'; sx.textAlign = 'right'; sx.fillText(String(i + 1), 100, y); sx.textAlign = 'left';
    if (left > 0) {
      const shown = line.slice(0, left); left -= line.length;
      let x = 150, last = 0;
      const paint = (txt, col) => { sx.fillStyle = col; sx.fillText(txt, x, y); x += sx.measureText(txt).width; };
      for (const m of shown.matchAll(TOK)) {
        if (m.index > last) paint(shown.slice(last, m.index), '#e6edf3');
        paint(m[0], tokColor(m[0])); last = m.index + m[0].length;
      }
      if (last < shown.length) paint(shown.slice(last), '#e6edf3');
      cx = x; cy = y;
    }
    y += 50;
  });
  sx.fillStyle = '#2997ff'; sx.fillRect(cx + 2, cy - 30, 18, 40);
  screenTex.needsUpdate = true;
}

/* Soft contact shadow under the laptop */
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = -.07; laptop.add(sh);
}

/* Skills orb: wire sphere + one node per skill, grouped by category */
const orb = new THREE.Group(); scene.add(orb);
const R = 1;
orb.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(R, 2)),
  new THREE.LineBasicMaterial({ color: 0x2997ff, transparent: true, opacity: .16 })));
orb.add(new THREE.Mesh(new THREE.SphereGeometry(R * .985, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0x050a14, metalness: .3, roughness: .5, transparent: true, opacity: .85 })));
const labelBox = $('#labels');
const nodes = [];
const nodeGeo = new THREE.SphereGeometry(.026, 16, 12);
catEls.forEach((li, k) => {
  $$('ul li', li).forEach((s, j) => {
    const phi = k * Math.PI / 2 + ((j % 3) - 1) * .46;
    const lat = (Math.floor(j / 3) - .5) * .72 + ((j % 3) === 1 ? .12 : 0);
    const p = new THREE.Vector3(Math.cos(lat) * Math.sin(phi), Math.sin(lat), Math.cos(lat) * Math.cos(phi)).multiplyScalar(R * 1.01);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.Mesh(nodeGeo, mat); mesh.position.copy(p); orb.add(mesh);
    const el = document.createElement('span'); el.textContent = s.textContent; labelBox.appendChild(el);
    nodes.push({ k, p, mesh, el });
  });
});

/* ---------- Frame ---------- */
let sy = scrollY, lastSy = -1, dirty = true, rotY = 0, activeK = -1, lastT = performance.now();
const T0 = new THREE.Vector3(0, 1.95, 0);
const OFF0 = new THREE.Vector3(0, 2.3, 8.6), OFF1 = new THREE.Vector3(0, 1.35, 6.1);
const LOOK = new THREE.Vector3(), tgt = new THREE.Vector3(), off = new THREE.Vector3(), S = new THREE.Vector3();
const v = new THREE.Vector3(), w = new THREE.Vector3(), toCam = new THREE.Vector3();

function sizeGL() {
  if (!renderer) return;
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
}

function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  sy = reduce ? scrollY : lerp(sy, scrollY, 1 - Math.exp(-dt * 11));
  if (Math.abs(sy - scrollY) < .3) sy = scrollY;

  const hp = prog(geo.hero, sy);
  const sEnter = enter(geo.skills, sy), sp = prog(geo.skills, sy);
  const pEnter = enter(geo.projects, sy);

  /* Hero captions */
  for (const c of caps) {
    const d = (c.b - c.a) * .25;
    const fin = c.a === 0 ? 1 : smooth(range(c.a, c.a + d, hp));
    const fout = 1 - smooth(range(c.b - d, c.b, hp));
    const o = Math.min(fin, fout);
    c.el.style.opacity = o.toFixed(3);
    c.el.style.transform = reduce ? '' : `translateY(${((1 - fin) * 28 - (1 - fout) * 28).toFixed(1)}px)`;
    c.el.style.visibility = o < .01 ? 'hidden' : 'visible';
  }
  hint.style.opacity = hp < .02 ? 1 : 0;
  const meIn = reduce ? 1 : smooth(range(.12, .3, hp));
  me.style.opacity = meIn.toFixed(3);
  me.style.transform = reduce ? '' : `translateY(${((1 - meIn) * -12).toFixed(1)}px) scale(${(.96 + .04 * meIn).toFixed(3)})`;

  /* Active skill category */
  const k = Math.min(3, Math.floor(sp * 4));
  if (k !== activeK) { activeK = k; catEls.forEach((li, i) => li.classList.toggle('on', i === k)); dirty = true; }

  /* Project rail */
  if (pinRail) {
    const pp = prog(geo.projects, sy);
    track.style.transform = `translate3d(${(-pp * Math.max(0, track.scrollWidth - vw)).toFixed(1)}px,0,0)`;
  }

  if (!renderer) { requestAnimationFrame(frame); return; }

  /* Laptop timeline */
  const open = reduce ? 1 : ease(range(.1, .42, hp));
  const theta = lerp(Math.PI / 2, -.22, open);
  hinge.rotation.x = theta;
  laptop.rotation.y = reduce ? 0 : lerp(-.85, 0, ease(range(0, .46, hp)));
  laptop.rotation.x = reduce ? 0 : lerp(.28, 0, ease(range(0, .46, hp)));
  const light = reduce ? 1 : ease(range(.28, .5, hp));
  screenMat.color.setScalar(light);
  glow.intensity = light * 2.5;
  const n = reduce ? TOTAL : Math.round(range(.44, .8, hp) * TOTAL);
  if (n !== typed) drawScreen(n);

  /* Camera: wide shot -> dolly toward the screen */
  const zoom = reduce ? 0 : ease(range(.56, .96, hp));
  const aspect = vw / vh, scale = aspect < 1 ? Math.min(2.3, 1.2 / aspect) : 1;
  S.set(0, .09 + SCREEN_Y * Math.cos(-.22), -1.1 + SCREEN_Y * Math.sin(-.22));
  LOOK.copy(S); LOOK.y -= .32;
  tgt.copy(T0).lerp(LOOK, zoom);
  off.copy(OFF0).lerp(OFF1, zoom).multiplyScalar(scale);
  camera.position.copy(tgt).add(off);
  camera.lookAt(tgt);

  /* Scroll the 3D with the page: laptop leaves, orb arrives, orb leaves */
  const dist = off.length(), visH = 2 * dist * FOV_T, visW = visH * aspect;
  laptop.position.y = sEnter * visH * 1.1;
  laptop.visible = sEnter < 1;
  const wide = aspect > 1;
  orb.position.set(S.x + (wide ? visW * .2 : 0), S.y + (wide ? 0 : visH * .17) - (1 - sEnter) * visH * 1.1 + pEnter * visH * 1.1, S.z);
  orb.scale.setScalar(wide ? 1 : .9);
  orb.visible = sEnter > 0 && pEnter < 1;
  orb.rotation.x = .22;
  const target = -k * Math.PI / 2 + (reduce ? 0 : (sp * 4 - k - .5) * .3);
  rotY += (target - rotY) * (reduce ? 1 : 1 - Math.exp(-dt * 5));
  orb.rotation.y = rotY;
  const settling = Math.abs(target - rotY) > 1e-4;

  /* Labels follow their node on screen */
  const orbVis = orb.visible ? smooth(range(.55, .95, sEnter)) * (1 - smooth(range(.05, .45, pEnter))) : 0;
  labelBox.style.visibility = orbVis > 0 ? 'visible' : 'hidden';
  if (orbVis > 0) {
    orb.updateMatrixWorld(true);
    toCam.copy(camera.position).sub(orb.position).normalize();
    for (const nd of nodes) {
      v.copy(nd.p).applyMatrix4(orb.matrixWorld);
      const facing = w.copy(v).sub(orb.position).normalize().dot(toCam);
      const on = nd.k === k;
      nd.mesh.material.color.set(on ? 0x2997ff : 0xffffff);
      const o = orbVis * smooth(range(-.1, .5, facing)) * (on ? 1 : .4);
      v.project(camera);
      const x = (v.x * .5 + .5) * vw, y = (-v.y * .5 + .5) * vh;
      nd.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-150%)`;
      nd.el.style.opacity = o.toFixed(3);
      nd.el.classList.toggle('on', on);
    }
  }

  if (dirty || settling || sy !== lastSy) renderer.render(scene, camera);
  lastSy = sy; dirty = false;
  requestAnimationFrame(frame);
}

/* ---------- Reveal on enter ---------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -12% 0px' });
$$('.timeline li, .path > h2, .contact > *').forEach(el => { el.classList.add('rv'); io.observe(el); });

addEventListener('resize', layout);
document.fonts.load('34px "JetBrains Mono"').finally(() => { typed = -1; dirty = true; });
layout();
requestAnimationFrame(frame);
