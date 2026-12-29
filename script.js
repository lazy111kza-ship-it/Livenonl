import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------------------------------------------------------------------------
// Constants, Brand Assets & Palette
// ---------------------------------------------------------------------------
const NEO_LOGO_URL =
  'https://raw.githubusercontent.com/lazy111kza-ship-it/ncs/main/20261118_153013_0000.png';
const CANNABIS_GLB_URL =
  'https://raw.githubusercontent.com/lazy111kza-ship-it/Glbk/main/small_cannabis_plant.glb';

const ICING_COLORS = [
  { name: 'Cream White', hex: '#fffaf0' },
  { name: 'NEO Gold', hex: '#f5b82e' },
  { name: 'Deep Kush Green', hex: '#274224' },
  { name: 'Dark Purple Haze', hex: '#3e224a' },
  { name: 'Forest Moss', hex: '#3a5f32' },
  { name: 'Amber Resin', hex: '#c87d28' },
  { name: 'Frosty Sage', hex: '#6c8c69' },
  { name: 'Dark Espresso', hex: '#382418' },
];

const HOUSE = {
  W: 3.2,
  D: 2.6,
  H: 1.95,
  P: 3.45,
  T: 0.22,
  overhangX: 0.44,
  overhangZ: 0.34,
  roofThick: 0.2,
};
HOUSE.slopeAngle = Math.atan2(HOUSE.P - HOUSE.H, HOUSE.W / 2);
HOUSE.halfSpan = Math.hypot(HOUSE.W / 2, HOUSE.P - HOUSE.H);
HOUSE.roofLen = HOUSE.halfSpan + HOUSE.overhangX;
HOUSE.roofDepth = HOUSE.D + HOUSE.overhangZ * 2;

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene-canvas');
const sceneFade = document.getElementById('scene-fade');
const liveStatus = document.getElementById('live-status');
const brandTitle = document.getElementById('brand-title');
const brandSubtitle = document.getElementById('brand-subtitle');
const modeHint = document.getElementById('mode-hint');
const subOptions = document.getElementById('sub-options');
const colorGroup = document.getElementById('color-group');
const sizeGroup = document.getElementById('size-group');
const candyGroup = document.getElementById('candy-group');
const exteriorDock = document.getElementById('exterior-dock');
const interiorDock = document.getElementById('interior-dock');
const btnUndo = document.getElementById('btn-undo');
const btnReset = document.getElementById('btn-reset');
const btnLights = document.getElementById('btn-lights');
const btnSnow = document.getElementById('btn-snow');
const btnSpin = document.getElementById('btn-spin');
const btnView = document.getElementById('btn-view');
const btnMagic = document.getElementById('btn-magic');
const btnPhoto = document.getElementById('btn-photo');
const btnSound = document.getElementById('btn-sound');
const btnNeoStyle = document.getElementById('btn-neo-style');
const btnLoungeNeon = document.getElementById('btn-lounge-neon');
const btnExitHouse = document.getElementById('btn-exit-house');
const doorKeyModal = document.getElementById('door-key-modal');
const btnKeyAccept = document.getElementById('btn-key-accept');
const btnKeyCancel = document.getElementById('btn-key-cancel');

// ---------------------------------------------------------------------------
// App State
// ---------------------------------------------------------------------------
const state = {
  tool: 'orbit',
  color: ICING_COLORS[0].hex,
  icingRadius: 0.09,
  candyType: 'kush',
  lightsOn: true,
  snowOn: true,
  soundOn: false,
  neoStyle: false,
  autoSpin: !REDUCED_MOTION,
  moodMix: 1,
  viewIndex: 0,
  inInterior: false,
  transitioning: false,
  loungeNeonOn: true,
};

const EXTERIOR_VIEWS = [
  { name: 'Front 3/4', pos: new THREE.Vector3(5.85, 4.2, 8.05), target: new THREE.Vector3(0, 1.32, 0.12) },
  { name: 'Front Door', pos: new THREE.Vector3(0.45, 1.45, 4.65), target: new THREE.Vector3(0, 0.95, 1.2) },
  { name: 'Rooftop Overview', pos: new THREE.Vector3(-4.2, 7.6, 5.8), target: new THREE.Vector3(0, 1.4, 0) },
  { name: 'Back Garden', pos: new THREE.Vector3(-4.9, 3.85, -7.8), target: new THREE.Vector3(0, 1.38, 0) },
];

const INTERIOR_VIEWS = [
  { name: 'Cozy Lounge', pos: new THREE.Vector3(2.85, 1.95, 2.95), target: new THREE.Vector3(-0.3, 1.15, -1.2) },
  { name: 'Fireplace Close-up', pos: new THREE.Vector3(0.15, 1.35, 1.45), target: new THREE.Vector3(0, 1.05, -3.5) },
  { name: 'Neon Wall & Table', pos: new THREE.Vector3(-2.65, 1.85, 2.35), target: new THREE.Vector3(1.4, 1.25, -0.5) },
  { name: 'Exit Door View', pos: new THREE.Vector3(-1.2, 1.65, -2.0), target: new THREE.Vector3(0, 1.35, 3.8) },
];

let cameraLerp = null;
const history = [];
const dropAnims = [];
const paintTargets = [];
const doorClickTargets = [];
const exitDoorTargets = [];
const windowGlassMaterials = [];
const fairyBulbs = [];
const smokePuffs = [];
const exteriorLights = [];
const interiorLights = [];
const interiorNeonMats = [];
const fireplaceFlames = [];
let interiorFireLight = null;
let interiorCandleFlame = null;
let interiorCandleLight = null;
let interiorEmbers = null;
let interiorPlantAnchors = [];
let loadedCannabisScene = null;

let doorPivot = null;
let doorTargetAngle = 0;
let doorCurrentAngle = 0;
let lanternGlowLight = null;
let lanternGlassMat = null;
let neoLogoLight = null;
let weedLogoLight = null;
let moonMat = null;

// ---------------------------------------------------------------------------
// Tiny Helpers
// ---------------------------------------------------------------------------
function announce(msg) {
  liveStatus.textContent = '';
  requestAnimationFrame(() => {
    liveStatus.textContent = msg;
  });
}

function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

// ---------------------------------------------------------------------------
// Optional Web Audio Synthesizer
// ---------------------------------------------------------------------------
class CraftAudio {
  constructor() {
    this.ctx = null;
  }
  ensure() {
    if (!state.soundOn) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  playBudDrop() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 320 + Math.random() * 140;
    osc.frequency.setValueAtTime(base * 1.15, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.085);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
  playIcingTick() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
  playErase() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
  playChime() {
    const ctx = this.ensure();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }
}
const audio = new CraftAudio();

// ---------------------------------------------------------------------------
// Scene, Renderer, Camera & Controls
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x10182a, 0.032);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5.9, 4.35, 8.2);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.set(0, 1.32, 0.12);
controls.minDistance = 4.2;
controls.maxDistance = 16.5;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minPolarAngle = 0.16;
controls.autoRotate = state.autoSpin;
controls.autoRotateSpeed = 0.55;
controls.addEventListener('start', () => {
  cameraLerp = null;
});

// ---------------------------------------------------------------------------
// Shared High-Detail Botanical Cannabis Leaf Canvas Helper
// ---------------------------------------------------------------------------
function drawCannabisLeaf(ctx, cx, cy, R, neonMode = false) {
  const pivotX = cx;
  const pivotY = cy + R * 0.2;

  ctx.save();
  ctx.translate(pivotX, pivotY);

  ctx.beginPath();
  ctx.moveTo(0, R * 0.02);
  ctx.quadraticCurveTo(R * 0.035, R * 0.16, R * 0.015, R * 0.29);
  ctx.lineWidth = Math.max(2, R * 0.038);
  ctx.lineCap = 'round';
  ctx.strokeStyle = neonMode ? '#65ff98' : '#6db356';
  ctx.stroke();

  const blades = [
    { ang: 0, len: 0.98, width: 0.175, teeth: 8 },
    { ang: -0.56, len: 0.85, width: 0.165, teeth: 7 },
    { ang: 0.56, len: 0.85, width: 0.165, teeth: 7 },
    { ang: -1.16, len: 0.65, width: 0.15, teeth: 6 },
    { ang: 1.16, len: 0.65, width: 0.15, teeth: 6 },
    { ang: -1.84, len: 0.39, width: 0.135, teeth: 4 },
    { ang: 1.84, len: 0.39, width: 0.135, teeth: 4 },
  ];

  function traceBlade(L, W, teeth) {
    const env = (t) => Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.76) * W * L;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i < teeth; i++) {
      const t0 = 0.1 + (i / teeth) * 0.82;
      const t1 = 0.1 + ((i + 0.58) / teeth) * 0.82;
      const t2 = 0.1 + ((i + 1) / teeth) * 0.82;
      ctx.lineTo(env(t0) * 0.72, -t0 * L);
      ctx.lineTo(env(t1) * 1.18, -(t1 + 0.038) * L);
      if (i === teeth - 1) ctx.lineTo(0, -L);
      else ctx.lineTo(env(t2) * 0.76, -t2 * L);
    }
    for (let i = teeth - 1; i >= 0; i--) {
      const t0 = 0.1 + (i / teeth) * 0.82;
      const t1 = 0.1 + ((i + 0.58) / teeth) * 0.82;
      const t2 = 0.1 + ((i + 1) / teeth) * 0.82;
      if (i < teeth - 1) ctx.lineTo(-env(t2) * 0.76, -t2 * L);
      ctx.lineTo(-env(t1) * 1.18, -(t1 + 0.038) * L);
      ctx.lineTo(-env(t0) * 0.72, -t0 * L);
    }
    ctx.closePath();
  }

  blades.forEach((b) => {
    const L = R * b.len;
    ctx.save();
    ctx.rotate(b.ang);

    if (neonMode) {
      ctx.shadowColor = '#3dff82';
      ctx.shadowBlur = R * 0.14;
      traceBlade(L, b.width, b.teeth);
      ctx.fillStyle = 'rgba(42, 235, 118, 0.22)';
      ctx.fill();
      ctx.lineWidth = Math.max(2.5, R * 0.022);
      ctx.strokeStyle = '#85ffb0';
      ctx.stroke();
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, -L);
      g.addColorStop(0, '#0f3d20');
      g.addColorStop(0.38, '#268443');
      g.addColorStop(0.76, '#58c15d');
      g.addColorStop(1, '#c8f285');

      traceBlade(L, b.width, b.teeth);
      ctx.fillStyle = g;
      ctx.fill();

      ctx.lineWidth = Math.max(1.5, R * 0.011);
      ctx.strokeStyle = 'rgba(245, 204, 102, 0.78)';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -L * 0.94);
      ctx.lineWidth = Math.max(1.2, R * 0.012);
      ctx.strokeStyle = 'rgba(218, 248, 178, 0.58)';
      ctx.stroke();
    }

    ctx.restore();
  });

  ctx.restore();
}

// ---------------------------------------------------------------------------
// High-Res Brand & Neon Sign Textures
// ---------------------------------------------------------------------------
function createPerfectCircleLogoTexture(url) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, size, size);
    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - minSide) / 2;
    const sy = (img.naturalHeight - minSide) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

function createWeedLogoTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  bg.addColorStop(0, '#13331f');
  bg.addColorStop(0.56, '#09160e');
  bg.addColorStop(1, '#050806');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const aura = ctx.createRadialGradient(cx, cy + 20, 10, cx, cy + 20, size * 0.38);
  aura.addColorStop(0, 'rgba(90, 210, 105, 0.38)');
  aura.addColorStop(0.65, 'rgba(40, 140, 68, 0.12)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(245, 196, 81, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 456, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 196, 81, 0.4)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 430, 0, Math.PI * 2);
  ctx.stroke();

  drawCannabisLeaf(ctx, cx, cy - 10, 325, false);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createStonerHouseRoofTexture() {
  const W = 2048;
  const H = 1200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W / 2, H * 0.46, 80, W / 2, H * 0.5, W * 0.58);
    bg.addColorStop(0, '#142f1e');
    bg.addColorStop(0.55, '#0b1810');
    bg.addColorStop(1, '#060a08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(245, 196, 81, 0.9)';
    ctx.lineWidth = 14;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(72, 72, W - 144, H - 144);

    drawCannabisLeaf(ctx, W / 2, 265, 155, false);

    ctx.save();
    ctx.font = '800 262px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 22;
    const g1 = ctx.createLinearGradient(0, 490, 0, 740);
    g1.addColorStop(0, '#fff7d6');
    g1.addColorStop(0.45, '#f5c451');
    g1.addColorStop(1, '#a96e0e');
    ctx.fillStyle = g1;
    ctx.fillText('STONER', W / 2, 622);
    ctx.restore();

    ctx.save();
    ctx.font = '700 182px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 18;
    const g2 = ctx.createLinearGradient(0, 780, 0, 960);
    g2.addColorStop(0, '#f0ffeb');
    g2.addColorStop(0.55, '#9ee39c');
    g2.addColorStop(1, '#4ca65c');
    ctx.fillStyle = g2;
    ctx.fillText('H O U S E', W / 2, 872);
    ctx.restore();

    ctx.font = '600 40px "Plus Jakarta Sans", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(245, 206, 112, 0.88)';
    ctx.fillText('✦   NEO  •  THE NEW STANDARD   ✦', W / 2, 1052);
    tex.needsUpdate = true;
  }

  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

function createLoungeNeonSignTexture() {
  const W = 1536;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 10, 12, 0.82)';
    ctx.fillRect(16, 16, W - 32, H - 32);

    // Outer Neon Gold Frame
    ctx.save();
    ctx.shadowColor = '#ffb938';
    ctx.shadowBlur = 32;
    ctx.strokeStyle = '#ffe596';
    ctx.lineWidth = 8;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.restore();

    // Neon Title: STONER LOUNGE
    ctx.save();
    ctx.font = '800 132px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = 36;
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('STONER LOUNGE', W / 2, 210);
    ctx.restore();

    // Neon Green Subtitle
    ctx.save();
    ctx.font = '700 54px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#28ff78';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#b8ffd0';
    ctx.fillText('✦   NEO  VIP  SANCTUARY   ✦', W / 2, 355);
    ctx.restore();

    tex.needsUpdate = true;
  }

  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

function createNeonLeafSignTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#080c0a';
  ctx.fillRect(0, 0, size, size);

  // Outer glowing emerald ring
  ctx.save();
  ctx.shadowColor = '#25ff70';
  ctx.shadowBlur = 45;
  ctx.strokeStyle = '#9dffbe';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 430, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawCannabisLeaf(ctx, size / 2, size / 2 - 12, 305, true);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createExitNeonTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a0f0c';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#6bff9e';
  ctx.lineWidth = 8;
  ctx.shadowColor = '#28ff78';
  ctx.shadowBlur = 24;
  ctx.strokeRect(14, 14, 484, 164);
  ctx.font = '800 84px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c8ffdb';
  ctx.fillText('EXIT', 256, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRugTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#152920';
  ctx.fillRect(0, 0, s, s);

  // Subtle woven noise
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 196, 81, 0.05)' : 'rgba(0, 0, 0, 0.09)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 3, 2);
  }

  ctx.strokeStyle = '#d49d2a';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, s - 48, s - 48);
  ctx.strokeStyle = 'rgba(245, 206, 110, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, s - 96, s - 96);

  // Center geometric gold diamond
  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.48)';
  ctx.lineWidth = 6;
  ctx.strokeRect(-95, -95, 190, 190);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const neoLogoTex = createPerfectCircleLogoTexture(NEO_LOGO_URL);
const weedLogoTex = createWeedLogoTexture();
const stonerRoofTex = createStonerHouseRoofTexture();
const loungeNeonTex = createLoungeNeonSignTexture();
const neonLeafTex = createNeonLeafSignTexture();
const exitNeonTex = createExitNeonTexture();
const rugTex = createRugTexture();

// ---------------------------------------------------------------------------
// Procedural Surface Textures
// ---------------------------------------------------------------------------
function makeBudBumpTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = (y * s + x) * 4;
      const n = fbm((x / s) * 14, (y / s) * 14, 4);
      const crystal = hash2D(x * 3.1, y * 2.7) > 0.96 ? 1.0 : n * 0.85;
      const v = Math.round(crystal * 255);
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeBasePlaqueTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 192;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function draw() {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.font = '700 72px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(245, 184, 46, 0.55)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f5c451';
    ctx.fillText('✦  NEO • THE NEW STANDARD  ✦', 1024, 98);
    tex.needsUpdate = true;
  }

  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

function makeMoonTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.44, s * 0.42, 20, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0, '#fff7d6');
  g.addColorStop(0.62, '#f5c258');
  g.addColorStop(1, '#c97b1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(145, 76, 14, ${0.06 + Math.random() * 0.1})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 32, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGingerbreadTextures(repeatX = 1.6, repeatY = 1.6) {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colCanvas.width = bumpCanvas.width = size;
  colCanvas.height = bumpCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      const macro = fbm(u * 6 + 3.1, v * 6 + 1.7, 4);
      const mid = fbm(u * 20, v * 20, 3);
      const pores = hash2D(x * 1.13, y * 1.37);
      const porePit = pores > 0.92 ? -0.35 : pores < 0.06 ? 0.14 : 0;
      const base = 0.78 + (macro - 0.5) * 0.28 + (mid - 0.5) * 0.14 + porePit * 0.22;
      const spiceSpeck = pores > 0.985 ? 0.65 : 1.0;

      cImg.data[idx] = Math.min(255, Math.max(0, Math.round(176 * base * spiceSpeck)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(104 * base * spiceSpeck)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(52 * base * spiceSpeck)));
      cImg.data[idx + 3] = 255;

      const h = Math.min(255, Math.max(0, Math.round((mid * 0.65 + macro * 0.25 + porePit * 0.5 + 0.1) * 255)));
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  });
  return { map, bumpMap };
}

function makeWoodTexture(repeatX = 1, repeatY = 1) {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const u = x / w;
      const v = y / h;
      const plank = Math.floor(v * 6);
      const seam = Math.abs((v * 6) % 1);
      const seamDark = seam < 0.025 || seam > 0.975 ? 0.52 : 1.0;
      const warp = fbm(u * 4 + plank * 2.1, v * 10, 3) * 0.65;
      const grain = Math.sin((v * 38 + warp * 9 + plank) * Math.PI) * 0.5 + 0.5;
      const shade = (0.72 + grain * 0.28 + (hash2D(plank, 3) - 0.5) * 0.14) * seamDark;
      img.data[idx] = Math.round(108 * shade);
      img.data[idx + 1] = Math.round(70 * shade);
      img.data[idx + 2] = Math.round(44 * shade);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makeSnowBumpTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = (y * s + x) * 4;
      const n = fbm((x / s) * 10, (y / s) * 10, 3);
      const sparkle = hash2D(x * 2.1, y * 1.9) > 0.988 ? 0.98 : n * 0.72;
      const v = Math.round(sparkle * 255);
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeCandyCaneTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 0, s, s);
  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.rotate(-Math.PI / 4);
  for (let x = -s; x < s; x += 48) {
    ctx.fillStyle = '#d62e3f';
    ctx.fillRect(x, -s, 22, s * 2);
    ctx.fillStyle = '#38a06f';
    ctx.fillRect(x + 28, -s, 6, s * 2);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.2);
  return tex;
}

function makeWindowGlowTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.58, 12, s * 0.5, s * 0.5, s * 0.55);
  g.addColorStop(0, '#fff4b8');
  g.addColorStop(0.45, '#ffbe55');
  g.addColorStop(0.85, '#e87e24');
  g.addColorStop(1, '#a94814');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftCircleTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.65)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------
