import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { Link } from "react-router-dom";

const RAD = Math.PI / 180;
const EPS = 23.4393 * RAD;
const J2000 = Date.UTC(2000, 0, 1, 12);
const AU_KM = 149597870.7;
const nowDays = () => (Date.now() - J2000) / 864e5;
const clampDays = (d) => Math.min(18627, Math.max(-73048, d)); // 1800 to 2050

// radius km, flattening, pole RA/Dec (IAU), rotation hours (negative = retrograde), tilt°, mass 10²⁴ kg, gravity m/s², mean °C, moons
const body = (name, tex, radius, flat, ra, dec, hours, tilt, mass, g, temp, moons, el) =>
  ({ name, tex, radius, flat, ra, dec, hours, tilt, mass, g, temp, moons, el });

// el: JPL approximate Keplerian elements [a, e, I, L, perihelion, node] then their change per century
const BODIES = [
  body("Sun", "sun.jpg", 695700, 0, 286.13, 63.87, 609.12, 7.25, 1988500, 274, 5505, 0),
  body("Mercury", "mercury.jpg", 2439.7, 0, 281.01, 61.41, 1407.6, 0.03, 0.33, 3.7, 167, 0,
    [0.38709927,0.20563593,7.00497902,252.2503235,77.45779628,48.33076593, 3.7e-7,1.906e-5,-0.00594749,149472.67411175,0.16047689,-0.12534081]),
  body("Venus", "venus_atmosphere.jpg", 6051.8, 0, 272.76, 67.16, -5832.5, 177.4, 4.87, 8.87, 464, 0,
    [0.72333566,0.00677672,3.39467605,181.9790995,131.60246718,76.67984255, 3.9e-6,-4.107e-5,-0.0007889,58517.81538729,0.00268329,-0.27769418]),
  body("Earth", "earth_daymap.jpg", 6371, 0.00335, 0, 90, 23.934, 23.44, 5.97, 9.81, 15, 1,
    [1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0, 5.62e-6,-4.392e-5,-0.01294668,35999.37244981,0.32327364,0]),
  body("Moon", "moon.jpg", 1737.4, 0.0012, 269.99, 66.54, 655.72, 6.68, 0.073, 1.62, -20, 0),
  body("Mars", "mars.jpg", 3389.5, 0.0059, 317.68, 52.89, 24.623, 25.19, 0.642, 3.71, -65, 2,
    [1.52371034,0.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891, 1.847e-5,7.882e-5,-0.00813131,19140.30268499,0.44441088,-0.29257343]),
  body("Jupiter", "jupiter.jpg", 69911, 0.0649, 268.06, 64.5, 9.925, 3.13, 1898, 24.79, -110, 115,
    [5.202887,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909, -0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106]),
  body("Saturn", "saturn.jpg", 58232, 0.098, 40.59, 83.54, 10.656, 26.73, 568, 10.44, -140, 293,
    [9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448, -0.0012506,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794]),
  body("Uranus", "uranus.jpg", 25362, 0.023, 257.31, -15.18, -17.24, 97.77, 86.8, 8.69, -195, 29,
    [19.18916464,0.04725744,0.77263783,313.23810451,170.9542763,74.01692503, -0.00196176,-4.397e-5,-0.00242939,428.48202785,0.40805281,0.04240589]),
  body("Neptune", "neptune.jpg", 24622, 0.017, 299.36, 43.46, 16.11, 28.32, 102, 11.15, -200, 16,
    [30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574, 0.00026291,5.105e-5,0.00035372,218.45945325,-0.32241464,-0.00508664]),
];

BODIES.push(body("Pluto", "pluto.jpg", 1188.3, 0, 132.99, -6.16, 153.29, 122.5, 0.013, 0.62, -229, 5,
  [39.48211675,0.2488273,17.14001206,238.92903833,224.06891629,110.30393684, -0.00031596,5.17e-5,4.818e-5,145.20780515,-0.04062942,-0.01183482]));

// Moons: distance km, degrees per day, starting angle, days offset, display orbit (in parent radii)
const moonOf = (parent, name, radius, mass, g, temp, km, rate, L0, t0, orbitR, min = 0) => {
  const host = BODIES.find((b) => b.name === parent);
  return { ...body(name, `${name.toLowerCase()}.jpg`, radius, name === "Phobos" ? 0.25 : 0, host.ra, host.dec, Math.abs(8640 / rate), 0, mass, g, temp, 0), parent, host, km, rate, L0, t0, orbitR, min };
};
BODIES.push(
  moonOf("Mars", "Phobos", 11.3, 1.07e-8, 0.0057, -40, 9376, 1128.844, 35, 0, 1.8, 0.09),
  moonOf("Mars", "Deimos", 6.2, 1.5e-9, 0.003, -40, 23463, 285.162, 200, 0, 2.7, 0.07),
  moonOf("Jupiter", "Io", 1821.6, 0.089, 1.8, -143, 421800, 203.48895579, 106.07719, 8544.5, 1.6),
  moonOf("Jupiter", "Europa", 1560.8, 0.048, 1.31, -160, 671100, 101.374724735, 175.73161, 8544.5, 2.1),
  moonOf("Jupiter", "Ganymede", 2634.1, 0.148, 1.43, -163, 1070400, 50.317609207, 120.55883, 8544.5, 2.7),
  moonOf("Jupiter", "Callisto", 2410.3, 0.108, 1.24, -139, 1882700, 21.571071177, 84.44459, 8544.5, 3.5)
);

