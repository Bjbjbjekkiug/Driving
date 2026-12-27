import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a8d9f0');
scene.fog = new THREE.Fog('#a8d9f0', 95, 250);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .1, 380);
camera.position.set(0, 5.1, 9.8);

scene.add(new THREE.HemisphereLight('#d8efff', '#6b735a', 2.1));
const sun = new THREE.DirectionalLight('#fff0d1', 3.1);
sun.position.set(-22, 35, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
sun.shadow.bias = -.0005;
scene.add(sun);

const mats = {};
function material(name, color, roughness = .82, metalness = 0) {
  return mats[name] ||= new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
const grassMat = material('grass', '#669b53');
const roadMat = material('road', '#343a40', .94);
const shoulderMat = material('shoulder', '#b8b4a4');
const lineMat = material('line', '#f4e9c9');
const white = material('white', '#e4edf0', .28, .2);
const tireMat = material('tire', '#202326', .97);
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#6a9cae', roughness: .18, metalness: .12, transparent: true, opacity: .86, clearcoat: .8 });
const lampMat = new THREE.MeshStandardMaterial({ color: '#fff2b5', emissive: '#ffcf68', emissiveIntensity: .7 });
const tailMat = new THREE.MeshStandardMaterial({ color: '#b92f27', emissive: '#7a160f', emissiveIntensity: .35 });

function surfaceTexture(base, specks, seed, repeatX, repeatY) {
  const tile = document.createElement('canvas'); tile.width = tile.height = 256;
  const c = tile.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, 256, 256);
  let state = seed;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 14000; i++) {
    const alpha = .025 + random() * .11;
    c.fillStyle = `rgba(${specks},${alpha})`;
    const x = random() * 256, y = random() * 256, size = .4 + random() * 2;
    c.fillRect(x, y, size * (random() * 2 + .5), size * .45);
  }
  const texture = new THREE.CanvasTexture(tile);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
grassMat.map = surfaceTexture('#71965a', '220,239,187', 1997, 170, 170);
roadMat.map = surfaceTexture('#393d40', '220,224,218', 814, 7, 370);
grassMat.needsUpdate = roadMat.needsUpdate = true;

const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), grassMat);
ground.rotation.x = -Math.PI / 2; ground.position.y = -.09; ground.receiveShadow = true; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 1100), roadMat);
road.rotation.x = -Math.PI / 2; road.position.set(0, -.025, -480); road.receiveShadow = true; scene.add(road);
for (const x of [-6.75, 6.75]) {
  const edge = new THREE.Mesh(new THREE.BoxGeometry(.19, .035, 1100), lineMat);
  edge.position.set(x, .01, -480); edge.receiveShadow = true; scene.add(edge);
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(.55, .06, 1100), shoulderMat);
  shoulder.position.set(x * 1.055, -.005, -480); scene.add(shoulder);
}

const dashMeshes = [];
for (const x of [-2.17, 2.17]) for (let i = 0; i < 44; i++) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(.13, .025, 3.25), lineMat);
  dash.position.set(x, .012, -i * 12 - 4); scene.add(dash); dashMeshes.push(dash);
}