// Sky Dome, Stars & Golden Full Moon (Exterior)
// ---------------------------------------------------------------------------
const skyUniforms = {
  uTopNight: { value: new THREE.Color('#070a14') },
  uBotNight: { value: new THREE.Color('#1d2740') },
  uTopDay: { value: new THREE.Color('#7aa7d9') },
  uBotDay: { value: new THREE.Color('#f7e4d4') },
  uMix: { value: 1.0 },
};

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(42, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopNight;
      uniform vec3 uBotNight;
      uniform vec3 uTopDay;
      uniform vec3 uBotDay;
      uniform float uMix;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp((normalize(vWorldPos).y + 0.18) / 0.95, 0.0, 1.0);
        h = smoothstep(0.0, 1.0, h);
        vec3 nightCol = mix(uBotNight, uTopNight, h);
        vec3 dayCol = mix(uBotDay, uTopDay, h);
        gl_FragColor = vec4(mix(dayCol, nightCol, uMix), 1.0);
      }
    `,
  })
);
scene.add(skyDome);

moonMat = new THREE.MeshBasicMaterial({
  map: makeMoonTexture(),
  transparent: true,
  opacity: 0.96,
  fog: false,
});
const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.65, 36, 36), moonMat);
moonMesh.position.set(2.8, 5.4, -15.5);
scene.add(moonMesh);

const starCount = 280;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI * 0.46;
  const r = 24 + Math.random() * 10;
  starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
  starPos[i * 3 + 1] = Math.cos(phi) * r + 1.2;
  starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xfff5dc,
  size: 0.22,
  map: makeSoftCircleTexture('rgba(255,248,220,1)', 'rgba(255,248,220,0)'),
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// ---------------------------------------------------------------------------
// Exterior Lighting Rig
// ---------------------------------------------------------------------------
function addExteriorLight(light) {
  scene.add(light);
  exteriorLights.push(light);
  return light;
}

const hemiLight = addExteriorLight(new THREE.HemisphereLight(0x8aa8e8, 0x3b2618, 0.78));

const keyLight = addExteriorLight(new THREE.DirectionalLight(0xffe0a8, 1.45));
keyLight.position.set(-5.5, 8.5, 6.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 26;
keyLight.shadow.camera.left = -6.5;
keyLight.shadow.camera.right = 6.5;
keyLight.shadow.camera.top = 6.5;
keyLight.shadow.camera.bottom = -6.5;
keyLight.shadow.bias = -0.0006;
keyLight.shadow.normalBias = 0.025;

const rimLight = addExteriorLight(new THREE.DirectionalLight(0xffcf99, 0.85));
rimLight.position.set(6.5, 4.5, -6.5);

const porchGlow = addExteriorLight(new THREE.PointLight(0xffa947, 7.5, 8.5, 1.7));
porchGlow.position.set(0, 1.25, 2.35);

const backGlow = addExteriorLight(new THREE.PointLight(0xff9f38, 4.5, 7.5, 1.8));
backGlow.position.set(0, 1.35, -2.35);

const interiorGlow = addExteriorLight(new THREE.PointLight(0xffb85c, 5.0, 6.0, 1.6));
interiorGlow.position.set(0, 1.4, 0);

neoLogoLight = addExteriorLight(new THREE.PointLight(0xf5c85b, 1.4, 4.5, 1.8));
neoLogoLight.position.set(0, 2.55, HOUSE.D / 2 + 0.95);

weedLogoLight = addExteriorLight(new THREE.PointLight(0x88f09c, 1.4, 4.5, 1.8));
weedLogoLight.position.set(0, 2.55, -HOUSE.D / 2 - 0.95);

// ---------------------------------------------------------------------------
// Shared Materials
// ---------------------------------------------------------------------------
const gbWallTex = makeGingerbreadTextures(1.2, 1.1);
const gbRoofTex = makeGingerbreadTextures(1.4, 1.1);
const snowBump = makeSnowBumpTexture();
const budBump = makeBudBumpTexture();
const woodTex = makeWoodTexture(1, 1);
const loungeFloorTex = makeWoodTexture(3.5, 3.2);
const candyCaneTex = makeCandyCaneTexture();
const winGlowTex = makeWindowGlowTexture();

const gingerbreadWallMat = new THREE.MeshStandardMaterial({
  map: gbWallTex.map,
  bumpMap: gbWallTex.bumpMap,
  bumpScale: 0.045,
  roughness: 0.86,
  metalness: 0.02,
});

const gingerbreadRoofMat = new THREE.MeshStandardMaterial({
  map: gbRoofTex.map,
  bumpMap: gbRoofTex.bumpMap,
  bumpScale: 0.055,
  roughness: 0.88,
  metalness: 0.02,
  color: new THREE.Color('#f4e2d0'),
});

const gingerbreadDarkMat = new THREE.MeshStandardMaterial({
  map: gbWallTex.map,
  bumpMap: gbWallTex.bumpMap,
  bumpScale: 0.045,
  roughness: 0.9,
  color: new THREE.Color('#8f542c'),
});

const snowMat = new THREE.MeshPhysicalMaterial({
  color: '#fafbff',
  bumpMap: snowBump,
  bumpScale: 0.03,
  roughness: 0.72,
  sheen: 0.5,
  sheenColor: new THREE.Color('#d8e6ff'),
  sheenRoughness: 0.65,
});

const starterIcingMat = new THREE.MeshPhysicalMaterial({
  color: '#fffbf2',
  roughness: 0.28,
  clearcoat: 0.55,
  clearcoatRoughness: 0.24,
});

const woodMat = new THREE.MeshStandardMaterial({
  map: woodTex,
  roughness: 0.78,
  metalness: 0.05,
});

const goldMetalMat = new THREE.MeshStandardMaterial({
  color: '#f5b82e',
  roughness: 0.22,
  metalness: 0.88,
});

const plaqueBackingMat = new THREE.MeshStandardMaterial({
  color: '#0a140f',
  roughness: 0.55,
  metalness: 0.25,
});

const candyCaneMat = new THREE.MeshPhysicalMaterial({
  map: candyCaneTex,
  roughness: 0.18,
  clearcoat: 0.85,
  clearcoatRoughness: 0.12,
});

const neoLogoPremiumMat = new THREE.MeshPhysicalMaterial({
  map: neoLogoTex,
  emissive: new THREE.Color('#ffffff'),
  emissiveMap: neoLogoTex,
  emissiveIntensity: 0.28,
  roughness: 0.16,
  metalness: 0.06,
  clearcoat: 0.9,
  clearcoatRoughness: 0.1,
});

const weedLogoPremiumMat = new THREE.MeshPhysicalMaterial({
  map: weedLogoTex,
  emissive: new THREE.Color('#ffffff'),
  emissiveMap: weedLogoTex,
  emissiveIntensity: 0.36,
  roughness: 0.14,
  metalness: 0.08,
  clearcoat: 0.92,
  clearcoatRoughness: 0.08,
});

const stonerRoofMat = new THREE.MeshPhysicalMaterial({
  map: stonerRoofTex,
  emissive: new THREE.Color('#ffffff'),
  emissiveMap: stonerRoofTex,
  emissiveIntensity: 0.34,
  roughness: 0.2,
  metalness: 0.12,
  clearcoat: 0.82,
  clearcoatRoughness: 0.14,
});

const fanLeafMat = new THREE.MeshStandardMaterial({
  color: '#1b361a',
  roughness: 0.68,
  side: THREE.DoubleSide,
});
const darkBudMat = new THREE.MeshPhysicalMaterial({
  color: '#253b22',
  bumpMap: budBump,
  bumpScale: 0.065,
  roughness: 0.88,
  sheen: 0.85,
  sheenColor: new THREE.Color('#e6f5e0'),
  sheenRoughness: 0.45,
});
const purpleBudMat = new THREE.MeshPhysicalMaterial({
  color: '#321e3b',
  bumpMap: budBump,
  bumpScale: 0.065,
  roughness: 0.86,
  sheen: 0.9,
  sheenColor: new THREE.Color('#e9d4ff'),
  sheenRoughness: 0.42,
});
const frostyBudMat = new THREE.MeshPhysicalMaterial({
  color: '#395236',
  bumpMap: budBump,
  bumpScale: 0.075,
  roughness: 0.78,
  sheen: 1.0,
  sheenColor: new THREE.Color('#ffffff'),
  sheenRoughness: 0.3,
});
const pistilMat = new THREE.MeshStandardMaterial({
  color: '#d9691e',
  roughness: 0.72,
});

function createWindowGlassMat() {
  const m = new THREE.MeshStandardMaterial({
    map: winGlowTex,
    color: '#ffdb8a',
    emissive: new THREE.Color('#ff9c2a'),
    emissiveMap: winGlowTex,
    emissiveIntensity: 1.55,
    roughness: 0.16,
    metalness: 0.08,
  });
  windowGlassMaterials.push(m);
  return m;
}

const icingMatCache = new Map();
function getIcingMaterial(hex) {
  if (!icingMatCache.has(hex)) {
    icingMatCache.set(
      hex,
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.26,
        metalness: hex.toLowerCase() === '#f5b82e' ? 0.55 : 0.0,
        clearcoat: 0.62,
        clearcoatRoughness: 0.2,
      })
    );
  }
  return icingMatCache.get(hex);
}

// ---------------------------------------------------------------------------
// 3D Cannabis Bud Geometry Factory (Used outside & on interior coffee table)
// ---------------------------------------------------------------------------
const leafletShape = new THREE.Shape();
leafletShape.moveTo(0, 0);
leafletShape.quadraticCurveTo(0.055, 0.16, 0.032, 0.34);
leafletShape.lineTo(0, 0.44);
leafletShape.lineTo(-0.032, 0.34);
leafletShape.quadraticCurveTo(-0.055, 0.16, 0, 0);
const leafletGeo = new THREE.ShapeGeometry(leafletShape, 6);
const calyxGeo = new THREE.DodecahedronGeometry(0.068, 1);
const pistilGeo = new THREE.CylinderGeometry(0.005, 0.002, 0.065, 4);

function createFanLeaf(scale = 1, mat = fanLeafMat) {
  const leaf = new THREE.Group();
  const blades = [
    { ang: 0, len: 1.0 },
    { ang: 0.42, len: 0.86 },
    { ang: -0.42, len: 0.86 },
    { ang: 0.85, len: 0.65 },
    { ang: -0.85, len: 0.65 },
    { ang: 1.28, len: 0.42 },
    { ang: -1.28, len: 0.42 },
  ];
  blades.forEach((b) => {
    const m = new THREE.Mesh(leafletGeo, mat);
    m.rotation.z = b.ang;
    m.rotation.x = 0.22;
    m.scale.set(scale * 0.85, scale * b.len, scale);
    m.castShadow = true;
    leaf.add(m);
  });
  return leaf;
}

function createBudMesh(type) {
  const group = new THREE.Group();
  let mat = darkBudMat;
  if (type === 'purple') mat = purpleBudMat;
  else if (type === 'frost') mat = frostyBudMat;

  const isCola = type === 'cola';
  const count = isCola ? 11 : 7;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const nug = new THREE.Mesh(calyxGeo, mat);
    if (isCola) {
      nug.position.set(
        (Math.random() - 0.5) * 0.08 * (1 - t * 0.5),
        (Math.random() - 0.5) * 0.08 * (1 - t * 0.5),
        0.04 + t * 0.24
      );
      const s = (1.15 - t * 0.45) * 0.92;
      nug.scale.set(s, s, s * 1.15);
    } else {
      const a = (i / count) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.068;
      nug.position.set(
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.05 + (i === 0 ? 0.04 : Math.random() * 0.05)
      );
      const s = 0.82 + Math.random() * 0.35;
      nug.scale.set(s, s, s * 0.9);
    }
    nug.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    nug.castShadow = true;
    nug.receiveShadow = true;
    group.add(nug);

    if (i % 2 === 0) {
      const hair = new THREE.Mesh(pistilGeo, pistilMat);
      hair.position.copy(nug.position).add(new THREE.Vector3(0, 0, 0.045));
      hair.rotation.set(Math.random() * 1.8, Math.random() * 1.8, Math.random() * 1.8);
      group.add(hair);
    }
  }

  if (type === 'leaf') {
    const fl = createFanLeaf(0.55, fanLeafMat);
    fl.position.set(0, -0.04, 0.02);
    group.add(fl);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Root Scene Groups (Exterior vs Interior)
// ---------------------------------------------------------------------------
const worldGroup = new THREE.Group();
scene.add(worldGroup);

const houseGroup = new THREE.Group();
worldGroup.add(houseGroup);

const userGroup = new THREE.Group();
worldGroup.add(userGroup);

const interiorGroup = new THREE.Group();
interiorGroup.visible = false;
scene.add(interiorGroup);

// ---------------------------------------------------------------------------
// Exterior Construction
// ---------------------------------------------------------------------------
let groundTable = null;

function buildBase() {
  const board = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.72, 0.42, 72), woodMat);
  board.position.y = -0.32;
  board.receiveShadow = true;
  board.castShadow = true;
  worldGroup.add(board);

  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(4.57, 0.038, 12, 72), goldMetalMat);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = -0.12;
  worldGroup.add(rimTop);

  const rimBot = new THREE.Mesh(new THREE.TorusGeometry(4.73, 0.038, 12, 72), goldMetalMat);
  rimBot.rotation.x = Math.PI / 2;
  rimBot.position.y = -0.51;
  worldGroup.add(rimBot);

  const plaqueMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.59, 4.74, 0.36, 72, 1, true),
    new THREE.MeshStandardMaterial({
      map: makeBasePlaqueTexture(),
      transparent: true,
      roughness: 0.3,
      metalness: 0.72,
    })
  );
  plaqueMesh.position.y = -0.32;
  plaqueMesh.rotation.y = Math.PI;
  worldGroup.add(plaqueMesh);

  const snowGeo = new THREE.CylinderGeometry(4.26, 4.38, 0.24, 72, 1, false);
  const pos = snowGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    const ang = Math.atan2(vz, vx);
    if (r > 3.6) {
      const wave = Math.sin(ang * 9) * 0.09 + Math.cos(ang * 5 + 0.8) * 0.07;
      pos.setX(i, vx + Math.cos(ang) * wave);
      pos.setZ(i, vz + Math.sin(ang) * wave);
      if (vy < 0) pos.setY(i, vy + Math.sin(ang * 9) * 0.04);
    }
    if (vy > 0 && r > 1.95) {
      const mound = Math.sin(ang * 4 + 0.6) * 0.055 + Math.cos(ang * 7) * 0.03;
      const t = Math.min(1, (r - 1.95) / 1.9);
      pos.setY(i, vy + Math.max(-0.02, mound * t + 0.06 * Math.sin(t * Math.PI)));
    }
  }
  snowGeo.computeVertexNormals();
  const snowBase = new THREE.Mesh(snowGeo, snowMat);
  snowBase.position.y = -0.11;
  snowBase.receiveShadow = true;
  snowBase.castShadow = true;
  worldGroup.add(snowBase);
  paintTargets.push(snowBase);

  const drift = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.24, 14, 48), snowMat);
  drift.rotation.x = Math.PI / 2;
  drift.scale.set(1.06, 0.86, 0.42);
  drift.position.y = 0.01;
  drift.receiveShadow = true;
  worldGroup.add(drift);

  groundTable = new THREE.Mesh(
    new THREE.CircleGeometry(18, 48),
    new THREE.MeshStandardMaterial({ color: '#131c2e', roughness: 0.95, metalness: 0 })
  );
  groundTable.rotation.x = -Math.PI / 2;
  groundTable.position.y = -0.54;
  groundTable.receiveShadow = true;
  worldGroup.add(groundTable);
}

function buildHouseWalls() {
  const { W, D, H, P, T } = HOUSE;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0);
  gableShape.lineTo(W / 2, 0);
  gableShape.lineTo(W / 2, H);
  gableShape.lineTo(0, P);
  gableShape.lineTo(-W / 2, H);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: T,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  const uv = gableGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / W, uv.getY(i) / P);

  const frontWall = new THREE.Mesh(gableGeo, gingerbreadWallMat);
  frontWall.position.z = D / 2 - T;
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  houseGroup.add(frontWall);
  paintTargets.push(frontWall);

  const backWall = new THREE.Mesh(gableGeo, gingerbreadWallMat);
  backWall.position.z = -D / 2;
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  houseGroup.add(backWall);
  paintTargets.push(backWall);

  const sideGeo = new THREE.BoxGeometry(T, H, D - T * 0.6);
  const leftWall = new THREE.Mesh(sideGeo, gingerbreadWallMat);
  leftWall.position.set(-W / 2 + T / 2, H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  houseGroup.add(leftWall);
  paintTargets.push(leftWall);

  const rightWall = new THREE.Mesh(sideGeo, gingerbreadWallMat);
  rightWall.position.set(W / 2 - T / 2, H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  houseGroup.add(rightWall);
  paintTargets.push(rightWall);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.16, H - 0.08, D - 0.16),
    new THREE.MeshBasicMaterial({ color: '#3b1e0a' })
  );
  core.position.y = H / 2;
  houseGroup.add(core);

  [
    [-W / 2, -D / 2],
    [W / 2, -D / 2],
    [-W / 2, D / 2],
    [W / 2, D / 2],
  ].forEach(([cx, cz]) => {
    for (let i = 0; i < 11; i++) {
      const y = 0.1 + (i / 10) * (H - 0.18);
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(i % 2 === 0 ? 0.095 : 0.075, 12, 10),
        starterIcingMat
      );
      bead.position.set(cx + Math.sign(cx) * 0.02, y, cz + Math.sign(cz) * 0.02);
      bead.castShadow = true;
      houseGroup.add(bead);
    }
  });
}

function createRoofSign(side, width, height, alongPos, zCenter) {
  const { P, slopeAngle, roofThick } = HOUSE;
  const dirX = Math.cos(slopeAngle);
  const dirY = -Math.sin(slopeAngle);
  const nrmX = Math.sin(slopeAngle);
  const nrmY = Math.cos(slopeAngle);

  const normal = new THREE.Vector3(side * nrmX, nrmY, 0).normalize();
  const up = new THREE.Vector3(-side * dirX, -dirY, 0).normalize();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize();

  const signGrp = new THREE.Group();
  const normalOffset = roofThick + 0.036;
  signGrp.position.set(
    side * (dirX * alongPos + nrmX * normalOffset),
    P + dirY * alongPos + nrmY * normalOffset,
    zCenter
  );
  signGrp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.05, height + 0.05, 0.036),
    plaqueBackingMat
  );
  backing.castShadow = true;
  backing.receiveShadow = true;
  signGrp.add(backing);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), stonerRoofMat);
  face.position.z = 0.02;
  signGrp.add(face);

  const frameT = 0.044;
  const frameD = 0.048;
  const hGeo = new THREE.BoxGeometry(width + frameT * 2 + 0.02, frameT, frameD);
  const vGeo = new THREE.BoxGeometry(frameT, height + frameT * 2 + 0.02, frameD);

  const topBar = new THREE.Mesh(hGeo, goldMetalMat);
  topBar.position.set(0, height / 2 + frameT / 2, 0.008);
  const botBar = new THREE.Mesh(hGeo, goldMetalMat);
  botBar.position.set(0, -height / 2 - frameT / 2, 0.008);
  const leftBar = new THREE.Mesh(vGeo, goldMetalMat);
  leftBar.position.set(-width / 2 - frameT / 2, 0, 0.008);
  const rightBar = new THREE.Mesh(vGeo, goldMetalMat);
  rightBar.position.set(width / 2 + frameT / 2, 0, 0.008);
  signGrp.add(topBar, botBar, leftBar, rightBar);

  return signGrp;
}

function buildRoofAndChimney() {
  const { P, slopeAngle, roofLen, roofDepth, roofThick } = HOUSE;
  const dirX = Math.cos(slopeAngle);
  const dirY = -Math.sin(slopeAngle);
  const nrmX = Math.sin(slopeAngle);
  const nrmY = Math.cos(slopeAngle);
  const along = roofLen / 2 - 0.05;
  const slabGeo = new THREE.BoxGeometry(roofLen, roofThick, roofDepth);

  [-1, 1].forEach((side) => {
    const slab = new THREE.Mesh(slabGeo, gingerbreadRoofMat);
    slab.position.set(
      side * (dirX * along + nrmX * (roofThick / 2)),
      P + dirY * along + nrmY * (roofThick / 2),
      0
    );
    slab.rotation.z = -side * slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    houseGroup.add(slab);
    paintTargets.push(slab);

    const frost = new THREE.Mesh(
      new THREE.BoxGeometry(roofLen * 0.94, 0.055, roofDepth * 0.94),
      snowMat
    );
    frost.position.set(
      side * (dirX * along + nrmX * (roofThick + 0.02)),
      P + dirY * along + nrmY * (roofThick + 0.02) - 0.015,
      0
    );
    frost.rotation.z = -side * slopeAngle;
    frost.scale.set(0.92, 0.75, 0.92);
    frost.receiveShadow = true;
    frost.castShadow = true;
    houseGroup.add(frost);
    paintTargets.push(frost);

    const eaveX = side * (dirX * (roofLen - 0.02) + nrmX * (roofThick * 0.5));
    const eaveY = P + dirY * (roofLen - 0.02) + nrmY * (roofThick * 0.5);
    for (let i = 0; i < 13; i++) {
      const z = -roofDepth / 2 + 0.14 + (i / 12) * (roofDepth - 0.28);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), starterIcingMat);
      puff.position.set(eaveX, eaveY + 0.03, z);
      puff.castShadow = true;
      houseGroup.add(puff);
      if (i % 2 === 0) {
        const dropLen = 0.18 + (i % 4 === 0 ? 0.1 : 0);
        const drop = new THREE.Mesh(new THREE.ConeGeometry(0.055, dropLen, 10), starterIcingMat);
        drop.rotation.x = Math.PI;
        drop.position.set(eaveX + side * 0.03, eaveY - dropLen * 0.5 - 0.02, z);
        houseGroup.add(drop);
      }
    }

    [-roofDepth / 2 + 0.04, roofDepth / 2 - 0.04].forEach((zPos) => {
      for (let i = 0; i < 11; i++) {
        const sDist = (i / 10) * (roofLen - 0.06);
        const dollop = new THREE.Mesh(
          new THREE.SphereGeometry(i % 2 === 0 ? 0.1 : 0.082, 12, 10),
          starterIcingMat
        );
        dollop.position.set(
          side * (dirX * sDist + nrmX * (roofThick * 0.72)),
          P + dirY * sDist + nrmY * (roofThick * 0.72),
          zPos
        );
        houseGroup.add(dollop);
      }
    });
  });

  houseGroup.add(createRoofSign(-1, 2.28, 1.34, 1.25, 0));
  houseGroup.add(createRoofSign(1, 1.38, 0.81, 1.25, 0.58));

  for (let i = 0; i < 14; i++) {
    const z = -roofDepth / 2 + 0.08 + (i / 13) * (roofDepth - 0.16);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), starterIcingMat);
    puff.scale.set(1.15, 0.88, 1.0);
    puff.position.set(0, P + roofThick * 0.92, z);
    houseGroup.add(puff);
  }

  const chimney = new THREE.Group();
  chimney.position.set(0.86, 2.75, -0.58);
  houseGroup.add(chimney);

  const chimBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.25, 0.56), gingerbreadWallMat);
  chimBody.position.y = 0.25;
  chimBody.castShadow = true;
  chimney.add(chimBody);
  paintTargets.push(chimBody);

  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), starterIcingMat);
  chimCap.position.y = 0.9;
  chimney.add(chimCap);

  [
    [-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28],
    [0, -0.3], [0, 0.3], [-0.3, 0], [0.3, 0],
  ].forEach(([ox, oz]) => {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), starterIcingMat);
    lump.position.set(ox, 0.95, oz);
    chimney.add(lump);
  });

  const flue = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.32),
    new THREE.MeshBasicMaterial({ color: '#1b1210' })
  );
  flue.position.y = 0.96;
  chimney.add(flue);

  const smokeTex = makeSoftCircleTexture('rgba(246,248,255,0.85)', 'rgba(246,248,255,0)');
  for (let i = 0; i < 9; i++) {
    const puff = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#f4f6fc',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    puff.userData.phase = i / 9;
    puff.userData.origin = new THREE.Vector3(0.86, 3.72, -0.58);
    worldGroup.add(puff);
    smokePuffs.push(puff);
  }
}

function createSquareWindow(w = 0.56, h = 0.6) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), createWindowGlassMat());
  glass.position.z = 0.032;
  g.add(glass);

  const barThick = 0.065;
  const barDepth = 0.08;
  const hGeo = new THREE.BoxGeometry(w + barThick * 1.6, barThick, barDepth);
  const vGeo = new THREE.BoxGeometry(barThick, h + barThick * 1.2, barDepth);

  const top = new THREE.Mesh(hGeo, starterIcingMat);
  top.position.set(0, h / 2 + barThick * 0.35, 0.045);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.085, 0.13), starterIcingMat);
  bot.position.set(0, -h / 2 - 0.04, 0.065);
  const left = new THREE.Mesh(vGeo, starterIcingMat);
  left.position.set(-w / 2 - barThick * 0.35, 0, 0.045);
  const right = new THREE.Mesh(vGeo, starterIcingMat);
  right.position.set(w / 2 + barThick * 0.35, 0, 0.045);
  const midH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.038, 0.045), starterIcingMat);
  midH.position.set(0, 0.02, 0.048);
  const midV = new THREE.Mesh(new THREE.BoxGeometry(0.038, h, 0.045), starterIcingMat);
  midV.position.set(0, 0, 0.048);
  g.add(top, bot, left, right, midH, midV);
  return g;
}

function createMedallion(r = 0.45, faceMaterial = neoLogoPremiumMat) {
  const g = new THREE.Group();
  const backing = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.035, r + 0.035, 0.075, 48),
    goldMetalMat
  );
  backing.rotation.x = Math.PI / 2;
  backing.position.z = 0.038;
  backing.castShadow = true;
  g.add(backing);

  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), faceMaterial);
  face.position.z = 0.08;
  g.add(face);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(r + 0.015, 0.04, 16, 48), goldMetalMat);
  bezel.position.z = 0.078;
  g.add(bezel);
  return g;
}

function buildDoorsAndWindows() {
  const { W, D } = HOUSE;
  const frontZ = D / 2 + 0.03;
  const dw = 0.72;
  const dh = 0.92;
  const archR = dw / 2;

  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.set(0, 0, frontZ);
  houseGroup.add(doorFrameGroup);

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-dw / 2, 0);
  doorShape.lineTo(dw / 2, 0);
  doorShape.lineTo(dw / 2, dh);
  doorShape.absarc(0, dh, archR, 0, Math.PI, false);
  doorShape.closePath();

  // Warm glowing doorway portal behind the swinging door
  const portalGeo = new THREE.ShapeGeometry(doorShape, 20);
  const portalMat = new THREE.MeshBasicMaterial({ color: '#ffae42' });
  const portalMesh = new THREE.Mesh(portalGeo, portalMat);
  portalMesh.position.z = -0.004;
  doorFrameGroup.add(portalMesh);

  // Hinged Pivot on the Left Edge so the Door Swings Open Inward
  doorPivot = new THREE.Group();
  doorPivot.position.set(-dw / 2, 0, 0.01);
  doorFrameGroup.add(doorPivot);

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  const doorMesh = new THREE.Mesh(doorGeo, gingerbreadDarkMat);
  doorMesh.position.set(dw / 2, 0, -0.01);
  doorMesh.castShadow = true;
  doorMesh.receiveShadow = true;
  doorPivot.add(doorMesh);
  doorClickTargets.push(doorMesh);

  // Wreath on door
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.038, 10, 20),
    getIcingMaterial('#274224')
  );
  wreath.position.set(dw / 2, 0.88, 0.075);
  doorPivot.add(wreath);
  doorClickTargets.push(wreath);

  // Glowing Golden Keyhole Plate & Knob (Visual cue for tapping the door)
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#ffd25a',
    emissive: new THREE.Color('#f5a81c'),
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.9,
  });
  const keyPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.025), plateMat);
  keyPlate.position.set(dw / 2 + 0.22, 0.54, 0.068);
  doorPivot.add(keyPlate);
  doorClickTargets.push(keyPlate);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), plateMat);
  knob.position.set(dw / 2 + 0.22, 0.58, 0.098);
  doorPivot.add(knob);
  doorClickTargets.push(knob);

  const keyholeSlot = new THREE.Mesh(
    new THREE.CircleGeometry(0.018, 12),
    new THREE.MeshBasicMaterial({ color: '#140c04' })
  );
  keyholeSlot.position.set(dw / 2 + 0.22, 0.48, 0.084);
  doorPivot.add(keyholeSlot);

  // Arch Icing Door Frame (Fixed on Wall)
  const archPts = [];
  for (let i = 0; i <= 6; i++) archPts.push(new THREE.Vector3(-dw / 2 - 0.03, (i / 6) * dh, 0.055));
  for (let i = 1; i < 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    archPts.push(new THREE.Vector3(Math.cos(a) * (archR + 0.03), dh + Math.sin(a) * (archR + 0.03), 0.055));
  }
  for (let i = 6; i >= 0; i--) archPts.push(new THREE.Vector3(dw / 2 + 0.03, (i / 6) * dh, 0.055));
  const frameTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 40, 0.055, 10, false),
    starterIcingMat
  );
  frameTube.castShadow = true;
  doorFrameGroup.add(frameTube);

  [-0.58, 0.58].forEach((cx) => {
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 1.38, 16), candyCaneMat);
    cane.position.set(cx, 0.69, frontZ + 0.14);
    cane.castShadow = true;
    houseGroup.add(cane);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), starterIcingMat);
    cap.position.set(cx, 1.39, frontZ + 0.14);
    houseGroup.add(cap);
  });

  const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.52), gingerbreadWallMat);
  stoop.position.set(0, 0.04, frontZ + 0.24);
  stoop.receiveShadow = true;
  houseGroup.add(stoop);
  paintTargets.push(stoop);

  const stoneColors = ['#f5b82e', '#fffaf0', '#274224', '#3e224a', '#49a87a'];
  for (let i = 0; i < 6; i++) {
    const z = frontZ + 0.88 + i * 0.36;
    const x = Math.sin(i * 1.15) * 0.28;
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.185, 0.075, 20),
      getIcingMaterial(stoneColors[i % stoneColors.length])
    );
    stone.position.set(x, 0.055, z);
    stone.receiveShadow = true;
    worldGroup.add(stone);
  }

  const frontLeftWin = createSquareWindow(0.54, 0.58);
  frontLeftWin.position.set(-1.02, 1.0, frontZ);
  houseGroup.add(frontLeftWin);

  const frontRightWin = createSquareWindow(0.54, 0.58);
  frontRightWin.position.set(1.02, 1.0, frontZ);
  houseGroup.add(frontRightWin);

  const neoFrontBadge = createMedallion(0.45, neoLogoPremiumMat);
  neoFrontBadge.position.set(0, 2.48, frontZ);
  houseGroup.add(neoFrontBadge);

  const backCenter = createSquareWindow(0.76, 0.72);
  backCenter.position.set(0, 1.05, -D / 2 - 0.03);
  backCenter.rotation.y = Math.PI;
  houseGroup.add(backCenter);

  const weedBackBadge = createMedallion(0.42, weedLogoPremiumMat);
  weedBackBadge.position.set(0, 2.48, -D / 2 - 0.03);
  weedBackBadge.rotation.y = Math.PI;
  houseGroup.add(weedBackBadge);

  [-1, 1].forEach((side) => {
    [-0.58, 0.58].forEach((wz) => {
      const sw = createSquareWindow(0.56, 0.62);
      sw.position.set(side * (W / 2 + 0.004), 1.05, wz);
      sw.rotation.y = (side * Math.PI) / 2;
      houseGroup.add(sw);
    });
  });
}

function attachNormalizedPlant(baseScene, targetGroup, pos, height, rotY) {
  const clone = baseScene.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  if (box.isEmpty()) return;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxWidth = height * 0.85;
  const sH = height / (size.y > 0.0001 ? size.y : 1);
  const maxHoriz = Math.max(size.x, size.z);
  const sW = maxHoriz > 0.0001 ? maxWidth / maxHoriz : sH;
  const s = Math.min(sH, sW);

  const holder = new THREE.Group();
  holder.add(clone);
  holder.scale.setScalar(s);
  holder.position.set(-center.x * s, -box.min.y * s, -center.z * s);

  const wrapper = new THREE.Group();
  wrapper.add(holder);
  wrapper.position.set(pos[0], pos[1], pos[2]);
  wrapper.rotation.y = rotY;
  targetGroup.add(wrapper);
}

function loadCannabisPlants() {
  const loader = new GLTFLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const placements = [
    { pos: [-2.98, 0.02, 1.35], height: 2.15, rotY: 0.25 },
    { pos: [2.88, 0.02, -0.72], height: 1.95, rotY: 0.9 },
    { pos: [-2.45, 0.02, -1.92], height: 1.75, rotY: 1.75 },
  ];

  loader.load(
    CANNABIS_GLB_URL,
    (gltf) => {
      const baseScene = gltf.scene;
      baseScene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              m.side = THREE.DoubleSide;
              if (m.map) m.map.anisotropy = maxAniso;
              m.needsUpdate = true;
            });
          }
        }
      });
      loadedCannabisScene = baseScene;

      placements.forEach((p) => attachNormalizedPlant(baseScene, worldGroup, p.pos, p.height, p.rotY));
      interiorPlantAnchors.forEach((a) =>
        attachNormalizedPlant(baseScene, interiorGroup, a.pos, a.height, a.rotY)
      );
    },
    undefined,
    (err) => console.error('Failed to load small_cannabis_plant.glb:', err)
  );
}

function createSnowman() {
  const sm = new THREE.Group();
  const body1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), snowMat);
  body1.position.y = 0.34;
  body1.scale.y = 0.88;
  body1.castShadow = true;
  const body2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), snowMat);
  body2.position.y = 0.82;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), snowMat);
  head.position.y = 1.2;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 10, 22), getIcingMaterial('#d63344'));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.03;
  const cocoa = getIcingMaterial('#2d1b12');
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), cocoa);
  eyeL.position.set(-0.075, 1.24, 0.185);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.18, 10), getIcingMaterial('#f2741f'));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.19, 0.24);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 18), cocoa);
  brim.position.y = 1.38;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.26, 18), cocoa);
  crown.position.y = 1.52;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.055, 18), getIcingMaterial('#f5b82e'));
  band.position.y = 1.43;
  sm.add(body1, body2, head, scarf, eyeL, eyeR, nose, brim, crown, band);
  return sm;
}

function createNeoYardSign() {
  const sign = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#3d2212', roughness: 0.75 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.05, 12), postMat);
  post.position.set(0, 0.52, -0.075);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.78, 0.08), postMat);
  board.position.set(0, 0.88, 0);
  const logoPlane = new THREE.Mesh(new THREE.CircleGeometry(0.32, 48), neoLogoPremiumMat);
  logoPlane.position.set(0, 0.88, 0.048);
  const logoRing = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.024, 14, 48), goldMetalMat);
  logoRing.position.set(0, 0.88, 0.046);
  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.14), snowMat);
  snowCap.position.set(0, 1.3, 0);
  sign.add(post, board, logoPlane, logoRing, snowCap);
  return sign;
}

function buildProps() {
  loadCannabisPlants();

  const snowman = createSnowman();
  snowman.position.set(2.68, 0.04, 1.88);
  snowman.rotation.y = -0.68;
  worldGroup.add(snowman);

  const neoSign = createNeoYardSign();
  neoSign.position.set(-2.72, 0.04, 2.38);
  neoSign.rotation.y = 0.44;
  worldGroup.add(neoSign);

  const lantern = new THREE.Group();
  lantern.position.set(-1.12, 0.02, 2.42);
  const postMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.55, metalness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 10), postMat);
  base.position.y = 0.05;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.28, 10), postMat);
  pole.position.y = 0.68;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.042, 0.042), postMat);
  arm.position.set(0.14, 1.28, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), postMat);
  cap.position.set(0.28, 1.22, 0);
  lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe8a3',
    emissive: new THREE.Color('#ffaa33'),
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.2, 6), lanternGlassMat);
  bulb.position.set(0.28, 1.08, 0);
  lantern.add(base, pole, arm, cap, bulb);
  worldGroup.add(lantern);

  lanternGlowLight = addExteriorLight(new THREE.PointLight(0xffb347, 3.6, 5.0, 1.7));
  lanternGlowLight.position.set(-0.84, 1.15, 2.42);

  const wireMat = new THREE.MeshBasicMaterial({ color: '#24221f' });
  const bulbColors = ['#ffd166', '#49a87a', '#f5b82e', '#74c0fc', '#ffa94d', '#ffe08a'];
  const bulbGeo = new THREE.SphereGeometry(0.052, 10, 8);

  function addLightString(points, count) {
    const curve = new THREE.CatmullRomCurve3(points);
    houseGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(20, count * 3), 0.011, 5, false), wireMat)
    );
    for (let i = 1; i < count; i++) {
      const p = curve.getPoint(i / count);
      const col = bulbColors[i % bulbColors.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: new THREE.Color(col),
        emissiveIntensity: 2.1,
        roughness: 0.18,
      });
      const b = new THREE.Mesh(bulbGeo, mat);
      b.position.set(p.x, p.y - 0.055, p.z);
      b.scale.set(0.92, 1.25, 0.92);
      houseGroup.add(b);
      fairyBulbs.push({ mat, phase: Math.random() * Math.PI * 2, base: 2.0 });
    }
  }

  const { P, slopeAngle, roofLen, roofDepth, roofThick } = HOUSE;
  const dirX = Math.cos(slopeAngle);
  const dirY = -Math.sin(slopeAngle);
  const nrmX = Math.sin(slopeAngle);
  const nrmY = Math.cos(slopeAngle);

  [-1, 1].forEach((side) => {
    const eaveX = side * (dirX * (roofLen - 0.05) + nrmX * (roofThick * 0.28));
    const eaveY = P + dirY * (roofLen - 0.05) + nrmY * (roofThick * 0.28);
    const eavePts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const z = -roofDepth / 2 + 0.1 + t * (roofDepth - 0.2);
      eavePts.push(new THREE.Vector3(eaveX + side * 0.08, eaveY - 0.14 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.14, z));
    }
    addLightString(eavePts, 13);

    [-roofDepth / 2 + 0.02, roofDepth / 2 - 0.02].forEach((zEdge) => {
      const zOut = zEdge + Math.sign(zEdge) * 0.09;
      const gablePts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const s = 0.08 + t * (roofLen - 0.18);
        gablePts.push(
          new THREE.Vector3(
            side * (dirX * s + nrmX * (roofThick * 0.35)),
            P + dirY * s + nrmY * (roofThick * 0.35) - 0.08,
            zOut
          )
        );
      }
      addLightString(gablePts, 8);
    });
  });
}

// ---------------------------------------------------------------------------
// COZY NEON LOUNGE — 3D Interior Construction (Style A)
// ---------------------------------------------------------------------------
function addInteriorLight(light) {
  light.visible = false;
  interiorGroup.add(light);
  interiorLights.push(light);
  return light;
}

function buildCozyNeonInterior() {
  const RW = 9.2;
  const RD = 8.4;
  const RH = 4.6;

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: loungeFloorTex,
    color: '#6b4730',
    roughness: 0.62,
    metalness: 0.08,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#171921',
    roughness: 0.88,
    metalness: 0.05,
  });
  const wainscotMat = new THREE.MeshStandardMaterial({
    color: '#261a14',
    roughness: 0.72,
    metalness: 0.06,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#121116',
    roughness: 0.92,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#2b2726',
    roughness: 0.9,
  });
  const velvetSofaMat = new THREE.MeshPhysicalMaterial({
    color: '#153827',
    roughness: 0.82,
    sheen: 0.85,
    sheenColor: new THREE.Color('#42b878'),
    sheenRoughness: 0.5,
  });
  const pillowGoldMat = new THREE.MeshStandardMaterial({ color: '#d49a2a', roughness: 0.75 });
  const pillowPurpleMat = new THREE.MeshStandardMaterial({ color: '#472257', roughness: 0.78 });
  const darkTableMat = new THREE.MeshPhysicalMaterial({
    color: '#14171c',
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 0.85,
  });

  const neonGreenStripMat = new THREE.MeshStandardMaterial({
    color: '#6bff9f',
    emissive: new THREE.Color('#22ff6e'),
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const neonGoldStripMat = new THREE.MeshStandardMaterial({
    color: '#ffe38f',
    emissive: new THREE.Color('#ffaa22'),
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  interiorNeonMats.push(neonGreenStripMat, neonGoldStripMat);

  // Room Shell (Floor, Ceiling, 4 Walls)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  interiorGroup.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = RH;
  interiorGroup.add(ceiling);

  // Exposed dark timber ceiling beams + glowing neon strips
  for (let z = -3.0; z <= 3.0; z += 2.0) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.22, 0.24), wainscotMat);
    beam.position.set(0, RH - 0.11, z);
    interiorGroup.add(beam);
  }

  // Back, Front, Left, Right Walls
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), wallMat);
  backWall.position.set(0, RH / 2, -RD / 2);
  backWall.receiveShadow = true;
  interiorGroup.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), wallMat);
  frontWall.position.set(0, RH / 2, RD / 2);
  frontWall.rotation.y = Math.PI;
  frontWall.receiveShadow = true;
  interiorGroup.add(frontWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH), wallMat);
  leftWall.position.set(-RW / 2, RH / 2, 0);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.receiveShadow = true;
  interiorGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH), wallMat);
  rightWall.position.set(RW / 2, RH / 2, 0);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.receiveShadow = true;
  interiorGroup.add(rightWall);

  // Wainscoting + Gold Trim + Ceiling Cove Neon Strips
  const trimData = [
    { w: RW, pos: [0, 0.55, -RD / 2 + 0.04], rot: 0, neonY: RH - 0.22, neonMat: neonGoldStripMat },
    { w: RW, pos: [0, 0.55, RD / 2 - 0.04], rot: Math.PI, neonY: RH - 0.22, neonMat: neonGoldStripMat },
    { w: RD, pos: [-RW / 2 + 0.04, 0.55, 0], rot: Math.PI / 2, neonY: RH - 0.22, neonMat: neonGreenStripMat },
    { w: RD, pos: [RW / 2 - 0.04, 0.55, 0], rot: -Math.PI / 2, neonY: RH - 0.22, neonMat: neonGreenStripMat },
  ];
  trimData.forEach((td) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(td.w, 1.1, 0.07), wainscotMat);
    panel.position.set(...td.pos);
    panel.rotation.y = td.rot;
    interiorGroup.add(panel);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(td.w, 0.055, 0.1), goldMetalMat);
    rail.position.set(td.pos[0], 1.11, td.pos[2]);
    rail.rotation.y = td.rot;
    interiorGroup.add(rail);

    const neon = new THREE.Mesh(new THREE.BoxGeometry(td.w - 0.8, 0.04, 0.04), td.neonMat);
    neon.position.set(td.pos[0], td.neonY, td.pos[2]);
    neon.rotation.y = td.rot;
    interiorGroup.add(neon);
  });

  // Cozy Woven Emerald & Gold Rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 3.3),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.015, -0.35);
  rug.receiveShadow = true;
  interiorGroup.add(rug);

  // --- Stone Fireplace with Animated Glowing Fire (Back Wall Center) ---
  const fpGroup = new THREE.Group();
  fpGroup.position.set(0, 0, -RD / 2 + 0.42);
  interiorGroup.add(fpGroup);

  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.2, 1.05), stoneMat);
  hearth.position.set(0, 0.1, 0.12);
  hearth.receiveShadow = true;
  fpGroup.add(hearth);

  const fpLeft = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.55, 0.78), stoneMat);
  fpLeft.position.set(-0.92, 0.95, 0);
  const fpRight = fpLeft.clone();
  fpRight.position.x = 0.92;
  const fpTop = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.35, 0.82), stoneMat);
  fpTop.position.set(0, 1.55, 0);
  const fpChimney = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.8, 0.62), stoneMat);
  fpChimney.position.set(0, 3.12, -0.1);
  fpGroup.add(fpLeft, fpRight, fpTop, fpChimney);

  const mantel = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 0.95), wainscotMat);
  mantel.position.set(0, 1.78, 0.05);
  fpGroup.add(mantel);

  const mantelGold = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.03, 0.97), goldMetalMat);
  mantelGold.position.set(0, 1.86, 0.05);
  fpGroup.add(mantelGold);

  // Firebox dark cavity & glowing embers
  const fireboxBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 1.18, 0.12),
    new THREE.MeshStandardMaterial({ color: '#140b08', roughness: 0.95 })
  );
  fireboxBack.position.set(0, 0.78, -0.34);
  fpGroup.add(fireboxBack);

  const emberBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.55, 0.12, 14),
    new THREE.MeshStandardMaterial({
      color: '#ff4800',
      emissive: new THREE.Color('#ff3d00'),
      emissiveIntensity: 2.8,
      roughness: 0.8,
    })
  );
  emberBed.position.set(0, 0.24, -0.02);
  fpGroup.add(emberBed);

  // Stacked firewood logs
  const logMat = new THREE.MeshStandardMaterial({ color: '#2b1810', roughness: 0.95 });
  [
    { pos: [-0.14, 0.34, 0.02], rz: 1.35, ry: 0.3 },
    { pos: [0.16, 0.35, -0.02], rz: -1.35, ry: -0.25 },
    { pos: [0, 0.42, -0.04], rz: Math.PI / 2, ry: 0.1 },
  ].forEach((l) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.78, 8), logMat);
    log.position.set(...l.pos);
    log.rotation.set(0, l.ry, l.rz);
    fpGroup.add(log);
  });

  // Animated 3D Fire Flame Cones
  const flameSpecs = [
    { x: 0, z: 0, r: 0.24, h: 0.68, col: '#ff5e00', speed: 6.2 },
    { x: -0.18, z: 0.04, r: 0.16, h: 0.48, col: '#ff8c1a', speed: 7.5 },
    { x: 0.17, z: -0.02, r: 0.17, h: 0.52, col: '#ff7714', speed: 6.9 },
    { x: 0.02, z: 0.06, r: 0.13, h: 0.42, col: '#ffe066', speed: 8.8 },
  ];
  flameSpecs.forEach((f, idx) => {
    const fm = new THREE.Mesh(
      new THREE.ConeGeometry(f.r, f.h, 8),
      new THREE.MeshBasicMaterial({
        color: f.col,
        transparent: true,
        opacity: 0.9,
      })
    );
    fm.position.set(f.x, 0.45 + f.h * 0.32, f.z);
    fm.userData = { baseY: fm.position.y, phase: idx * 1.4, speed: f.speed };
    fpGroup.add(fm);
    fireplaceFlames.push(fm);
  });

  // NEO Medallion above fireplace mantel
  const loungeNeoMedallion = createMedallion(0.58, neoLogoPremiumMat);
  loungeNeoMedallion.position.set(0, 2.85, 0.23);
  fpGroup.add(loungeNeoMedallion);

  // STONER LOUNGE Neon Sign on Back-Left Wall
  const loungeSignMat = new THREE.MeshStandardMaterial({
    map: loungeNeonTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: loungeNeonTex,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  interiorNeonMats.push(loungeSignMat);
  const loungeSign = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 0.85), loungeSignMat);
  loungeSign.position.set(-2.95, 2.7, -RD / 2 + 0.06);
  interiorGroup.add(loungeSign);

  // Glowing Cannabis Leaf Neon Sign on Right Wall
  const neonLeafMat = new THREE.MeshStandardMaterial({
    map: neonLeafTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: neonLeafTex,
    emissiveIntensity: 1.7,
    roughness: 0.15,
  });
  interiorNeonMats.push(neonLeafMat);
  const neonLeafSign = new THREE.Mesh(new THREE.CircleGeometry(0.95, 48), neonLeafMat);
  neonLeafSign.position.set(RW / 2 - 0.07, 2.45, -0.35);
  neonLeafSign.rotation.y = -Math.PI / 2;
  interiorGroup.add(neonLeafSign);

  const neonLeafRing = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.035, 12, 48), goldMetalMat);
  neonLeafRing.position.set(RW / 2 - 0.07, 2.45, -0.35);
  neonLeafRing.rotation.y = -Math.PI / 2;
  interiorGroup.add(neonLeafRing);

  // Cozy Night Window on Left Wall
  const nightWinGroup = new THREE.Group();
  nightWinGroup.position.set(-RW / 2 + 0.07, 2.35, -0.35);
  nightWinGroup.rotation.y = Math.PI / 2;
  const nightGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.45),
    new THREE.MeshBasicMaterial({ color: '#101d38' })
  );
  nightWinGroup.add(nightGlass);
  const nightMoon = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 24),
    new THREE.MeshBasicMaterial({ color: '#ffe399' })
  );
  nightMoon.position.set(0.38, 0.25, 0.01);
  nightWinGroup.add(nightMoon);
  const wfTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), wainscotMat);
  wfTop.position.set(0, 0.76, 0.03);
  const wfBot = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.18), wainscotMat);
  wfBot.position.set(0, -0.76, 0.05);
  const wfL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.12), wainscotMat);
  wfL.position.set(-0.98, 0, 0.03);
  const wfR = wfL.clone();
  wfR.position.x = 0.98;
  const wfMidV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.45, 0.06), wainscotMat);
  wfMidV.position.z = 0.03;
  const wfMidH = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.06), wainscotMat);
  wfMidH.position.z = 0.03;
  nightWinGroup.add(wfTop, wfBot, wfL, wfR, wfMidV, wfMidH);
  interiorGroup.add(nightWinGroup);

  // --- Plush Emerald Velvet Sofa (Facing Fireplace) ---
  const sofa = new THREE.Group();
  sofa.position.set(0, 0, 1.38);
  interiorGroup.add(sofa);

  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.42, 1.05), velvetSofaMat);
  sofaBase.position.y = 0.28;
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.85, 0.26), velvetSofaMat);
  sofaBack.position.set(0, 0.72, 0.4);
  sofaBack.castShadow = true;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.68, 1.05), velvetSofaMat);
  armL.position.set(-1.42, 0.46, 0);
  const armR = armL.clone();
  armR.position.x = 1.42;
  sofa.add(sofaBase, sofaBack, armL, armR);

  // Sofa gold legs
  [
    [-1.4, -0.4],
    [1.4, -0.4],
    [-1.4, 0.4],
    [1.4, 0.4],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 10), goldMetalMat);
    leg.position.set(lx, 0.07, lz);
    sofa.add(leg);
  });

  // Cushions & Throw Pillows
  [-0.85, 0, 0.85].forEach((cx) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.82), velvetSofaMat);
    cushion.position.set(cx, 0.54, -0.05);
    sofa.add(cushion);
  });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.14), pillowGoldMat);
  p1.position.set(-1.05, 0.76, 0.16);
  p1.rotation.set(-0.2, 0.32, 0.12);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.14), pillowPurpleMat);
  p2.position.set(1.05, 0.76, 0.16);
  p2.rotation.set(-0.2, -0.32, -0.12);
  sofa.add(p1, p2);

  // Side Velvet Armchair (Left)
  const chair = new THREE.Group();
  chair.position.set(-2.45, 0, -0.55);
  chair.rotation.y = Math.PI / 2.6;
  const chSeat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.0), velvetSofaMat);
  chSeat.position.y = 0.28;
  const chBack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.24), velvetSofaMat);
  chBack.position.set(0, 0.7, 0.38);
  const chArmL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 1.0), velvetSofaMat);
  chArmL.position.set(-0.5, 0.45, 0);
  const chArmR = chArmL.clone();
  chArmR.position.x = 0.5;
  const chPillow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.12), pillowGoldMat);
  chPillow.position.set(0, 0.72, 0.18);
  chPillow.rotation.x = -0.22;
  chair.add(chSeat, chBack, chArmL, chArmR, chPillow);
  interiorGroup.add(chair);

  // --- Obsidian & Gold Coffee Table (Center) ---
  const table = new THREE.Group();
  table.position.set(0, 0, -0.45);
  interiorGroup.add(table);

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.05), darkTableMat);
  tableTop.position.y = 0.48;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  const tableTrim = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.025, 1.09), goldMetalMat);
  tableTrim.position.y = 0.44;
  table.add(tableTop, tableTrim);

  [
    [-0.82, -0.4],
    [0.82, -0.4],
    [-0.82, 0.4],
    [0.82, 0.4],
  ].forEach(([lx, lz]) => {
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.46, 10), goldMetalMat);
    tLeg.position.set(lx, 0.23, lz);
    table.add(tLeg);
  });

  // Gold Rolling Tray + Frosty Buds on Coffee Table
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.44), goldMetalMat);
  tray.position.set(-0.22, 0.535, 0.04);
  table.add(tray);

  const bud1 = createBudMesh('kush');
  bud1.scale.setScalar(0.85);
  bud1.position.set(-0.34, 0.56, 0.06);
  bud1.rotation.x = -Math.PI / 2;
  const bud2 = createBudMesh('purple');
  bud2.scale.setScalar(0.8);
  bud2.position.set(-0.1, 0.56, 0.02);
  bud2.rotation.x = -Math.PI / 2;
  table.add(bud1, bud2);

  // Warm Glowing Amber Candle on Table
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.07, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: '#f5e4c4', roughness: 0.6 })
  );
  candle.position.set(0.54, 0.63, -0.14);
  table.add(candle);

  interiorCandleFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.024, 0.085, 8),
    new THREE.MeshBasicMaterial({ color: '#ffd966' })
  );
  interiorCandleFlame.position.set(0.54, 0.79, -0.14);
  table.add(interiorCandleFlame);

  // --- Matte Black & Gold Planters for 3D Cannabis Plants ---
  const potMat = new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.45, metalness: 0.35 });
  const potPositions = [
    { pos: [3.45, 0, -3.15], height: 2.1, rotY: -0.7 },
    { pos: [-3.45, 0, -3.15], height: 1.95, rotY: 0.8 },
  ];
  potPositions.forEach((pp) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.56, 20), potMat);
    pot.position.set(pp.pos[0], 0.28, pp.pos[2]);
    pot.castShadow = true;
    const potRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 10, 24), goldMetalMat);
    potRing.rotation.x = Math.PI / 2;
    potRing.position.set(pp.pos[0], 0.55, pp.pos[2]);
    interiorGroup.add(pot, potRing);

    const anchor = { pos: [pp.pos[0], 0.52, pp.pos[2]], height: pp.height, rotY: pp.rotY };
    interiorPlantAnchors.push(anchor);
    if (loadedCannabisScene) {
      attachNormalizedPlant(loadedCannabisScene, interiorGroup, anchor.pos, anchor.height, anchor.rotY);
    }
  });

  // --- Warm Hanging Golden Pendant Lamps ---
  [-1.35, 1.35].forEach((px) => {
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1.15, 6),
      new THREE.MeshBasicMaterial({ color: '#151515' })
    );
    cord.position.set(px, RH - 0.58, -0.45);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.22, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: '#1c1816', roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide })
    );
    shade.position.set(px, RH - 1.18, -0.45);
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 12),
      new THREE.MeshStandardMaterial({
        color: '#fff1b8',
        emissive: new THREE.Color('#ffba42'),
        emissiveIntensity: 3.0,
      })
    );
    lampBulb.position.set(px, RH - 1.24, -0.45);
    interiorGroup.add(cord, shade, lampBulb);
  });

  // --- Interior Exit Door (Front Wall — Clickable to Exit / Log Out) ---
  const exitDoorGroup = new THREE.Group();
  exitDoorGroup.position.set(0, 0, RD / 2 - 0.08);
  exitDoorGroup.rotation.y = Math.PI;
  interiorGroup.add(exitDoorGroup);

  const exitDoorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 2.35, 0.1),
    new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.72 })
  );
  exitDoorPanel.position.y = 1.175;
  exitDoorGroup.add(exitDoorPanel);
  exitDoorTargets.push(exitDoorPanel);

  const exitFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.14), goldMetalMat);
  exitFrameTop.position.y = 2.4;
  const exitFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.14), goldMetalMat);
  exitFrameL.position.set(-0.69, 1.2, 0);
  const exitFrameR = exitFrameL.clone();
  exitFrameR.position.x = 0.69;
  const exitKnob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), goldMetalMat);
  exitKnob.position.set(0.46, 1.1, 0.09);
  exitDoorGroup.add(exitFrameTop, exitFrameL, exitFrameR, exitKnob);
  exitDoorTargets.push(exitKnob);

  const exitSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.28),
    new THREE.MeshStandardMaterial({
      map: exitNeonTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: exitNeonTex,
      emissiveIntensity: 1.5,
    })
  );
  exitSignMesh.position.set(0, 2.75, 0.03);
  exitDoorGroup.add(exitSignMesh);
  exitDoorTargets.push(exitSignMesh);

  // Floating Warm Golden Dust / Cozy Embers
  const emberCount = 110;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * (RW - 1.2);
    emberPos[i * 3 + 1] = 0.3 + Math.random() * (RH - 0.8);
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * (RD - 1.2);
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  interiorEmbers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xffd27a,
      size: 0.065,
      map: makeSoftCircleTexture('rgba(255,220,130,0.9)', 'rgba(255,220,130,0)'),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  interiorGroup.add(interiorEmbers);

  // --- Interior Cozy Neon Lighting Rig ---
  addInteriorLight(new THREE.HemisphereLight(0xffe1a6, 0x16241b, 0.65));

  interiorFireLight = addInteriorLight(new THREE.PointLight(0xff7824, 14, 11, 1.5));
  interiorFireLight.position.set(0, 0.95, -RD / 2 + 1.15);
  interiorFireLight.castShadow = true;

  const pendantLight = addInteriorLight(new THREE.PointLight(0xffc96b, 9.5, 11, 1.5));
  pendantLight.position.set(0, RH - 1.4, -0.35);

  const neonGreenLight = addInteriorLight(new THREE.PointLight(0x2bff7a, 8.0, 9.5, 1.6));
  neonGreenLight.position.set(RW / 2 - 0.8, 2.5, -0.35);

  const neonGoldLight = addInteriorLight(new THREE.PointLight(0xffb838, 6.5, 9.0, 1.6));
  neonGoldLight.position.set(-2.7, 2.6, -RD / 2 + 1.0);

  interiorCandleLight = addInteriorLight(new THREE.PointLight(0xffb84d, 2.4, 3.8, 1.7));
  interiorCandleLight.position.set(0.54, 0.95, -0.59);
}

// --- Snowfall Particles (Exterior) ---
const snowCount = 520;
const snowPositions = new Float32Array(snowCount * 3);
const snowSpeeds = new Float32Array(snowCount);
const snowDrifts = new Float32Array(snowCount);
for (let i = 0; i < snowCount; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 18;
  snowPositions[i * 3 + 1] = Math.random() * 12;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 18;
  snowSpeeds[i] = 0.55 + Math.random() * 0.95;
  snowDrifts[i] = Math.random() * Math.PI * 2;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snowParticles = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.12,
    map: makeSoftCircleTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)'),
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  })
);
scene.add(snowParticles);

buildBase();
buildHouseWalls();
buildRoofAndChimney();
buildDoorsAndWindows();
buildProps();
buildCozyNeonInterior();

// ---------------------------------------------------------------------------
// Door Key Modal & Exterior <-> Interior Seamless Transition
// ---------------------------------------------------------------------------
function openDoorKeyModal() {
  if (state.inInterior || state.transitioning) return;
  doorKeyModal.hidden = false;
  controls.autoRotate = false;
  announce('Door key prompt opened. Tap checkmark to enter or X to cancel.');
}

function closeDoorKeyModal() {
  doorKeyModal.hidden = true;
  if (!state.inInterior && state.tool === 'orbit') {
    controls.autoRotate = state.autoSpin;
  }
}

function switchToInterior() {
  state.inInterior = true;
  state.viewIndex = 0;

  worldGroup.visible = false;
  skyDome.visible = false;
  stars.visible = false;
  moonMesh.visible = false;
  snowParticles.visible = false;
  ghostCursor.visible = false;
  exteriorLights.forEach((l) => (l.visible = false));

  interiorGroup.visible = true;
  interiorLights.forEach((l) => (l.visible = true));

  scene.background = new THREE.Color('#0b090d');
  scene.fog.color.set('#0e0b10');
  scene.fog.density = 0.024;

  // Set interior camera & orbit bounds so camera never clips outside room walls
  camera.position.copy(INTERIOR_VIEWS[0].pos);
  controls.target.copy(INTERIOR_VIEWS[0].target);
  controls.minDistance = 1.1;
  controls.maxDistance = 3.65;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.minPolarAngle = 0.25;
  controls.autoRotate = state.autoSpin;
  controls.autoRotateSpeed = 0.35;
  cameraLerp = null;

  // Switch UI to Interior Lounge Mode
  document.body.classList.add('in-interior');
  exteriorDock.hidden = true;
  subOptions.hidden = true;
  interiorDock.hidden = false;
  brandTitle.textContent = 'STONER LOUNGE';
  brandSubtitle.textContent = 'Cozy Neon Interior • Click EXIT door or Log Out to leave';
  modeHint.textContent = 'Drag to look around 360° • Tap EXIT door or Log Out to step outside';

  announce('Entered the Cozy Neon Lounge');
}

function switchToExterior() {
  state.inInterior = false;
  state.viewIndex = 0;
  doorTargetAngle = 0;
  doorCurrentAngle = 0;
  if (doorPivot) doorPivot.rotation.y = 0;

  interiorGroup.visible = false;
  interiorLights.forEach((l) => (l.visible = false));

  worldGroup.visible = true;
  skyDome.visible = true;
  snowParticles.visible = state.snowOn;
  exteriorLights.forEach((l) => (l.visible = true));

  scene.background = null;

  camera.position.copy(EXTERIOR_VIEWS[0].pos);
  controls.target.copy(EXTERIOR_VIEWS[0].target);
  controls.minDistance = 4.2;
  controls.maxDistance = 16.5;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minPolarAngle = 0.16;
  controls.autoRotate = state.autoSpin && state.tool === 'orbit';
  controls.autoRotateSpeed = 0.55;
  cameraLerp = null;

  document.body.classList.remove('in-interior');
  interiorDock.hidden = true;
  exteriorDock.hidden = false;
  brandTitle.textContent = 'NEO STUDIO';
  brandSubtitle.textContent = 'Tap the front door to enter • THE NEW STANDARD';
  setTool(state.tool);

  announce('Logged out — returned outside Stoner House');
}

function enterHouseSequence() {
  if (state.transitioning || state.inInterior) return;
  closeDoorKeyModal();
  state.transitioning = true;
  controls.enabled = false;
  controls.autoRotate = false;
  audio.playChime();

  // Swing front door inward & fly camera smoothly toward the glowing doorway
  doorTargetAngle = 1.65;
  cameraLerp = {
    pos: new THREE.Vector3(0, 1.0, HOUSE.D / 2 + 1.05),
    target: new THREE.Vector3(0, 0.9, 0.2),
  };

  setTimeout(() => {
    sceneFade.classList.add('active');
  }, 460);

  setTimeout(() => {
    switchToInterior();
    sceneFade.classList.remove('active');
    controls.enabled = true;
    state.transitioning = false;
  }, 940);
}

function exitHouseSequence() {
  if (state.transitioning || !state.inInterior) return;
  state.transitioning = true;
  controls.enabled = false;
  audio.playErase();
  sceneFade.classList.add('active');

  setTimeout(() => {
    switchToExterior();
    sceneFade.classList.remove('active');
    controls.enabled = true;
    state.transitioning = false;
  }, 480);
}

btnKeyAccept.addEventListener('click', enterHouseSequence);
btnKeyCancel.addEventListener('click', closeDoorKeyModal);
btnExitHouse.addEventListener('click', exitHouseSequence);
doorKeyModal.addEventListener('click', (e) => {
  if (e.target === doorKeyModal) closeDoorKeyModal();
});

// ---------------------------------------------------------------------------
// Hover Preview Ghost, Door Click Detection & Exterior Raycasting
// ---------------------------------------------------------------------------
const ghostCursor = new THREE.Mesh(
  new THREE.RingGeometry(0.08, 0.13, 24),
  new THREE.MeshBasicMaterial({
    color: '#ffe2ad',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthTest: false,
  })
);
ghostCursor.visible = false;
scene.add(ghostCursor);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const tmpNormalMat = new THREE.Matrix3();
const upZ = new THREE.Vector3(0, 0, 1);

let activeStroke = null;
let pointerDown = false;
let pointerDownPos = { x: 0, y: 0 };
let lastIcingSound = 0;
let hoveredEraseRoot = null;

function setPointerNDC(ev) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
}

function hitPaintSurface(ev) {
  setPointerNDC(ev);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(paintTargets, false);
  if (!hits.length) return null;
  const hit = hits[0];
  const worldNormal = hit.face
    ? hit.face.normal.clone().applyMatrix3(tmpNormalMat.getNormalMatrix(hit.object.matrixWorld)).normalize()
    : new THREE.Vector3(0, 1, 0);
  const toCam = camera.position.clone().sub(hit.point).normalize();
  if (worldNormal.dot(toCam) < 0) worldNormal.negate();
  return { point: hit.point, normal: worldNormal, object: hit.object };
}

function findUserRoot(obj) {
  let cur = obj;
  while (cur && cur.parent) {
    if (cur.parent === userGroup) return cur;
    cur = cur.parent;
  }
  return null;
}

function addToHistory(group, type) {
  userGroup.add(group);
  history.push({ group, type });
  syncUndoButton();
}

function rebuildStrokeMesh(stroke) {
  while (stroke.group.children.length) {
    const child = stroke.group.children.pop();
    if (child.geometry) child.geometry.dispose();
  }
  const mat = getIcingMaterial(stroke.color);
  const r = stroke.radius;
  const pts = stroke.points;

  if (pts.length === 1) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 12, 10), mat);
    dot.position.copy(pts[0]);
    stroke.group.add(dot);
    return;
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, Math.min(240, Math.max(8, pts.length * 4)), r, 10, false),
    mat
  );
  const capGeo = new THREE.SphereGeometry(r, 10, 8);
  const startCap = new THREE.Mesh(capGeo, mat);
  startCap.position.copy(pts[0]);
  const endCap = new THREE.Mesh(capGeo.clone(), mat);
  endCap.position.copy(pts[pts.length - 1]);
  stroke.group.add(tube, startCap, endCap);
}

function placeBudAt(point, normal, type, spin = Math.random() * Math.PI * 2) {
  const bud = createBudMesh(type);
  bud.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(upZ, normal));
  bud.rotateZ(spin);
  if (!REDUCED_MOTION) {
    const startPos = point.clone().add(new THREE.Vector3(0, 0.95, 0));
    bud.position.copy(startPos);
    bud.scale.setScalar(0.35);
    dropAnims.push({ obj: bud, startPos, targetPos: point.clone(), age: 0, duration: 0.32 });
  } else {
    bud.position.copy(point);
  }
  addToHistory(bud, 'bud');
}

function clearEraseHighlight() {
  if (!hoveredEraseRoot) return;
  hoveredEraseRoot.traverse((child) => {
    if (child.isMesh && child.userData._prevEmissive !== undefined) {
      child.material = child.userData._prevMat;
      delete child.userData._prevMat;
      delete child.userData._prevEmissive;
    }
  });
  hoveredEraseRoot = null;
}

function highlightForErase(root) {
  if (hoveredEraseRoot === root) return;
  clearEraseHighlight();
  if (!root) return;
  hoveredEraseRoot = root;
  root.traverse((child) => {
    if (child.isMesh && child.material && 'emissive' in child.material) {
      child.userData._prevMat = child.material;
      child.userData._prevEmissive = true;
      const cloned = child.material.clone();
      cloned.emissive = new THREE.Color('#ff4558');
      cloned.emissiveIntensity = 0.65;
      child.material = cloned;
    }
  });
}

function removeUserItem(root) {
  clearEraseHighlight();
  const idx = history.findIndex((item) => item.group === root);
  if (idx >= 0) history.splice(idx, 1);
  userGroup.remove(root);
  syncUndoButton();
  audio.playErase();
}

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0 || state.transitioning) return;
  pointerDown = true;
  pointerDownPos = { x: ev.clientX, y: ev.clientY };

  if (state.inInterior || state.tool === 'orbit') {
    canvas.classList.add('cursor-grabbing');
    return;
  }

  if (state.tool === 'icing') {
    const hit = hitPaintSurface(ev);
    if (!hit) return;
    controls.enabled = false;
    const offsetPt = hit.point.clone().addScaledVector(hit.normal, state.icingRadius * 0.44);
    const group = new THREE.Group();
    activeStroke = { group, points: [offsetPt], color: state.color, radius: state.icingRadius };
    rebuildStrokeMesh(activeStroke);
    addToHistory(group, 'icing');
    audio.playIcingTick();
  } else if (state.tool === 'candy') {
    const hit = hitPaintSurface(ev);
    if (!hit) return;
    controls.enabled = false;
    placeBudAt(hit.point, hit.normal, state.candyType);
    audio.playBudDrop();
  } else if (state.tool === 'erase') {
    setPointerNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(userGroup.children, true);
    if (hits.length) {
      controls.enabled = false;
      const root = findUserRoot(hits[0].object);
      if (root) removeUserItem(root);
    }
  }
});

canvas.addEventListener('pointermove', (ev) => {
  if (state.transitioning) return;

  if (state.inInterior) {
    setPointerNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    const exitHits = raycaster.intersectObjects(exitDoorTargets, false);
    canvas.classList.toggle('cursor-door', exitHits.length > 0 && !pointerDown);
    return;
  }

  if (state.tool === 'orbit') {
    ghostCursor.visible = false;
    if (!pointerDown) {
      setPointerNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      const doorHits = raycaster.intersectObjects(doorClickTargets, false);
      canvas.classList.toggle('cursor-door', doorHits.length > 0);
    }
    return;
  }

  canvas.classList.remove('cursor-door');

  if (state.tool === 'icing') {
    const hit = hitPaintSurface(ev);
    if (pointerDown && activeStroke && hit) {
      const offsetPt = hit.point.clone().addScaledVector(hit.normal, activeStroke.radius * 0.44);
      const last = activeStroke.points[activeStroke.points.length - 1];
      if (offsetPt.distanceTo(last) >= Math.max(0.05, activeStroke.radius * 0.65)) {
        activeStroke.points.push(offsetPt);
        rebuildStrokeMesh(activeStroke);
        const now = performance.now();
        if (now - lastIcingSound > 75) {
          audio.playIcingTick();
          lastIcingSound = now;
        }
      }
    }
    if (hit) {
      ghostCursor.visible = true;
      ghostCursor.position.copy(hit.point).addScaledVector(hit.normal, 0.025);
      ghostCursor.quaternion.setFromUnitVectors(upZ, hit.normal);
      ghostCursor.material.color.set(state.color);
      ghostCursor.scale.setScalar(state.icingRadius / 0.1);
    } else {
      ghostCursor.visible = false;
    }
  } else if (state.tool === 'candy') {
    const hit = hitPaintSurface(ev);
    if (hit) {
      ghostCursor.visible = true;
      ghostCursor.position.copy(hit.point).addScaledVector(hit.normal, 0.03);
      ghostCursor.quaternion.setFromUnitVectors(upZ, hit.normal);
      ghostCursor.material.color.set('#49a87a');
      ghostCursor.scale.setScalar(1.35);
    } else {
      ghostCursor.visible = false;
    }
  } else if (state.tool === 'erase') {
    ghostCursor.visible = false;
    setPointerNDC(ev);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(userGroup.children, true);
    if (hits.length) highlightForErase(findUserRoot(hits[0].object));
    else clearEraseHighlight();
  }
});

canvas.addEventListener('pointerup', (ev) => {
  if (!pointerDown || state.transitioning) return;
  const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);

  // Clean tap / click detection (ignores camera drags)
  if (dist < 10) {
    setPointerNDC(ev);
    raycaster.setFromCamera(pointer, camera);

    if (!state.inInterior && state.tool === 'orbit') {
      const doorHits = raycaster.intersectObjects(doorClickTargets, false);
      if (doorHits.length > 0) {
        openDoorKeyModal();
      }
    } else if (state.inInterior) {
      const exitHits = raycaster.intersectObjects(exitDoorTargets, false);
      if (exitHits.length > 0) {
        exitHouseSequence();
      }
    }
  }
});

window.addEventListener('pointerup', () => {
  pointerDown = false;
  activeStroke = null;
  if (!state.transitioning) controls.enabled = true;
  canvas.classList.remove('cursor-grabbing');
});

canvas.addEventListener('pointerleave', () => {
  ghostCursor.visible = false;
  clearEraseHighlight();
});

// ---------------------------------------------------------------------------
// Auto-Decorate & UI Wiring
// ---------------------------------------------------------------------------
function runAutoDecorate() {
  if (state.inInterior) return;
  const { P, slopeAngle, roofDepth, roofThick } = HOUSE;
  const dirX = Math.cos(slopeAngle);
  const dirY = -Math.sin(slopeAngle);
  const nrmX = Math.sin(slopeAngle);
  const nrmY = Math.cos(slopeAngle);
  const budTypes = ['kush', 'purple', 'frost', 'cola', 'leaf'];

  for (let i = 0; i < 6; i++) {
    const z = -roofDepth * 0.4 + (i / 5) * roofDepth * 0.8;
    placeBudAt(
      new THREE.Vector3(0, P + roofThick + 0.08, z),
      new THREE.Vector3(0, 1, 0),
      budTypes[i % budTypes.length],
      i * 0.8
    );
  }
  [-1, 1].forEach((side) => {
    const slopeNormal = new THREE.Vector3(side * nrmX, nrmY, 0).normalize();
    const zSpots = side === 1 ? [0.18, 0.72, 1.18] : [-1.05, -0.35, 0.35, 1.05];
    zSpots.forEach((z, i) => {
      const s = 0.96;
      placeBudAt(
        new THREE.Vector3(
          side * (dirX * s + nrmX * (roofThick + 0.02)),
          P + dirY * s + nrmY * (roofThick + 0.02),
          z
        ),
        slopeNormal,
        budTypes[(i + 1) % budTypes.length]
      );
    });
  });
  audio.playChime();
}

function initSwatches() {
  ICING_COLORS.forEach((c, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn';
    btn.style.setProperty('--swatch', c.hex);
    btn.setAttribute('aria-label', c.name);
    btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
    btn.addEventListener('click', () => {
      state.color = c.hex;
      colorGroup.querySelectorAll('.swatch-btn').forEach((b) =>
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
      );
    });
    colorGroup.appendChild(btn);
  });
}

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll('[data-tool]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.tool === tool ? 'true' : 'false')
  );
  canvas.classList.remove('cursor-icing', 'cursor-candy', 'cursor-erase', 'cursor-door');
  clearEraseHighlight();
  ghostCursor.visible = false;

  if (state.inInterior) return;

  if (tool === 'orbit') {
    subOptions.hidden = true;
    controls.autoRotate = state.autoSpin;
    modeHint.textContent = 'Tap the front door to unlock · Drag to rotate · Scroll to zoom';
  } else if (tool === 'icing') {
    canvas.classList.add('cursor-icing');
    controls.autoRotate = false;
    subOptions.hidden = false;
    sizeGroup.hidden = false;
    candyGroup.hidden = true;
    modeHint.textContent = 'Drag on the house to pipe icing · Drag sky to orbit';
  } else if (tool === 'candy') {
    canvas.classList.add('cursor-candy');
    controls.autoRotate = false;
    subOptions.hidden = false;
    sizeGroup.hidden = true;
    candyGroup.hidden = false;
    modeHint.textContent = 'Click anywhere to drop frosty cannabis buds · Drag sky to orbit';
  } else if (tool === 'erase') {
    canvas.classList.add('cursor-erase');
    controls.autoRotate = false;
    subOptions.hidden = true;
    modeHint.textContent = 'Click any placed icing or bud to remove it';
  }
}

function syncUndoButton() {
  btnUndo.setAttribute('aria-disabled', history.length === 0 ? 'true' : 'false');
}

function undoLast() {
  if (!history.length || state.inInterior) return;
  const last = history.pop();
  userGroup.remove(last.group);
  syncUndoButton();
  audio.playErase();
}

function resetAll() {
  if (!history.length || state.inInterior) return;
  while (history.length) userGroup.remove(history.pop().group);
  syncUndoButton();
  audio.playErase();
}

function savePostcard() {
  const prevVis = ghostCursor.visible;
  ghostCursor.visible = false;
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  ghostCursor.visible = prevVis;
  const link = document.createElement('a');
  link.download = state.inInterior ? 'stoner-lounge-3d.png' : 'stoner-house-3d.png';
  link.href = url;
  link.click();
}

initSwatches();

document.querySelectorAll('[data-tool]').forEach((btn) =>
  btn.addEventListener('click', () => setTool(btn.dataset.tool))
);

sizeGroup.querySelectorAll('[data-size]').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.icingRadius = parseFloat(btn.dataset.size);
    sizeGroup.querySelectorAll('[data-size]').forEach((b) =>
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
    );
  })
);

candyGroup.querySelectorAll('[data-candy]').forEach((btn) =>
  btn.addEventListener('click', () => {
    state.candyType = btn.dataset.candy;
    candyGroup.querySelectorAll('[data-candy]').forEach((b) =>
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
    );
  })
);

btnUndo.addEventListener('click', () => {
  if (btnUndo.getAttribute('aria-disabled') === 'true') return;
  undoLast();
});
btnReset.addEventListener('click', resetAll);
btnMagic.addEventListener('click', runAutoDecorate);
btnPhoto.addEventListener('click', savePostcard);

btnNeoStyle.addEventListener('click', () => {
  state.neoStyle = !state.neoStyle;
  btnNeoStyle.setAttribute('aria-pressed', String(state.neoStyle));
  if (state.neoStyle) {
    gingerbreadWallMat.color.set('#2a2e38');
    gingerbreadRoofMat.color.set('#232730');
    woodMat.color.set('#302c28');
    starterIcingMat.color.set('#f5c85b');
    starterIcingMat.metalness = 0.55;
  } else {
    gingerbreadWallMat.color.set('#ffffff');
    gingerbreadRoofMat.color.set('#f4e2d0');
    woodMat.color.set('#ffffff');
    starterIcingMat.color.set('#fffbf2');
    starterIcingMat.metalness = 0.0;
  }
  audio.playChime();
});

btnLoungeNeon.addEventListener('click', () => {
  state.loungeNeonOn = !state.loungeNeonOn;
  btnLoungeNeon.setAttribute('aria-pressed', String(state.loungeNeonOn));
  interiorNeonMats.forEach((m) => {
    m.emissiveIntensity = state.loungeNeonOn ? 2.1 : 0.25;
  });
  audio.playChime();
});

btnLights.addEventListener('click', () => {
  state.lightsOn = !state.lightsOn;
  btnLights.setAttribute('aria-pressed', String(state.lightsOn));
  document.documentElement.dataset.mood = state.lightsOn ? 'night' : 'day';
});

btnSnow.addEventListener('click', () => {
  state.snowOn = !state.snowOn;
  btnSnow.setAttribute('aria-pressed', String(state.snowOn));
  if (!state.inInterior) snowParticles.visible = state.snowOn;
});

btnSpin.setAttribute('aria-pressed', String(state.autoSpin));
btnSpin.addEventListener('click', () => {
  state.autoSpin = !state.autoSpin;
  btnSpin.setAttribute('aria-pressed', String(state.autoSpin));
  controls.autoRotate = state.autoSpin && (state.inInterior || state.tool === 'orbit');
});

btnView.addEventListener('click', () => {
  const list = state.inInterior ? INTERIOR_VIEWS : EXTERIOR_VIEWS;
  state.viewIndex = (state.viewIndex + 1) % list.length;
  const view = list[state.viewIndex];
  cameraLerp = { pos: view.pos.clone(), target: view.target.clone() };
});

btnSound.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  btnSound.setAttribute('aria-pressed', String(state.soundOn));
  if (state.soundOn) audio.playChime();
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoLast();
  }
  if (e.key === 'Escape' && !doorKeyModal.hidden) {
    closeDoorKeyModal();
  }
});

// ---------------------------------------------------------------------------
// Resize Handling & Animation Loop
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
const nightFog = new THREE.Color('#0c1220');
const dayFog = new THREE.Color('#d8e2ee');
const nightKey = new THREE.Color('#ffe0a8');
const dayKey = new THREE.Color('#fff1dc');
const nightHemiSky = new THREE.Color('#8aa8e8');
const dayHemiSky = new THREE.Color('#c8e1ff');
const nightGround = new THREE.Color('#101726');
const dayGround = new THREE.Color('#cbd8e8');

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  // Smooth Camera Lerp
  if (cameraLerp) {
    const lerpAmt = Math.min(1, dt * 4.2);
    camera.position.lerp(cameraLerp.pos, lerpAmt);
    controls.target.lerp(cameraLerp.target, lerpAmt);
    if (camera.position.distanceTo(cameraLerp.pos) < 0.04) {
      cameraLerp = null;
    }
  }

  if (state.inInterior) {
    // Cozy Fireplace Flame Flicker & Warm Lounge Animation
    const fireFlicker = 0.88 + Math.sin(elapsed * 11.3) * 0.08 + Math.sin(elapsed * 17.7) * 0.05;
    if (interiorFireLight) {
      interiorFireLight.intensity = (state.lightsOn ? 14.5 : 8.5) * fireFlicker;
    }
    if (interiorCandleLight) {
      interiorCandleLight.intensity = 2.4 * (0.9 + Math.sin(elapsed * 14.0) * 0.1);
    }
    if (interiorCandleFlame) {
      interiorCandleFlame.scale.y = 0.9 + Math.sin(elapsed * 16.0) * 0.16;
    }
    fireplaceFlames.forEach((fm) => {
      const s = 0.86 + Math.sin(elapsed * fm.userData.speed + fm.userData.phase) * 0.22;
      fm.scale.set(0.95 + (1 - s) * 0.2, s, 0.95 + (1 - s) * 0.2);
      fm.position.y = fm.userData.baseY + (s - 1) * 0.08;
    });

    if (interiorEmbers && !REDUCED_MOTION) {
      const pos = interiorEmbers.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + 0.12 * dt;
        let x = pos.getX(i) + Math.sin(elapsed * 0.7 + i) * 0.06 * dt;
        if (y > 4.2) y = 0.3;
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
  } else {
    // Exterior Front Door Smooth Swing
    if (doorPivot) {
      doorCurrentAngle += (doorTargetAngle - doorCurrentAngle) * Math.min(1, dt * 6.0);
      doorPivot.rotation.y = doorCurrentAngle;
    }

    const targetMix = state.lightsOn ? 1 : 0;
    state.moodMix += (targetMix - state.moodMix) * Math.min(1, dt * 4.5);
    const m = state.moodMix;

    skyUniforms.uMix.value = m;
    starMat.opacity = Math.max(0, (m - 0.25) / 0.75) * (0.78 + Math.sin(elapsed * 1.4) * 0.08);
    stars.visible = m > 0.08;
    if (moonMat) {
      moonMat.opacity = Math.max(0, (m - 0.15) / 0.85);
      moonMesh.visible = m > 0.16;
    }

    scene.fog.color.copy(dayFog).lerp(nightFog, m);
    scene.fog.density = 0.02 + m * 0.014;
    keyLight.color.copy(dayKey).lerp(nightKey, m);
    keyLight.intensity = 2.15 - m * 0.7;
    hemiLight.color.copy(dayHemiSky).lerp(nightHemiSky, m);
    hemiLight.intensity = 1.08 - m * 0.3;
    if (groundTable) groundTable.material.color.copy(dayGround).lerp(nightGround, m);

    const flicker = REDUCED_MOTION
      ? 1.0
      : 0.94 + Math.sin(elapsed * 3.1) * 0.04 + Math.sin(elapsed * 7.3) * 0.02;
    const glowFactor = 0.22 + m * 0.78;
    porchGlow.intensity = 8.2 * glowFactor * flicker;
    backGlow.intensity = 5.0 * glowFactor * flicker;
    interiorGlow.intensity = 5.2 * glowFactor * flicker;
    if (neoLogoLight) neoLogoLight.intensity = 1.4 * glowFactor;
    if (weedLogoLight) weedLogoLight.intensity = 1.4 * glowFactor;

    windowGlassMaterials.forEach((mat) => {
      mat.emissiveIntensity = (0.38 + m * 1.32) * flicker;
    });

    fairyBulbs.forEach((bulb) => {
      const twinkle = REDUCED_MOTION ? 1.0 : 0.72 + Math.sin(elapsed * 2.8 + bulb.phase) * 0.28;
      bulb.mat.emissiveIntensity = (0.12 + m * bulb.base) * twinkle;
    });
    if (lanternGlassMat) lanternGlassMat.emissiveIntensity = (0.28 + m * 1.75) * flicker;
    if (lanternGlowLight) lanternGlowLight.intensity = 3.8 * glowFactor * flicker;

    smokePuffs.forEach((puff) => {
      const t = ((REDUCED_MOTION ? 0.4 : elapsed * 0.22) + puff.userData.phase) % 1;
      const o = puff.userData.origin;
      puff.position.set(
        o.x + Math.sin(t * Math.PI * 2 + puff.userData.phase * 6) * 0.16 + t * 0.42,
        o.y + t * 1.55,
        o.z + Math.cos(t * Math.PI * 2) * 0.1 - t * 0.14
      );
      const s = 0.26 + t * 0.68;
      puff.scale.set(s, s, 1);
      puff.material.opacity = Math.sin(t * Math.PI) * (0.34 + m * 0.12);
    });

    for (let i = dropAnims.length - 1; i >= 0; i--) {
      const anim = dropAnims[i];
      anim.age += dt;
      const t = Math.min(1, anim.age / anim.duration);
      anim.obj.position.lerpVectors(anim.startPos, anim.targetPos, 1 - Math.pow(1 - t, 3));
      const scaleEase =
        t === 1 ? 1 : 0.35 + 0.65 * (1 + Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * 2.094) * -0.4);
      anim.obj.scale.setScalar(Math.max(0.1, scaleEase));
      if (t >= 1) {
        anim.obj.position.copy(anim.targetPos);
        anim.obj.scale.setScalar(1);
        dropAnims.splice(i, 1);
      }
    }

    if (state.snowOn && !REDUCED_MOTION) {
      const pos = snowGeo.attributes.position;
      for (let i = 0; i < snowCount; i++) {
        let y = pos.getY(i) - snowSpeeds[i] * dt;
        let x = pos.getX(i) + Math.sin(elapsed * 0.65 + snowDrifts[i]) * 0.22 * dt;
        if (y < -0.5) {
          y = 11.5;
          x = (Math.random() - 0.5) * 18;
        }
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();