// Real small worlds. Orbit: a (AU), e, inclination, node, perihelion argument, mean anomaly, epoch (days from J2000)
const smallBody = (name, tex, radius, flat, ra, dec, hours, tilt, mass, g, temp, min, [a, e, i, node, argp, M, epoch], note) => {
  const rate = 360 / (a ** 1.5 * 365.25), peri = node + argp;
  return { ...body(name, tex, radius, flat, ra, dec, hours, tilt, mass, g, temp, 0,
    [a, e, i, M - rate * epoch + peri, peri, node, 0, 0, 0, rate * 36525, 0, 0]), min, note, tp: epoch - M / rate };
};
BODIES.push(
  smallBody("Ceres", "ceres.jpg", 469.7, 0.075, 291.43, 66.76, 9.07, 4, 0.000938, 0.28, -101, 0.19,
    [2.767, 0.0789, 10.59, 80.25, 73.42, 60.08, 8655.5], "A dwarf planet and the largest object in the asteroid belt. NASA's Dawn spacecraft orbited it from 2015."),
  smallBody("Vesta", "vesta.jpg", 262.7, 0.22, 309.03, 42.23, 5.342, 29, 0.000259, 0.25, null, 0.15,
    [2.362, 0.0894, 7.14, 103.71, 151.66, 169.35, 8655.5], "One of the largest asteroids, with a giant crater near its south pole. Dawn orbited it in 2011 and 2012."),
  smallBody("Halley", null, 5.5, 0.45, 0, 90, 52.8, null, 2.2e-10, 0.0005, null, 0.15,
    [17.834, 0.96714, 162.26, 58.42, 111.33, 0, -5074.04], "Halley's Comet returns about every 76 years. It was last closest to the Sun in 1986 and is due again in 2061.")
);

// More moons: [parent, name, radius, mass, gravity, °C, orbit km, days (minus = backwards), display orbit]
[["Saturn","Mimas",198.2,3.75e-5,0.064,-209,185540,0.942422,2.7],["Saturn","Enceladus",252.1,1.08e-4,0.113,-198,238040,1.370218,3],
 ["Saturn","Tethys",531,6.17e-4,0.146,-187,294670,1.887802,3.35],["Saturn","Dione",561.4,1.1e-3,0.232,-186,377420,2.736916,3.75],
 ["Saturn","Rhea",763.8,2.31e-3,0.264,-174,527070,4.518212,4.3],["Saturn","Titan",2574.7,0.1345,1.35,-179,1221870,15.945421,5.3],
 ["Saturn","Iapetus",734.5,1.81e-3,0.223,-143,3560840,79.3215,7],["Uranus","Miranda",235.8,6.4e-5,0.079,-187,129900,-1.413479,1.7],
 ["Uranus","Ariel",578.9,1.25e-3,0.27,-213,190900,-2.520379,2.1],["Uranus","Umbriel",584.7,1.28e-3,0.23,-198,266000,-4.144176,2.6],
 ["Uranus","Titania",788.4,3.4e-3,0.37,-203,436300,-8.705867,3.3],["Uranus","Oberon",761.4,3.08e-3,0.35,-203,583500,-13.463234,4],
 ["Neptune","Triton",1353.4,0.0214,0.78,-235,354760,-5.876854,2.4],["Pluto","Charon",606,1.59e-3,0.29,-220,19596,6.38723,3]]
  .forEach(([parent, name, radius, mass, g, temp, km, days, orbitR], i) =>
    BODIES.push(moonOf(parent, name, radius, mass, g, temp, km, 360 / days, (i * 67) % 360, 0, orbitR)));

// More famous small bodies: [name, radius, mass, gravity, °C, rotation h, known moons, orbit, note]
[["Eris",1163,0.0166,0.82,-231,379,1,[67.9,0.436,44,35.9,151.6,211,9455.5],"A distant dwarf planet almost as big as Pluto. Its discovery led to Pluto's reclassification."],
 ["Haumea",780,0.004,0.4,-241,3.9,2,[43.1,0.195,28.2,122.1,239,223,9455.5],"An egg-shaped dwarf planet that spins once in under four hours."],
 ["Makemake",715,0.0031,0.4,-239,22.8,1,[45.499,0.1604,29.0,79.44,296.07,140.1,0],"A reddish, icy dwarf planet beyond Neptune."],
 ["Sedna",500,null,null,-261,10.3,0,[506.4,0.8496,11.93,144.4,311.28,357.59,0],"One of the most distant known worlds, on an orbit lasting about 11,000 years."],
 ["Pallas",256,2.0e-4,0.21,null,7.8,0,[2.7701,0.2302,34.93,172.92,310.87,40.6,8655.5],"The third largest asteroid, on a steeply tilted orbit."],
 ["Hygiea",217,8.7e-5,0.12,null,13.8,0,[3.1399,0.111,3.83,283.17,312.48,75.18,8655.5],"The fourth largest asteroid, very dark and nearly round."],
 ["Psyche",111,2.3e-5,0.14,null,4.2,0,[2.9237,0.1342,3.1,150.03,229.41,243.16,8655.5],"A metal-rich asteroid, the target of NASA's Psyche mission."],
 ["Encke",2.4,null,null,null,11,0,[2.2196,0.8483,11.47,334.28,187.05,222.67,8233.5],"A comet that returns every 3.3 years, one of the shortest periods known."],
 ["Hale-Bopp",30,null,null,null,11.5,0,[177.43,0.995,89.29,282.73,130.41,3.878,8292.5],"The Great Comet of 1997, visible to the naked eye for about 18 months."]]
  .forEach(([name, radius, mass, g, temp, hours, moons, orbit, note]) =>
    BODIES.push({ ...smallBody(name, null, radius, name === "Haumea" ? 0.45 : 0, 0, 90, hours, null, mass, g, temp, 0.15, orbit, note), moons }));

const COMETS = ["Halley", "Encke", "Hale-Bopp"];
const typeOf = (b) => b.name === "Sun" ? "Star"
  : b.name === "Moon" || b.parent ? "Moon"
  : COMETS.includes(b.name) ? "Comet"
  : ["Pluto", "Ceres", "Eris", "Haumea", "Makemake"].includes(b.name) ? "Dwarf planet"
  : b.name === "Sedna" ? "Dwarf planet candidate"
  : ["Vesta", "Pallas", "Hygiea", "Psyche"].includes(b.name) ? "Asteroid"
  : "Planet";