function box(parent, size, pos, mat, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...pos); mesh.castShadow = opts.castShadow !== false; mesh.receiveShadow = true;
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  parent.add(mesh); return mesh;
}
function sphere(parent, radius, pos, mat, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), mat);
  mesh.position.set(...pos); mesh.scale.set(...scale); mesh.castShadow = true; parent.add(mesh); return mesh;
}
function makeCar(color, player = false, style = 0) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .28, metalness: .18, clearcoat: .75, clearcoatRoughness: .2 });
  const darkGlass = glassMat;
  const width = player ? 1.85 : 1.7 + style % 2 * .13;
  const length = player ? 3.75 : 3.45 + style % 3 * .28;
  const height = style === 2 && !player ? 1.7 : 1.38;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(width, .62, length, 5, .16), paint);
  shell.position.set(0, .65, 0); shell.castShadow = true; shell.receiveShadow = true; group.add(shell);
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(width * .86, .47, length * .52, 4, .16), paint);
  cabin.position.set(0, 1.12, -.03); cabin.castShadow = true; cabin.receiveShadow = true; group.add(cabin);
  // panoramic windshield and rear glass, with a separate roof for crisp reflections
  box(group, [width * .79, .44, length * .33], [0, 1.1, -.27], darkGlass, { castShadow: false });
  box(group, [width * .77, .32, length * .2], [0, 1.11, length * .355], darkGlass, { castShadow: false });
  box(group, [width * .82, .065, length * .32], [0, 1.37, .19], paint);
  box(group, [width * 1.01, .12, length * .15], [0, .94, -length * .51], paint);
  for (const side of [-1, 1]) {
    const wheelGeo = new THREE.CylinderGeometry(.39, .39, .22, 20);
    const wheel = new THREE.Mesh(wheelGeo, tireMat); wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * width * .51, .4, -.98); wheel.castShadow = true; group.add(wheel);
    const wheelRear = wheel.clone(); wheelRear.position.z = .98; group.add(wheelRear);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .23, 12), material('rim', '#929b9e', .31, .72));
    rim.rotation.z = Math.PI / 2; rim.position.copy(wheel.position); group.add(rim);
    const rimBack = rim.clone(); rimBack.position.z = .98; group.add(rimBack);
    box(group, [.07, .14, .26], [side * (width * .5 + .01), .91, -.1], paint);
  }
  for (const side of [-1, 1]) {
    box(group, [.31, .16, .045], [side * width * .34, .78, -length * .503], lampMat, { castShadow: false });
    box(group, [.27, .16, .045], [side * width * .35, .77, length * .503], tailMat, { castShadow: false });
  }
  if (player) {
    // Subtle contrasting hood stripe and visible driver silhouette.
    box(group, [.13, .025, .66], [0, .98, -1.34], material('stripe', '#fff0cd', .38), { castShadow: false });
    sphere(group, .16, [0, 1.12, -.19], material('driverHair', '#3c302b'), [.8, 1.1, .8]);
  }
  return group;
}

const player = makeCar('#e95d45', true);
player.scale.setScalar(.84);
player.position.set(0, 0, 1.5); scene.add(player);
const trafficColors = ['#4d8d9c', '#d9ae4b', '#6f8061', '#9a7270', '#c6c8be', '#527a9a'];
const traffic = [];
function addTraffic(lane, z) {
  const style = Math.floor(Math.random() * 3);
  const car = makeCar(trafficColors[Math.floor(Math.random() * trafficColors.length)], false, style);
  car.scale.setScalar(style === 2 ? .96 : .89);
  car.position.set(lane * 2.17, 0, z); scene.add(car);
  traffic.push({ mesh: car, lane, z, speed: 4 + Math.random() * 8 });
}

// Low rolling hills and rows of varied roadside trees create real depth without external assets.
const scenery = [];
function makeTree(x, z, scale, pine = false) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.13, .2, 1.2, 7), material('bark', '#65503a'));
  trunk.position.y = .6; trunk.castShadow = true; group.add(trunk);
  if (pine) {
    for (let i = 0; i < 3; i++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(.75 - i * .12, 1.5, 8), material(`pine${i}`, i % 2 ? '#416d48' : '#527e50'));
      crown.position.y = 1.35 + i * .62; crown.castShadow = true; group.add(crown);
    }
  } else {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 1), material('leaves', ['#5e8955', '#6f9659', '#668c62'][Math.floor(Math.random() * 3)]));
    crown.position.y = 1.85; crown.scale.set(1, 1.12, .92); crown.castShadow = true; group.add(crown);
  }
  group.position.set(x, 0, z); group.scale.setScalar(scale); scene.add(group); scenery.push(group);
}
for (let i = 0; i < 48; i++) {
  const z = -i * 8 - 12;
  makeTree(-10 - Math.random() * 9, z, .65 + Math.random() * .65, Math.random() < .35);
  makeTree(10 + Math.random() * 9, z - 3, .65 + Math.random() * .7, Math.random() < .35);
}
for (let i = 0; i < 7; i++) {
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), material(`hill${i}`, i % 2 ? '#88a878' : '#789b71'));
  hill.scale.set(24 + Math.random() * 18, 5 + Math.random() * 5, 18);
  hill.position.set((i - 3) * 29, -3, -85 - Math.random() * 35); scene.add(hill);
}
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 16), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }));
sunDisc.position.set(-42, 38, -160); scene.add(sunDisc);

const distanceEl = document.querySelector('#distance'), bestEl = document.querySelector('#best');
const speedEl = document.querySelector('#speed');
let playing = false, crashed = false, steer = 0, lateralVelocity = 0, carX = 0;
let speed = 0, distance = 0, spawnTimer = 1, lastTime = 0, soundOn = true, audio;
let best = Number(localStorage.getItem('wacky-best') || 0);
bestEl.innerHTML = `${String(best).padStart(4, '0')} <i>m</i>`;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

