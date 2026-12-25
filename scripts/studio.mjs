import { FPS } from './timeline.mjs';
import { activeWord, phraseRows } from '../components/Word-Captions.mjs';

export function makeRig(T, parent) {
  const pivots = new Map();
  return {
    add(name, visual, { origin, travel, angle = 0, axis = [0, 1, 0] }) {
      if (pivots.has(name)) throw new Error('Duplicate component pivot: ' + name);
      const group = new T.Group();
      group.name = name;
      group.add(visual);
      parent.add(group);
      const pivot = {
        group, origin: new T.Vector3(...origin), travel: new T.Vector3(...travel),
        axis: new T.Vector3(...axis).normalize(), angle
      };
      pivots.set(name, pivot);
      this.pose(name, 0);
      return group;
    },
    pose(name, stroke) {
      const { group, origin, travel, axis, angle } = pivots.get(name);
      group.position.copy(origin).addScaledVector(travel, stroke);
      group.quaternion.setFromAxisAngle(axis, angle * stroke);
    }
  };
}

export function roundedBlock(T, width, depth, height, material, { radius = 0.09, bevel = 0.026 } = {}) {
  const x = width / 2, z = depth / 2, r = Math.min(radius, x, z);
  const shape = new T.Shape();
  shape.moveTo(-x + r, -z);
  shape.lineTo(x - r, -z); shape.quadraticCurveTo(x, -z, x, -z + r);
  shape.lineTo(x, z - r); shape.quadraticCurveTo(x, z, x - r, z);
  shape.lineTo(-x + r, z); shape.quadraticCurveTo(-x, z, -x, z - r);
  shape.lineTo(-x, -z + r); shape.quadraticCurveTo(-x, -z, -x + r, -z);
  const geometry = new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: bevel > 0,
    bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8, steps: 1 });
  geometry.translate(0, 0, -height / 2);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function brushedNormal(T, strength = 1) {
  const w = 256, h = 128, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fine = Math.sin(y * 1.79 + Math.sin(x * 0.05)) + 0.35 * Math.sin(y * 0.53);
    const i = (y * w + x) * 4;
    data.set([128 + 2 * Math.sin(x * 1.4), 128 + fine * 15 * strength, 250, 255], i);
  }
  const texture = new T.DataTexture(data, w, h);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

export const lighting = {
  bright: { background: 0xdcd8cb, floor: 0xc7c0ad, fog: 0xdcd8cb, key: 0xfff4df, fill: 0xa8c9ec,
    keyPower: 3.0, fillPower: 0.9, environment: 1.0, exposure: 1.02 },
  dark: { background: 0x10192a, floor: 0x19243b, fog: 0x10192a, key: 0xb8d8ff, fill: 0x80a5ff,
    keyPower: 4.2, fillPower: 1.2, environment: 0.84, exposure: 1.06 }
};

export function lightStage(T, renderer, scene, settings) {
  const { background, floor, fog, key, fill, keyPower, fillPower, environment, exposure } = settings;
  scene.background = new T.Color(background);
  scene.fog = new T.FogExp2(fog, 0.035);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const ground = new T.Mesh(new T.PlaneGeometry(160, 160),
    new T.MeshStandardMaterial({ color: floor, metalness: 0.16, roughness: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const main = new T.DirectionalLight(key, keyPower);
  main.position.set(5, 9, 4);
  main.castShadow = true;
  main.shadow.mapSize.set(1024, 1024);
  Object.assign(main.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.2, far: 30 });
  main.shadow.normalBias = 0.035;
  scene.add(main);
  const rim = new T.DirectionalLight(fill, fillPower);
  rim.position.set(-5, 3.5, -3);
  scene.add(rim);

  // Softbox shapes are visible in metallic reflections without a downloaded HDRI.
  const reflections = new T.Scene();
  reflections.background = new T.Color(0x232a36);
  for (const [x, y, z, w, h, color, intensity] of [
    [3, 6, 1, 7, 3, key, 3.5], [-5, 2, -1, 2, 6, fill, 2.7], [1, 4, -5, 5, 2, 0xffba79, 1.7]
  ]) {
    const card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(intensity), side: T.DoubleSide
    }));
    card.position.set(x, y, z);
    card.lookAt(0, 0, 0);
    reflections.add(card);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const map = pmrem.fromScene(reflections, 0.12);
  scene.environment = map.texture;
  scene.environmentIntensity = environment;
  pmrem.dispose();
  reflections.traverse(object => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  return () => map.dispose();
}

export function makeSignal(T, points, color, count = 4) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const group = new T.Group();
  const route = new T.Mesh(new T.TubeGeometry(curve, 64, 0.021, 7, false),
    new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, opacity: 0.65 }));
  const core = new T.SphereGeometry(0.047, 10, 8);
  const glow = new T.SphereGeometry(0.105, 10, 8);
  const pulses = Array.from({ length: count }, () => {
    const pulse = new T.Group();
    pulse.add(new T.Mesh(core, new T.MeshBasicMaterial({ color: 0xfcffff })),
      new T.Mesh(glow, new T.MeshBasicMaterial({
        color, transparent: true, opacity: 0.26, depthWrite: false, blending: T.AdditiveBlending
      })));
    group.add(pulse);
    return pulse;
  });
  group.add(route);
  const size = route.geometry.index.count;
  return {
    group,
    seek(progress, reveal) {
      group.visible = reveal > 0;
      route.geometry.setDrawRange(0, Math.floor(size * reveal / 42) * 42);
      pulses.forEach((pulse, i) => {
        const t = progress - i * 0.13;
        pulse.visible = t >= 0 && t <= 1 && t <= reveal;
        if (pulse.visible) curve.getPointAt(t, pulse.position);
      });
    }
  };
}

export function makeCaptions(host, words, { status, scale = 1, safe } = {}) {
  const rows = phraseRows(words, { wordLimit: 5, charLimit: 30 });
  host.style.setProperty('--caption-scale', scale);
  host.dataset.timing = status;
  let visibleRow;
  return {
    seek(frame) {
      const t = frame / FPS;
      const row = rows.find(r => r[0].start <= t && t < r.at(-1).end);
      if (visibleRow !== row) {
        visibleRow = row;
        host.replaceChildren(...(row ?? []).map(word => {
          const span = document.createElement('span');
          span.textContent = word.text;
          return span;
        }));
      }
      const hit = activeWord(row ?? [], t);
      Array.from(host.children).forEach((span, index) => span.classList.toggle('active', hit === index));
    },
    withinBounds() {
      return !host.children.length || Array.from(host.children).every(child => {
        const rect = child.getBoundingClientRect();
        return rect.left >= safe.left && rect.right <= safe.right &&
          rect.top >= safe.top && rect.bottom <= safe.bottom;
      });
    }
  };
}

export function presenterAtlas(host, { frames, columns, rows }) {
  host.style.backgroundSize = columns * 100 + '% ' + rows * 100 + '%';
  return ({ pose, x, y, scale, visible }) => {
    const i = Math.min(frames - 1, Math.max(0, Math.floor(pose)));
    const px = columns === 1 ? 0 : (i % columns) / (columns - 1) * 100;
    const py = rows === 1 ? 0 : Math.floor(i / columns) / (rows - 1) * 100;
    host.style.backgroundPosition = px + '% ' + py + '%';
    host.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
    host.hidden = !visible;
  };
}