// Ecliptic coordinates to three.js (y is up)
const toScene = (x, y, z) => new THREE.Vector3(x, z, -y);

function planetAU(el, d) {
  const [a, e, I, L, peri, node] = el.slice(0, 6).map((v, i) => v + (el[i + 6] * d) / 36525);
  const M = ((((L - peri) % 360) + 360) % 360) * RAD;
  let E = e > 0.8 ? Math.PI : M;
  for (let i = 0; i < (e > 0.8 ? 30 : 6); i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (peri - node) * RAD, O = node * RAD, i = I * RAD;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), ci = Math.cos(i);
  return toScene(
    (cw * cO - sw * sO * ci) * x + (-sw * cO - cw * sO * ci) * y,
    (cw * sO + sw * cO * ci) * x + (-sw * sO + cw * cO * ci) * y,
    sw * Math.sin(i) * x + cw * Math.sin(i) * y
  );
}

// Moon relative to Earth, in km (accurate to a degree or two)
function moonKm(d) {
  const M = (134.963 + 13.064993 * d) * RAD;
  const lon = (218.316 + 13.176396 * d) * RAD + 6.289 * RAD * Math.sin(M);
  const lat = 5.128 * RAD * Math.sin((93.272 + 13.22935 * d) * RAD);
  const r = 385001 - 20905 * Math.cos(M);
  return toScene(r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat));
}

const sizeOf = (b, real) => real ? (b.radius / AU_KM) * 100 : b.name === "Sun" ? 5 : Math.max(0.7 * Math.sqrt(b.radius / 6371), b.min || 0);
const place = (au, real) => au.multiplyScalar(real ? 100 : 30 / Math.sqrt(au.length() || 1));
const placeMoon = (km, real) => real ? km.multiplyScalar(100 / AU_KM) : km.setLength(2);
const periodDays = (b) => b.name === "Moon" ? 27.32166 : b.parent ? Math.abs(360 / b.rate) : (36525 * 360) / b.el[9];

// A moon's position around its planet, in the planet's equator plane
function moonAt(b, tilt, d, real) {
  const n = new THREE.Vector3(0, 1, 0).applyQuaternion(tilt.quaternion);
  const u = new THREE.Vector3(1, 0, 0).projectOnPlane(n).normalize();
  const a = ((b.L0 + b.rate * (d + b.t0)) % 360) * RAD;
  return u.multiplyScalar(Math.cos(a)).addScaledVector(n.cross(u), Math.sin(a))
    .multiplyScalar(real ? (b.km * 100) / AU_KM : sizeOf(b.host, false) * b.orbitR);
}

const SPEEDS = [["Real time", 1 / 86400], ["1 minute/s", 1 / 1440], ["1 hour/s", 1 / 24], ["1 day/s", 1], ["10 days/s", 10], ["1 month/s", 30.4], ["1 year/s", 365.25]];

// Lumpy shape for small moons and passing rocks
function rockGeometry() {
  const geo = new THREE.SphereGeometry(1, 32, 24);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.18 * Math.sin(3 * v.x + 1) * Math.sin(4 * v.y) + 0.12 * Math.sin(5 * v.z + 2 * v.x));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Decorative comets and asteroids that swing past the Sun on curved paths
function createTravellers(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  const fade = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(1, "rgba(120,190,255,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), blending: THREE.AdditiveBlending, depthWrite: false });
  const rock = rockGeometry();
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a8078, roughness: 1 });
  const random = (size) => (Math.random() - 0.5) * size;
  const TAIL = 120;

  function launch(t) {
    const angle = Math.random() * Math.PI * 2;
    t.pos.set(Math.cos(angle) * 200, random(40), Math.sin(angle) * 200);
    t.vel.set(random(120), random(10), random(120)).sub(t.pos).setLength(t.comet ? 10 + Math.random() * 6 : 5 + Math.random() * 7);
  }

  const things = Array.from({ length: 36 }, (_, i) => {
    const t = { comet: i < 6, pos: new THREE.Vector3(), vel: new THREE.Vector3() };
    if (t.comet) {
      t.obj = new THREE.Group();
      const head = new THREE.Sprite(glow);
      head.scale.setScalar(3);
      const geo = new THREE.BufferGeometry();
      const colors = new Float32Array(TAIL * 3);
      for (let j = 0; j < TAIL; j++) colors.set([0.5, 0.75, 1].map((c) => c * (1 - j / TAIL)), j * 3);
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      t.tail = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.5, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      t.tail.frustumCulled = false;
      t.jitter = Array.from({ length: TAIL }, () => new THREE.Vector3(random(0.2), random(0.2), random(0.2)));
      t.obj.add(head, t.tail);
    } else {
      t.obj = new THREE.Mesh(rock, stone);
      t.obj.scale.setScalar(0.15 + Math.random() * 0.35);
    }
    launch(t);
    t.pos.addScaledVector(t.vel, Math.random() * 30); // already on their way
    root.add(t.obj);
    return t;
  });

  const away = new THREE.Vector3(), point = new THREE.Vector3();
  return {
    update(dt, show) {
      root.visible = show;
      if (!show) return;
      things.forEach((t) => {
        const r = t.pos.length();
        t.vel.addScaledVector(t.pos, (-1500 * dt) / (r * r * r)); // the Sun's pull
        t.pos.addScaledVector(t.vel, dt);
        if (r > 240 || r < 7) launch(t);
        t.obj.position.copy(t.pos);
        if (!t.comet) {
          t.obj.rotation.x += dt * 0.7;
          t.obj.rotation.y += dt * 0.4;
          return;
        }
        // Comet tails always point away from the Sun and grow near it
        away.copy(t.pos).normalize();
        const length = THREE.MathUtils.clamp(900 / r, 6, 35);
        const attr = t.tail.geometry.attributes.position;
        t.jitter.forEach((j, k) => {
          point.copy(away).add(j).multiplyScalar((k / TAIL) * length);
          attr.setXYZ(k, point.x, point.y, point.z);
        });
        attr.needsUpdate = true;
      });
    },
  };
}