function update(dt) {
  if (playing) {
    // Speed, steering inertia, grip and a little body roll make the handling feel like a car.
    speed = Math.min(34, speed + dt * 2.3);
    const steerAccel = steer * (4.4 + speed * .045) - lateralVelocity * (1.35 + speed * .035);
    lateralVelocity += steerAccel * dt;
    lateralVelocity = THREE.MathUtils.clamp(lateralVelocity, -8.2, 8.2);
    carX += lateralVelocity * dt;
    if (Math.abs(carX) > 5.15) {
      carX = THREE.MathUtils.clamp(carX, -5.15, 5.15);
      lateralVelocity *= -.32;
      speed = Math.max(9, speed - 3.5 * dt);
    }
    player.position.x = THREE.MathUtils.damp(player.position.x, carX, 13, dt);
    player.rotation.z = THREE.MathUtils.damp(player.rotation.z, -lateralVelocity * .025, 7, dt);
    player.rotation.y = THREE.MathUtils.damp(player.rotation.y, -lateralVelocity * .018, 5, dt);
    const travel = speed * dt;
    distance += travel * .7;
    for (const dash of dashMeshes) {
      dash.position.z += travel;
      if (dash.position.z > 12) dash.position.z -= 528;
    }
    for (const tree of scenery) {
      tree.position.z += travel;
      if (tree.position.z > 24) tree.position.z -= 390;
    }
    for (const item of traffic) {
      item.z += Math.max(3, speed - item.speed) * dt;
      item.mesh.position.z = item.z;
      if (item.z > 20) { scene.remove(item.mesh); item.remove = true; }
      const closeZ = Math.abs(item.z - player.position.z) < 3.1;
      const closeX = Math.abs(item.mesh.position.x - player.position.x) < 1.62;
      if (closeZ && closeX) crash();
    }
    for (let i = traffic.length - 1; i >= 0; i--) if (traffic[i].remove) traffic.splice(i, 1);
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      const lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
      if (!traffic.some(item => item.lane === lane && item.z < -34)) addTraffic(lane, -115 - Math.random() * 20);
      spawnTimer = Math.max(.95, 2.15 - speed * .025) * (.8 + Math.random() * .5);
    }
  }
  camera.position.x = THREE.MathUtils.damp(camera.position.x, player.position.x * .53, 2.2, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, 5.05 + speed * .008, 2.2, dt);
  camera.lookAt(player.position.x * .28, .6, -8);
  distanceEl.innerHTML = `${String(Math.floor(distance)).padStart(4, '0')} <i>m</i>`;
  speedEl.textContent = Math.round(speed * 5.3);
}

function frame(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, .04); lastTime = time;
  update(dt); renderer.render(scene, camera); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function start() {
  for (const item of traffic) scene.remove(item.mesh);
  traffic.length = 0; distance = 0; speed = 20; carX = 0; lateralVelocity = 0;
  player.position.x = 0; player.rotation.set(0, 0, 0); spawnTimer = .7;
  playing = true; crashed = false;
  document.querySelector('#intro').classList.add('hidden');
  document.querySelector('#crash').classList.add('hidden');
}
function crash() {
  if (!playing) return;
  playing = false; crashed = true; speed *= .34; lateralVelocity *= -.25;
  player.rotation.z = (player.position.x < 0 ? -1 : 1) * .42;
  const score = Math.floor(distance);
  document.querySelector('#finalDistance').textContent = `${score} m`;
  if (score > best) {
    best = score; localStorage.setItem('wacky-best', String(best));
    bestEl.innerHTML = `${String(best).padStart(4, '0')} <i>m</i>`;
  }
  setTimeout(() => document.querySelector('#crash').classList.remove('hidden'), 500);
  if (soundOn) beep(112, .2);
}
function beep(freq, duration) {
  try {
    audio ||= new AudioContext(); const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(.04, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
    osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration);
  } catch {}
}

document.querySelector('#start').addEventListener('click', start);
document.querySelector('#retry').addEventListener('click', start);
document.querySelector('#sound').addEventListener('click', e => {
  soundOn = !soundOn; e.currentTarget.textContent = soundOn ? '🔊' : '🔇';
});
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd', 'A', 'D'].includes(e.key)) e.preventDefault();
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') steer = -1;
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') steer = 1;
  if (e.key === ' ' && crashed) start();
});
addEventListener('keyup', e => {
  if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].includes(e.key)) steer = 0;
});
let pointerSteer = false;
canvas.addEventListener('pointerdown', e => {
  if (!playing) return;
  pointerSteer = true; steer = e.clientX < innerWidth / 2 ? -1 : 1;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', () => { pointerSteer = false; steer = 0; });
canvas.addEventListener('pointercancel', () => { pointerSteer = false; steer = 0; });
