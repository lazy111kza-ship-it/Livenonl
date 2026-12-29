import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';


const TEX = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/';

function createSpace(scene, manager) {
  const loader = new THREE.TextureLoader(manager);
  const load = (name) => {
    const t = loader.load(TEX + name);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // ကြယ် (နည်းနည်းပဲ)
  const pos = [];
  for (let i = 0; i < 500; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(400);
    pos.push(v.x, v.y, v.z);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xaab4c8, size: 1.2, sizeAttenuation: false
  })));

  // ကမ္ဘာ
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(60, 64, 64),
    new THREE.MeshStandardMaterial({ map: load('earth_atmos_2048.jpg'), roughness: 1 })
  );
  earth.position.y = -75;
  scene.add(earth);

  // တိမ်
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(60.5, 64, 64),
    new THREE.MeshStandardMaterial({ map: load('earth_clouds_1024.png'), transparent: true, depthWrite: false })
  );
  clouds.position.copy(earth.position);
  scene.add(clouds);

  // လေထုအပြာရောင် (Fresnel glow Shader)
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(63, 64, 64),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.BackSide,
      vertexShader: `
        varying vec3 n; varying vec3 v;
        void main(){
          vec4 p = modelViewMatrix * vec4(position,1.0);
          n = normalize(normalMatrix * normal);
          v = normalize(-p.xyz);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n; varying vec3 v;
        void main(){
          float i = pow(clamp(dot(-n, v) / 0.31, 0.0, 1.0), 2.0);
          gl_FragColor = vec4(0.25, 0.55, 1.0, i);
        }`
    })
  );
  glow.position.copy(earth.position);
  scene.add(glow);

  // လ
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(4, 48, 48),
    new THREE.MeshBasicMaterial({ map: load('moon_1024.jpg') })
  );
  moon.position.set(38, 18, -55);
  scene.add(moon);

  // အလင်း: လရောင် + အောက်က Earthshine
  const moonLight = new THREE.DirectionalLight(0xfff2df, 2.2);
  moonLight.position.copy(moon.position);
  const earthShine = new THREE.DirectionalLight(0x4d8dff, 1.4);
  earthShine.position.set(0, -10, 4);
  scene.add(moonLight, earthShine, new THREE.AmbientLight(0x223044, 0.8));

  return function update(dt) {
    earth.rotation.y += dt * 0.008;
    clouds.rotation.y += dt * 0.012;
  };
}


const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(4, 14, 32);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 18;
controls.maxDistance = 55;
controls.maxPolarAngle = Math.PI * 0.6;

const status = document.getElementById('status');
const manager = new THREE.LoadingManager();
manager.onLoad = () => (status.textContent = 'ဆွဲလှည့်ကြည့်ပါ');
manager.onError = () => (status.textContent = 'ပုံတချို့ မတက်ပါ။ အင်တာနက်စစ်ပြီး ပြန်ဖွင့်ပါ');

const updateSpace = createSpace(scene, manager);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const updateDiorama = createDiorama(scene);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  updateSpace(dt);
  updateDiorama(clock.elapsedTime);
  controls.update();
  renderer.render(scene, camera);
});