export default function SolarSystem() {
  const mountRef = useRef(null);
  const sim = useRef({ d: nowDays() });
  const api = useRef({});
  const [ui, setUi] = useState({ speed: 3, dir: 1, paused: false, real: false, orbits: true, labels: true, belt: true, night: 0.08, exposure: 1, zoom: 1 });
  const [selected, setSelected] = useState(null);
  const [missing, setMissing] = useState([]);
  const [days, setDays] = useState(sim.current.d);
  const dateRef = useRef(null);
  const [showSettings, setShowSettings] = useState(false);
  useEffect(() => {
    const el = dateRef.current;
    if (el && document.activeElement !== el) el.value = new Date(J2000 + days * 864e5).toISOString().slice(0, 10);
  }, [days]);
  const set = (patch) => setUi((u) => ({ ...u, ...patch }));
  Object.assign(sim.current, ui);

  useEffect(() => {
    const mount = mountRef.current;
    const s = sim.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const labelRenderer = new CSS2DRenderer();
    Object.assign(labelRenderer.domElement.style, { position: "absolute", top: 0, left: 0, pointerEvents: "none" });
    mount.append(renderer.domElement, labelRenderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010208);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.000001, 100000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxDistance = 20000;
    controls.enableZoom = false;
    controls.dampingFactor = 0.08;
    camera.position.set(0, 300, 500);
    let zoomGoal = null;
    const clampDist = (v) => THREE.MathUtils.clamp(v, controls.minDistance || 0.001, controls.maxDistance);
    const listeners = new AbortController();
    mount.addEventListener("wheel", (e) => {
      e.preventDefault();
      controls.enableZoom = false;
      const delta = THREE.MathUtils.clamp(e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 10 : 1), -150, 150);
      const factor = Math.exp(delta * 0.0028 * s.zoom);
      if (fly) fly.toLen *= factor;
      else {
        const name = delta < 0 && pick(e, 60);
        if (name && byName[name] !== focused) {
          if (!card) lock(byName[name]);
          else if (byName[name].b.parent === card) return api.current.focus(name); // planet to its moon
        }
        zoomGoal = clampDist((zoomGoal ?? camera.position.distanceTo(controls.target)) * factor);
      }
    }, { passive: false, capture: true, signal: listeners.signal });

    // Crisp point stars at any zoom level
    const starPos = new Float32Array(18000);
    const v3 = new THREE.Vector3();
    for (let i = 0; i < 6000; i++) v3.randomDirection().multiplyScalar(40000).toArray(starPos, i * 3);
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xaab4c8, size: 1.4, sizeAttenuation: false }));
    scene.add(stars);

    const sunlight = new THREE.PointLight(0xfff4e8, 3, 0, 0);
    const ambient = new THREE.AmbientLight(0xffffff, s.night);
    scene.add(sunlight, ambient);
    const travellers = createTravellers(scene);
    const rock = rockGeometry();

    const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY" });
    let disposed = false;
    const load = (file, apply, color = true) =>
      loader.load(`${import.meta.env.BASE_URL}textures/${file}`, (image) => {
        if (disposed) return image.close();
        const t = new THREE.Texture(image);
        t.flipY = false;
        t.needsUpdate = true;
        if (color) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        apply(t);
      }, undefined, () => {
        // larger maps are optional, so only report the basic ones
        if (file.startsWith("2k_")) setMissing((m) => (m.includes(file) ? m : [...m, file]));
      });

    // Sharper maps are loaded only for the body you are viewing, to save graphics memory
    const hiPrefix = (name) => !/^(sun|mercury|venus|earth|moon|mars|jupiter|saturn)/.test(name) ? null : name.startsWith("venus") ? "4k_" : "8k_";
    const upgrade = (item) => item.slots.forEach((m) => {
      const prefix = hiPrefix(m.name);
      if (!prefix || m.hi || m.loading) return;
      m.loading = true;
      load(prefix + m.name, (t) => {
        m.loading = false;
        if (focused !== item) return t.dispose();
        m.hi = t;
        m.apply(t);
      }, m.color);
    });
    const downgrade = (item) => item?.slots.forEach((m) => {
      if (!m.hi || !m.base) return;
      m.apply(m.base);
      m.hi.dispose();
      m.hi.image.close();
      m.hi = null;
    });

    load("2k_stars_milky_way.jpg", (t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = t;
      scene.backgroundIntensity = 0.45;
    });

    const sphere = new THREE.SphereGeometry(1, 128, 96);

    const atmosphere = (color) => new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) } },
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying float glow;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          float rim = clamp(-dot(n, normalize(-mv.xyz)) / 0.24, 0.0, 1.0);
          float day = smoothstep(-0.3, 0.5, dot(n, normalize(viewMatrix[3].xyz - mv.xyz)));
          glow = rim * rim * day;
          gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <logdepthbuf_pars_fragment>
        uniform vec3 color;
        varying float glow;
        void main() {
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4(color, glow);
        }`,
    });

    const items = BODIES.map((b) => {
      const group = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
      const ra = b.ra * RAD, dec = b.dec * RAD;
      const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
      tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
        toScene(x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)));

      const material = b.name === "Sun"
        ? new THREE.MeshBasicMaterial({ color: 0xffa52e })
        : new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 1, metalness: 0 });
      const mesh = new THREE.Mesh(b.radius < 20 ? rock : sphere, material);
      mesh.userData.name = b.name;
      const slots = [];
      const slot = (name, apply, color = true) => {
        const m = { name, apply, color };
        slots.push(m);
        load(`2k_${name}`, (t) => { m.base = t; if (!m.hi) apply(t); }, color);
      };
      if (b.tex) slot(b.tex, (t) => {
        material.map = t;
        if (["Mercury", "Moon", "Mars"].includes(b.name)) { material.bumpMap = t; material.bumpScale = 1.5; }
        material.color.set(0xffffff);
        material.needsUpdate = true;
      });
      spin.add(mesh);
      tilt.add(spin);
      group.add(tilt);
      const item = { b, group, tilt, spin, mesh, slots, extras: [] };

      if (b.name === "Sun") {
        material.toneMapped = false;
        const c = document.createElement("canvas");
        c.width = c.height = 512;
        const g = c.getContext("2d");
        const fade = g.createRadialGradient(256, 256, 100, 256, 256, 256);
        fade.addColorStop(0, "rgba(255,190,80,0.9)");
        fade.addColorStop(0.3, "rgba(255,130,30,0.25)");
        fade.addColorStop(1, "rgba(255,100,0,0)");
        g.fillStyle = fade;
        g.fillRect(0, 0, 512, 512);
        const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false }));
        group.add(corona);
        item.extras.push([corona, 4.6]);
      }

      if (b.name === "Earth") {
        // City lights on the night side, sun glint on the oceans
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader
            .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
              roughnessFactor = mix(1.0, 0.5, smoothstep(0.0, 0.04, diffuseColor.b - diffuseColor.r));`)
            .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              totalEmissiveRadiance *= 1.0 - smoothstep(-0.15, 0.15, dot(normal, normalize(pointLights[0].position + vViewPosition)));`);
        };
        slot("earth_nightmap.jpg", (t) => { material.emissiveMap = t; material.emissive.set(0xffffff); material.needsUpdate = true; });
        const clouds = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        slot("earth_clouds.jpg", (t) => { clouds.material.alphaMap = t; clouds.material.opacity = 0.9; clouds.material.needsUpdate = true; }, false);
        spin.add(clouds);
        item.extras.push([clouds, 1.006]);
      }
      const haze = { Earth: 0x4a9dff, Venus: 0xffd59a, Mars: 0xc9704a, Uranus: 0x9fe8ef, Neptune: 0x4d7dff }[b.name];
      if (haze) {
        const shell = new THREE.Mesh(sphere, atmosphere(haze));
        tilt.add(shell);
        item.extras.push([shell, 1.03]);
      }
      if (b.name === "Saturn") {
        const inner = 1.28, outer = 2.41;
        const geo = new THREE.RingGeometry(inner, outer, 256);
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - inner) / (outer - inner), 0.5);
        const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xcdbd98, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        slot("saturn_ring_alpha.png", (t) => { ring.material.map = t; ring.material.color.set(0xffffff); ring.material.needsUpdate = true; });
        tilt.add(ring);
        item.extras.push([ring, 1]);
      }

      if (COMETS.includes(b.name)) {
        material.color.set(0x6d655e);
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const g = c.getContext("2d");
        const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        fade.addColorStop(0, "rgba(255,255,255,1)");
        fade.addColorStop(1, "rgba(150,200,255,0)");
        g.fillStyle = fade;
        g.fillRect(0, 0, 64, 64);
        const soft = new THREE.CanvasTexture(c);
        const glow = { map: soft, color: 0x9fd0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
        // coma: the hazy cloud around the nucleus
        const coma = new THREE.Sprite(new THREE.SpriteMaterial({ ...glow, opacity: 0.45 }));
        group.add(coma);
        item.coma = coma;
        item.extras.push([coma, 6]);
        // two classic tails: a straight blue gas tail and a curved, warmer dust tail
        const tailOf = (color, width, bend) => {
          const points = Array.from({ length: 1200 }, () => {
            const f = Math.random() ** 1.7, spread = () => (Math.random() - 0.5) * (0.02 + width * f);
            return new THREE.Vector3(f, spread(), bend * f * f + spread());
          });
          const tail = new THREE.Points(new THREE.BufferGeometry().setFromPoints(points),
            new THREE.PointsMaterial({ ...glow, color, size: 7, sizeAttenuation: false, opacity: 0.3 }));
          tail.frustumCulled = false;
          return tail;
        };
        item.tail = new THREE.Group().add(tailOf(0x6fb4ff, 0.08, 0), tailOf(0xffe2b0, 0.22, 0.45));
        group.add(item.tail);
      }

      const el = document.createElement("button");
      el.textContent = b.name;
      el.style.cssText = "pointer-events:auto;color:#cbd5e1;font-size:11px;transform-origin:center;padding:2px 6px;margin-top:-18px;cursor:pointer";
      el.onclick = () => api.current.focus(b.name);
      item.label = new CSS2DObject(el);
      group.add(item.label);

      if (b.name !== "Sun") {
        item.orbit = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x53608a, transparent: true, opacity: b.tp === undefined ? 0.5 : 0.22 }));
        item.orbit.frustumCulled = false;
        scene.add(item.orbit);
      }
      scene.add(group);
      return item;
    });
    const byName = Object.fromEntries(items.map((it) => [it.b.name, it]));

    // Main asteroid belt, 2.1 to 3.3 AU
    const rocks = Array.from({ length: 4000 }, () => [2.1 + Math.random() * 1.2, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25]);
    const beltGeo = new THREE.BufferGeometry();
    beltGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rocks.length * 3), 3));
    const belt = new THREE.Points(beltGeo, new THREE.PointsMaterial({ color: 0x8d857a, size: 1, sizeAttenuation: false }));
    belt.frustumCulled = false;
    scene.add(belt);

    function drawOrbits() {
      items.forEach(({ b, orbit, tilt }) => {
        if (!orbit) return;
        const n = b.name === "Moon" ? 180 : 720;
        const points = Array.from({ length: n + 1 }, (_, k) => {
          const E = (k / n) * Math.PI * 2;
          const d = b.tp === undefined ? s.d + (k / n) * periodDays(b)
            : b.tp + ((E - b.el[1] * Math.sin(E)) / (Math.PI * 2)) * periodDays(b);
          if (b.parent) return moonAt(b, tilt, d, s.real);
          return b.name === "Moon" ? placeMoon(moonKm(d), s.real) : place(planetAU(b.el, d), s.real);
        });
        orbit.geometry.dispose();
        orbit.geometry = new THREE.BufferGeometry().setFromPoints(points);
      });
    }

    let focused = null, fly = null, scaleWas = null;
    let gap = null, home = false, armed = false, startDist = 0, card = null, saved = null;
    // Show or hide the info card. Time slows only while it is open, then returns to your speed.
    function showCard(item) {
      const name = item?.b.name ?? null;
      if (name === card) return;
      card = name;
      setSelected(name);
      if (name && saved === null) {
        saved = s.speed;
        setUi((u) => ({ ...u, speed: Math.min(u.speed, 2) }));
      } else if (!name && saved !== null) {
        const speed = saved;
        saved = null;
        setUi((u) => ({ ...u, speed }));
      }
    }
    api.current.keepSpeed = () => (saved = null);
    // Start following a body while you scroll toward it
    function lock(item) {
      downgrade(focused);
      showCard(null);
      focused = item;
      home = armed = false;
      gap = controls.target.clone().sub(item.group.position);
      startDist = camera.position.distanceTo(controls.target);
      controls.enablePan = false;
      controls.minDistance = sizeOf(item.b, s.real) * 1.15;
    }
    function pick(e, reach) {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const hit = ray.intersectObjects(items.map((it) => it.mesh), false)[0];
      let name = hit?.object.userData.name;
      if (!name) {
        let best = reach;
        items.forEach(({ b, group, near }) => {
          const v = group.position.clone().project(camera);
          const px = Math.hypot(((v.x + 1) / 2) * r.width - (e.clientX - r.left), ((1 - v.y) / 2) * r.height - (e.clientY - r.top));
          if (near !== false && v.z < 1 && px < best) { best = px; name = b.name; }
        });
      }
      return name;
    }
    const travel = (pos, toDir, toLen) => {
      const offset = camera.position.clone().sub(controls.target);
      const len = offset.length();
      offset.normalize();
      fly = { t: 0, pos, gap: controls.target.clone().sub(pos), len, dir: offset, toLen,
        turn: new THREE.Quaternion().setFromUnitVectors(offset, toDir) };
      zoomGoal = null;
      controls.minDistance = 0;
    };
    api.current.focus = (name) => {
      if (focused !== byName[name]) downgrade(focused);
      focused = byName[name];
      gap = null;
      home = false;
      armed = true;
      startDist = Infinity;
      showCard(focused);
      const pos = focused.group.position;
      BODIES.forEach((b) => (b.comet = COMETS.includes(b.name)));
      const toDir = name === "Sun" ? camera.position.clone().sub(controls.target).normalize()
        : pos.clone().normalize().negate().add(new THREE.Vector3(0.6, 0.35, 0.4)).normalize();
      controls.enablePan = false;
      // view Halley from the side, so its tail is visible
      if (focused.b.comet) toDir.crossVectors(pos, new THREE.Vector3(0, 1, 0)).normalize()
        .addScaledVector(pos.clone().normalize(), -0.4).add(new THREE.Vector3(0, 0.3, 0)).normalize();
      travel(pos, toDir, sizeOf(focused.b, s.real) * (name === "Saturn" ? 8 : focused.b.comet ? 14 : 4.5));
    };
    api.current.overview = () => {
      downgrade(focused);
      focused = gap = null;
      home = false;
      showCard(null);
      controls.enablePan = true;
      const to = new THREE.Vector3(0, 1, 1.6).multiplyScalar(s.real ? 1800 : 140);
      travel(new THREE.Vector3(), to.clone().normalize(), to.length());
    };

    const ray = new THREE.Raycaster();
    let down = [0, 0];
    renderer.domElement.onpointerdown = (e) => {
      down = [e.clientX, e.clientY];
      controls.enableZoom = e.pointerType === "touch";
      zoomGoal = null;
    };
    renderer.domElement.onpointerup = (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; // it was a drag
      const name = pick(e, 24);
      if (name) api.current.focus(name);
    };

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
      labelRenderer.setSize(w, h);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    let last = performance.now(), shown = 0, drawnAt = s.d, beltAt = -1e9;
    renderer.setAnimationLoop((now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
      last = now;
      if (!s.paused) s.d = clampDays(s.d + dt * SPEEDS[s.speed][1] * s.dir);

      const rescaled = scaleWas !== s.real;
      if (rescaled || Math.abs(s.d - drawnAt) > 3650) { drawOrbits(); drawnAt = s.d; }

      const earthPos = place(planetAU(byName.Earth.b.el, s.d), s.real);
      items.forEach((item) => {
        const { b, group, tilt, spin, mesh, extras, orbit, label } = item;
        if (b.el) group.position.copy(b.name === "Earth" ? earthPos : place(planetAU(b.el, s.d), s.real));
        if (b.parent) {
          const at = byName[b.parent].group.position;
          group.position.copy(moonAt(b, tilt, s.d, s.real)).add(at);
          orbit.position.copy(at);
          const v = at.clone().sub(group.position).applyQuaternion(tilt.quaternion.clone().invert());
          spin.rotation.y = Math.atan2(-v.z, v.x);
        } else if (b.name === "Moon") {
          group.position.copy(placeMoon(moonKm(s.d), s.real)).add(earthPos);
          orbit.position.copy(earthPos);
          // Tidal lock: the same face always points at Earth
          const v = earthPos.clone().sub(group.position).applyQuaternion(tilt.quaternion.clone().invert());
          spin.rotation.y = Math.atan2(-v.z, v.x);
        } else if (b.name === "Earth") {
          spin.rotation.y = ((280.46061837 + 360.98564736629 * s.d) % 360) * RAD; // real sidereal time
        } else {
          spin.rotation.y = (((s.d * 24) / b.hours) % 1) * Math.PI * 2;
        }
        const r = sizeOf(b, s.real);
        mesh.scale.set(r, r * (1 - b.flat), r);
        extras.forEach(([o, k]) => o.scale.setScalar(r * k));
        // moons' names and orbits appear only when you are near their planet
        item.near = !b.parent || camera.position.distanceTo(byName[b.parent].group.position) < sizeOf(b.host, s.real) * (s.real ? 150 : 22);
        if (orbit) orbit.visible = s.orbits && item.near;
        label.visible = item.near && s.labels && card !== b.name && (b.name !== "Moon" || camera.position.distanceTo(earthPos) < (s.real ? 3 : 25));
      });

      // Comet tails point away from the Sun; the dust tail curves back along the path
      items.forEach(({ b, group, tail }) => {
        if (!tail) return;
        const here = planetAU(b.el, s.d), sun = here.length(), r = sizeOf(b, s.real);
        const away = group.position.clone().normalize();
        const back = here.clone().sub(planetAU(b.el, s.d + 1)).projectOnPlane(away).normalize();
        tail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(away, back.clone().cross(away), back));
        const far = camera.position.distanceTo(group.position) > r * 200;
        tail.scale.setScalar(s.real && far && sun < 5 ? (5 - sun) * 6 : r * 25 * (1 + Math.max(0, 5 - sun) * 0.5));
      });

      belt.visible = s.belt;
      if (rescaled) beltAt = -1e9;
      if (s.belt && Math.abs(s.d - beltAt) > 0.2) {
        beltAt = s.d;
        const arr = beltGeo.attributes.position;
        rocks.forEach(([a, start, h], i) => {
          const angle = start + (s.d * Math.PI * 2) / (365.25 * a ** 1.5);
          const x = a * Math.cos(angle), y = a * Math.sin(angle);
          const f = s.real ? 100 : 30 / Math.sqrt(Math.hypot(x, y, h));
          arr.setXYZ(i, x * f, h * f, -y * f);
        });
        arr.needsUpdate = true;
      }

      if (rescaled) {
        scaleWas = s.real;
        focused ? api.current.focus(focused.b.name) : api.current.overview();
      }
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 2.2);
        const t = fly.t, k = t * t * t * (t * (t * 6 - 15) + 10);
        controls.target.copy(fly.pos).addScaledVector(fly.gap, (1 - k) ** 3);
        const len = Math.exp(THREE.MathUtils.lerp(Math.log(fly.len), Math.log(fly.toLen), k))
          + fly.gap.length() * 0.8 * Math.sin(Math.PI * k) ** 2;
        camera.position.copy(fly.dir).applyQuaternion(new THREE.Quaternion().slerp(fly.turn, k)).multiplyScalar(len).add(controls.target);
        if (t === 1) {
          fly = null;
          controls.minDistance = focused ? sizeOf(focused.b, s.real) * 1.15 : 0.5;
          if (focused) upgrade(focused); // sharp maps after arrival
        }
      } else {
        const ease = 1 - Math.exp(-dt * 5);
        if (focused) {
          gap?.multiplyScalar(1 - ease);
          const move = focused.group.position.clone().sub(controls.target);
          if (gap) move.add(gap);
          camera.position.add(move);
          controls.target.add(move);
          const dist = camera.position.distanceTo(controls.target), r = sizeOf(focused.b, s.real);
          if (dist < r * 50) armed = true;
          if (dist < r * 15) { showCard(focused); upgrade(focused); }
          else if (dist > r * 20) showCard(null);
          // Zooming out stays centred on the object. Only a moon hands over to its planet, to avoid shaking
          const planet = focused.b.parent || (focused.b.name === "Moon" ? "Earth" : null);
          if (planet && dist > r * 60) {
            downgrade(focused);
            focused = byName[planet];
            gap = controls.target.clone().sub(focused.group.position);
            controls.minDistance = sizeOf(focused.b, s.real) * 1.15;
          }
        }
        if (zoomGoal) {
          const now = camera.position.distanceTo(controls.target);
          const next = now * Math.pow(zoomGoal / now, 1 - Math.exp(-dt * 9));
          camera.position.sub(controls.target).setLength(next).add(controls.target);
          if (Math.abs(next / zoomGoal - 1) < 0.001) zoomGoal = null;
        }
      }
      controls.enabled = !fly;
      controls.rotateSpeed = s.zoom;
      stars.position.copy(camera.position);
      travellers.update(s.paused ? 0 : dt, s.belt && !s.real && !card);

      ambient.intensity = s.night;
      renderer.toneMappingExposure = s.exposure;
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
      if (now - shown > 200) { shown = now; setDays(s.d); }
    });

    return () => {
      disposed = true;
      listeners.abort();
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      items.forEach((it) => it.slots.forEach((m) => { m.base?.dispose(); m.hi?.dispose(); }));
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      mount.replaceChildren();
    };
  }, []);

  const info = BODIES.find((b) => b.name === selected);
  let rows = [];
  if (info) {
    rows = [
      ["Type", typeOf(info)],
      ["Diameter", `${Math.round(info.radius * 2).toLocaleString()} km`],
      ["Mass", info.mass === null ? null : `${info.mass < 0.001 ? info.mass.toExponential(1) : info.mass.toLocaleString()} × 10²⁴ kg`],
      ["Gravity", `${info.g} m/s²`],
      ["Mean temperature", `${info.temp} °C`],
      ["Rotation", `${(Math.abs(info.hours) / 24).toFixed(2)} days${info.hours < 0 ? ", retrograde" : ""}`],
      ["Axial tilt", `${info.tilt}°`],
      ["Known moons", info.moons],
    ];
    // skip figures that are not known
    rows = rows.filter(([, v]) => v !== null && !String(v).startsWith("null"));
    rows = rows.filter(([k]) => !(k === "Mean temperature" && info.temp === null) && !(k === "Axial tilt" && info.tilt === null));
    if (info.parent) rows.push(["Orbits", info.parent], ["One orbit", `${Math.abs(360 / info.rate).toFixed(2)} days`], [`Distance from ${info.parent}`, `${info.km.toLocaleString()} km`]);
    if (info.el) {
      const r = planetAU(info.el, days).length();
      const a = info.el[0];
      rows.push(
        ["Distance from Sun now", `${r.toFixed(3)} AU`],
        ["Orbital speed now", `${(29.785 * Math.sqrt(2 / r - 1 / a)).toFixed(2)} km/s`],
        ["Sunlight takes", `${((r * 499.005) / 60).toFixed(1)} min`],
        ["Year", `${periodDays(info).toFixed(1)} days`],
        ["Eccentricity", info.el[1].toFixed(4)]
      );
    }
    if (info.name === "Moon") rows.push(["Distance from Earth now", `${Math.round(moonKm(days).length()).toLocaleString()} km`]);
  }

  const panel = "rounded-2xl border border-white/10 bg-slate-950/85 backdrop-blur-xl";
  const btn = "rounded-lg border border-white/10 px-3 py-1.5 hover:bg-white/10";
  const date = new Date(J2000 + days * 864e5);

  return (
    <div className="relative h-full min-h-[650px] w-full overflow-hidden bg-black text-white">
      <div ref={mountRef} className="absolute inset-0" style={{ touchAction: "none" }} />

      <div className="pointer-events-none absolute left-5 top-5">
        <h1 className="text-3xl font-semibold">Solar System</h1>
        <p className="mt-1 text-sm text-slate-300">{date.toISOString().slice(0, 16).replace("T", " ")} UTC</p>
        <p className="mt-1 text-xs text-slate-400">Point at a planet and scroll to zoom in, or click it</p>
      </div>

      {missing.length > 0 && (
        <p className="absolute left-5 top-24 max-w-xs rounded-lg bg-red-950/90 p-3 text-xs">
          Images not found in public/textures: {missing.join(", ")}
        </p>
      )}

            {info && (
        <div className={`${panel} absolute right-4 top-4 max-h-[60%] w-72 overflow-y-auto p-4 text-sm`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">{info.name}</h2>
            <button className={btn} onClick={() => api.current.overview()}>Close</button>
          </div>
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-t border-white/5 py-1.5">
              <span className="text-slate-400">{k}</span>
              <span className="text-right">{v}</span>
            </div>
          ))}
          {info.note && <p className="mt-3 rounded-lg bg-white/5 p-3 leading-6 text-slate-300">{info.note}</p>}

          <Link
            to={`/solar-system/${info.name}`}
            className="mt-3 block rounded-lg bg-[#6142BF] px-4 py-2 text-center hover:bg-purple-500"
          >
            More Information
          </Link>
        </div>
      )}


      {!showSettings && (
        <button aria-label="Show settings" title="Settings" onClick={() => setShowSettings(true)}
          className={`${panel} absolute bottom-5 right-5 p-3 text-slate-200 hover:bg-white/10`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
            <circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" />
          </svg>
        </button>
      )}

      <div className={`${panel} ${showSettings ? "" : "hidden"} absolute bottom-3 left-3 right-3 space-y-2 p-3 text-sm`}>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button className={btn} onClick={() => api.current.overview()}>Overview</button>
          <button className={btn} onClick={() => set({ paused: !ui.paused })}>{ui.paused ? "Play" : "Pause"}</button>
          <button className={btn} onClick={() => set({ dir: -ui.dir })}>{ui.dir > 0 ? "Forward" : "Backward"}</button>
          <select aria-label="Time speed" className={`${btn} bg-slate-900 [color-scheme:dark]`} value={ui.speed} onChange={(e) => { api.current.keepSpeed(); set({ speed: +e.target.value }); }}>
            {SPEEDS.map(([label], i) => <option key={label} value={i} className="bg-slate-900 text-white">{label}</option>)}
          </select>
          <input aria-label="Go to date" type="date" min="1800-01-01" max="2050-12-31" className={`${btn} bg-slate-900 [color-scheme:dark]`}
            ref={dateRef} defaultValue={date.toISOString().slice(0, 10)}
            onChange={(e) => {
              const t = Date.parse(e.target.value), year = +e.target.value.slice(0, 4);
              if (Number.isNaN(t) || year < 1800 || year > 2050) return; // still typing
              sim.current.d = clampDays((t - J2000) / 864e5);
              setDays(sim.current.d);
            }} />
          <button className={btn} onClick={() => { sim.current.d = nowDays(); setDays(sim.current.d); }}>Today</button>
          {[["real", "True scale"], ["orbits", "Orbits"], ["labels", "Labels"], ["belt", "Asteroids"]].map(([key, label]) => (
            <label key={key} className="flex items-center gap-1">
              <input type="checkbox" checked={ui[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}
            </label>
          ))}
          {[["night", "Night light", 0, 1], ["exposure", "Exposure", 0.3, 2], ["zoom", "Sensitivity", 0.2, 2.5]].map(([key, label, min, max]) => (
            <label key={key} className="flex items-center gap-2">
              {label}
              <input type="range" min={min} max={max} step="0.01" value={ui[key]} className="w-24 accent-purple-400" onChange={(e) => set({ [key]: +e.target.value })} />
              {key === "zoom" && <span className="w-9 text-purple-300">{ui.zoom.toFixed(1)}×</span>}
            </label>
          ))}
          <button className={btn} onClick={() => setShowSettings(false)}>Minimize</button>
        </div>
      </div>
    </div>
  );
}