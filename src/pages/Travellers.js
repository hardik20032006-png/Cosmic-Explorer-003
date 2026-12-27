import * as THREE from "three";

// Lumpy shape for small moons and passing rocks
export function rockGeometry() {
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
export function createTravellers(scene) {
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