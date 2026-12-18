import * as THREE from 'three';

export interface ArenaStageHandle {
  group: THREE.Group;
  dispose: () => void;
}

function createArenaDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#151b26';
  ctx.fillRect(0, 0, size, size);

  // Subtle stone grain
  for (let i = 0; i < 2400; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Concentric scale rings
  const radii = [120, 220, 320, 420, 470];
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  for (const r of radii) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle Yin-Yang dual emblem in the center of the stone dais
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.16;

  // Light half
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, 118, -Math.PI / 2, Math.PI / 2);
  ctx.arc(0, 59, 59, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(0, -59, 59, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Dark half
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(0, 0, 118, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.arc(0, -59, 59, -Math.PI / 2, Math.PI / 2, true);
  ctx.arc(0, 59, 59, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(0, -59, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 59, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Radial degree ticks
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? 430 : 448;
    const outer = 468;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(203, 213, 225, 0.35)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = i % 3 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
  grad.addColorStop(0.65, 'rgba(2, 6, 23, 0.28)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a composite 5-part ARPG ritual dais beneath the shockwave emitter
 * so the 3D spatial scale and perspective are grounded.
 */
export function createArenaStage(maxAnisotropy: number): ArenaStageHandle {
  const group = new THREE.Group();
  group.position.set(0, -0.55, 0);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const dialTex = createArenaDialTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  textures.push(dialTex, shadowTex);

  // 1. Contact shadow plane underneath dais
  const shadowGeo = new THREE.PlaneGeometry(7.2, 7.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = -0.14;
  group.add(shadowMesh);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  // 2. Stepped slate outer plinth (LatheGeometry with chamfered profile)
  const plinthPoints = [
    new THREE.Vector2(0, -0.13),
    new THREE.Vector2(2.68, -0.13),
    new THREE.Vector2(2.74, -0.07),
    new THREE.Vector2(2.58, 0.0),
    new THREE.Vector2(0, 0.0),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 64);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.15,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);
  geometries.push(plinthGeo);
  materials.push(plinthMat);

  // 3. Engraved top dial disc (offset +0.02 on Y to prevent Z-fighting)
  const dialGeo = new THREE.CircleGeometry(2.44, 64);
  dialGeo.rotateX(-Math.PI / 2);
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.58,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.position.y = 0.02;
  dialMesh.receiveShadow = true;
  group.add(dialMesh);
  geometries.push(dialGeo);
  materials.push(dialMat);

  // 4. Brushed metallic outer bezel ring (metalness >= 0.85, roughness <= 0.25)
  const bezelGeo = new THREE.TorusGeometry(2.48, 0.045, 16, 72);
  bezelGeo.rotateX(Math.PI / 2);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.y = 0.025;
  group.add(bezelMesh);
  geometries.push(bezelGeo);
  materials.push(bezelMat);

  // 5. Four cardinal rune pylons (InstancedMesh or grouped accent pillars)
  const pylonGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.16, 6);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.65,
  });
  geometries.push(pylonGeo);
  materials.push(pylonMat);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(Math.cos(angle) * 2.52, 0.09, Math.sin(angle) * 2.52);
    group.add(pylon);
  }

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