function createDiorama(scene) {
  const root = new THREE.Group(); scene.add(root);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const grain = (base) => canvasTex(256, 256, g => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = Math.random() > .5 ? 'rgba(0,0,0,.22)' : 'rgba(255,220,170,.12)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 8 + Math.random() * 40);
    }
  });
  const wood = std(0xffffff, { map: grain('#6b4226') }), dark = std(0x4a2d1a), end = std(0xb08050);
  const stone = std(0x77746c, { flatShading: true });
  const add = (geo, mat, x, y, z, p = root) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true; p.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
  const cyl = (a, b, h, mat, x, y, z, p, s = 10) => add(new THREE.CylinderGeometry(a, b, h, s), mat, x, y, z, p);
  const ball = (r, mat, x, y, z, p) => add(new THREE.IcosahedronGeometry(r, 1), mat, x, y, z, p);

  // ကျွန်း + ဘောင်စာသား
  cyl(10, 10, .3, std(0x3d5222), 0, -.15, 0, root, 72);
  const rimTex = canvasTex(4096, 160, g => {
    g.fillStyle = '#0d2a1c'; g.fillRect(0, 0, 4096, 160);
    g.fillStyle = '#d9b45a'; g.fillRect(0, 8, 4096, 7); g.fillRect(0, 145, 4096, 7);
    g.font = '64px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) g.fillText('✦  NEO STUDIO  ✦', 512 + i * 1024, 82);
  });
  rimTex.offset.x = .125;
  add(new THREE.CylinderGeometry(10.15, 10.15, 1.1, 96, 1, true), std(0xffffff, { map: rimTex, roughness: .5, emissive: 0xffffff, emissiveMap: rimTex, emissiveIntensity: .25 }), 0, -.55, 0);
  const rg = new THREE.CylinderGeometry(9.9, 1.2, 6, 40, 8);
  const p = rg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 2.9) continue;
    const k = 1 + .18 * Math.sin(x * 2.1 + y * 3) * Math.cos(z * 1.7 - y);
    p.setXYZ(i, x * k, y + .35 * Math.sin(x * 1.5 + z * 2), z * k);
  }
  rg.computeVertexNormals();
  add(rg, std(0x4a362a, { flatShading: true }), 0, -4, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    ball(.25 + (i % 3) * .2, stone, Math.cos(a) * 8, -4 - (i % 4), Math.sin(a) * 8);
    cyl(.05, .01, 2.5, dark, Math.cos(a) * 8.8, -2.2, Math.sin(a) * 8.8);
  }

  // မြက်
  const n = 2500, grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .3, 3), std(0x5f7d2e), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * 9.7, a = Math.random() * 7;
    o.position.set(Math.cos(a) * r, .1, Math.sin(a) * r);
    o.scale.setScalar(.5 + Math.random()); o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
  }
  root.add(grass);

  // Log cabin
  const cab = new THREE.Group(); cab.position.set(.6, .2, -2); cab.rotation.y = -.35; root.add(cab);
  const log = (len, x, y, z, alongZ) => {
    const m = add(new THREE.CylinderGeometry(.19, .19, len, 10), [wood, end, end], x, y, z, cab);
    if (alongZ) m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2;
  };
  for (let i = 0; i < 10; i++) {
    const y = .35 + i * .34;
    log(6.8, 0, y, 2.2); log(6.8, 0, y, -2.2);
    log(4.9, -3.1, y + .17, 0, true); log(4.9, 3.1, y + .17, 0, true);
  }
  for (let y = 3.75; y < 6; y += .34) {
    const len = 6.8 * (6.3 - y) / 2.9; log(len, 0, y, 2.2); log(len, 0, y, -2.2);
  }
  const slope = Math.atan2(3.1, 4.1), L = Math.hypot(4.1, 3.1);
  const sh = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .08, .42), std(0xffffff, { map: grain('#6a4a32') }), 2 * 13 * 18);
  let k = 0;
  for (const s of [-1, 1]) {
    const b = box(L, .12, 7.4, dark, s * 2.05, 4.8, .7, cab); b.rotation.z = -s * slope;
    for (let r = 0; r < 13; r++) for (let c = 0; c < 18; c++) {
      const t = (r + .5) / 13;
      o.scale.setScalar(1); o.position.set(s * (4.1 * (1 - t) + .07), 3.25 + 3.1 * t + .09, -2.8 + c * .41 + (r % 2) * .15);
      o.rotation.set(0, 0, -s * (slope - .07)); o.updateMatrix(); sh.setMatrixAt(k++, o.matrix);
    }
  }
  sh.castShadow = true; cab.add(sh);
  log(7.6, 0, 6.38, .7, true);

  // မီးခိုးခေါင်းတိုင်
  for (let i = 0; i < 40; i++)
    box(.42, .24, .42, stone, -1.8 + (i % 2) * .42, 4.6 + Math.floor(i / 4) * .25, -1.2 + Math.floor(i / 2 % 2) * .42, cab);
  const smoke = [...Array(8)].map(() => ball(.25, std(0x999999, { transparent: true, opacity: .2, depthWrite: false }), 0, 0, 0, cab));
  smoke.forEach(s => (s.castShadow = false));

  // တံခါး၊ ပြတင်း
  const glow = std(0xffb04d, { emissive: 0xff8a1f, emissiveIntensity: 1.3 });
  box(1.3, 2.3, .12, std(0xffffff, { map: grain('#553018') }), 0, 1.35, 2.42, cab);
  ball(.08, std(0xd9b45a, { metalness: .8, roughness: .3 }), .45, 1.3, 2.52, cab);
  for (const x of [-2, 2]) {
    box(1.25, 1.25, .1, glow, x, 1.9, 2.42, cab);
    for (const d of [-.65, 0, .65]) { box(.1, 1.4, .1, dark, x + d, 1.9, 2.5, cab); box(1.4, .1, .1, dark, x, 1.9 + d, 2.5, cab); }
  }

  // Porch
  box(7, .25, 2, wood, 0, .18, 3.3, cab);
  for (let i = 0; i < 2; i++) box(2, .14, .4, wood, 0, .15 - i * .1, 4.5 + i * .4, cab);
  for (const x of [-3.2, 3.2]) {
    cyl(.17, .17, 3.2, wood, x, 1.8, 4.1, cab);
    box(.22, .35, .22, glow, x, 2.55, 4.36, cab); cyl(0, .22, .18, dark, x, 2.82, 4.36, cab, 4);
  }
  for (let x = -3.1; x <= 3.1; x += .31) if (Math.abs(x) > 1.1) cyl(.045, .045, .8, wood, x, .7, 4.1, cab);
  for (const x of [-2.15, 2.15]) box(2.1, .12, .14, wood, x, 1.12, 4.1, cab);
  box(1.6, .12, .55, wood, 2, .75, 2.9, cab); box(1.6, .5, .1, wood, 2, 1.15, 2.65, cab);
  log(6.8, 0, 3.4, 4.1);
  const sign = (text) => canvasTex(256, 256, g => {
    g.fillStyle = '#5a371f'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = g.fillStyle = '#ffd76a'; g.lineWidth = 10; g.strokeRect(18, 18, 220, 220);
    g.font = 'bold 76px Georgia'; g.textAlign = 'center'; g.fillText(text, 128, 155);
  });
  const badge = sign('NEO');
  const med = cyl(.55, .55, .12, [std(0xc9a14a), std(0xffffff, { map: badge }), dark], 0, 4.7, 2.5, cab, 32);
  med.rotation.x = Math.PI / 2;

  // NEO ဆိုင်းဘုတ်
  cyl(.14, .14, 4, wood, -8, 2, 1); box(2.4, .18, .18, wood, -7, 3.8, 1);
  const st = sign('NEO');
  box(1.6, 1.6, .12, std(0xffffff, { map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .6 }), -6.7, 2.7, 1);

  // ထင်းရှူးပင်
  const leaf = std(0x1f4228, { flatShading: true });
  for (const [x, z, s] of [[-7,-4,1.2],[-4.5,-7,1.4],[-1,-8.4,1.1],[3,-8,1.3],[6,-6,1.5],[8,-2.5,1],[-8.5,-1,.8]]) {
    cyl(.15 * s, .25 * s, 2 * s, dark, x, s, z);
    for (let i = 0; i < 6; i++) cyl(0, (1.5 - i * .2) * s, 1.3 * s, leaf, x, (1.5 + i * .65) * s, z, root, 9);
  }

  // ပန်းစိုက်ခင်း
  const petals = [0xf2a7c3, 0xf5e6a3, 0xb9a7ff].map(c => std(c));
  for (const [x, z] of [[3.6, 5.8], [7, -.2], [-3.6, 2.2]]) {
    box(2.6, .5, 1.2, wood, x, .25, z);
    for (let i = 0; i < 14; i++) {
      const fx = x - 1.1 + (i % 7) * .37, fz = z - .25 + Math.floor(i / 7) * .5;
      cyl(.02, .02, .7, leaf, fx, .8, fz); ball(.13, petals[i % 3], fx, 1.15, fz); ball(.2, leaf, fx, .6, fz);
    }
  }

  // ကျောက်လမ်း + ကျောက်တုံး
  for (let i = 0; i < 40; i++) {
    const s = cyl(.33, .36, .08, stone, (i % 3 - 1) * .7 + Math.sin(i) * .2, .05, 2.6 + i * .18, root, 7);
    s.rotation.y = i;
  }
  for (const [x, z] of [[-4, 4], [5, 2], [8, 3], [-5, -4]]) ball(.6, stone, x, .25, z).scale.y = .6;

  // ခြံစည်းရိုး + ရေကန်
  const fence = [[-9, 0], [-8, 3.5], [-6, 6], [-2.5, 6.8]];
  fence.forEach(([x, z], i) => {
    cyl(.11, .13, 1.4, wood, x, .7, z);
    if (!i) return;
    const [a, b] = fence[i - 1], dx = x - a, dz = z - b;
    for (const y of [.55, 1.05]) box(Math.hypot(dx, dz), .12, .1, wood, (x + a) / 2, y, (z + b) / 2).rotation.y = -Math.atan2(dz, dx);
  });
  box(1.8, .5, .7, wood, -4.3, .25, 5.6); box(1.6, .05, .5, std(0x3a6f9a, { roughness: .15 }), -4.3, .52, 5.6);

  // နွား
  const cow = new THREE.Group(); cow.position.set(-5.6, 0, 3.4); cow.rotation.y = .5; root.add(cow);
  const brown = std(0x8a4a25), white = std(0xeee6da);
  const cap = (r, l, mat, x, y, z) => add(new THREE.CapsuleGeometry(r, l, 6, 12), mat, x, y, z, cow);
  cap(.6, 1.1, brown, 0, 1.35, 0).rotation.z = Math.PI / 2;
  ball(.45, white, .15, 1.4, .25, cow).scale.set(1.2, 1, .7);
  for (const x of [-.6, .6]) for (const z of [-.32, .32]) { cap(.13, .7, white, x, .48, z); cyl(.14, .15, .14, dark, x, .08, z, cow); }
  cap(.28, .4, brown, 1.1, 1.7, 0).rotation.z = -.8;
  const head = new THREE.Group(); head.position.set(1.45, 1.95, 0); head.rotation.y = -.6; cow.add(head);
  ball(.38, white, 0, 0, 0, head); ball(.24, std(0xd9a08c), .3, -.2, 0, head);
  for (const z of [-1, 1]) {
    ball(.05, dark, .34, .1, z * .17, head);
    ball(.18, brown, -.05, .08, z * .42, head).scale.set(.5, .6, 1.4);
    cyl(0, .07, .3, std(0xd8cfae), 0, .4, z * .2, head).rotation.x = z * .5;
  }
  cyl(.04, .03, 1, brown, -1.25, 1.1, 0, cow).rotation.z = -.25;

  // မီးဖို
  for (let i = 0; i < 12; i++) ball(.24, stone, 5.6 + Math.cos(i * .52) * .9, .15, 3.8 + Math.sin(i * .52) * .9);
  for (let i = 0; i < 3; i++) { const l = cyl(.1, .1, 1.2, dark, 5.6, .2, 3.8); l.rotation.set(0, i * 1.05, Math.PI / 2); }
  const flames = [0xff5a00, 0xff9a1f, 0xffe27a].map((c, i) =>
    add(new THREE.ConeGeometry(.45 - i * .13, 1.2 - i * .2, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false }), 5.6, .75, 3.8));
  const fire = new THREE.PointLight(0xff7a20, 25, 10, 2); fire.position.set(5.6, 1.4, 3.8); root.add(fire);
  const porch = new THREE.PointLight(0xffa640, 18, 9, 2); porch.position.set(0, 2.6, 3.8); cab.add(porch);

  const key = new THREE.DirectionalLight(0xffe6c4, 1.8); key.position.set(12, 22, 16); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.001;
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 });
  scene.add(key);

  return t => {
    root.position.y = Math.sin(t * .6) * .25;
    flames.forEach((f, i) => { f.scale.y = 1 + .18 * Math.sin(t * 9 + i * 2); f.rotation.y = t * (i + 1); });
    fire.intensity = 25 + Math.sin(t * 13) * 4;
    head.rotation.z = Math.sin(t * .8) * .08;
    smoke.forEach((s, i) => { const u = (t * .12 + i / 8) % 1; s.position.set(-1.6 + u * .8, 7.2 + u * 2.5, -1); s.scale.setScalar(.5 + u * 1.5); });
  };
}
