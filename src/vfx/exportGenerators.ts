import {
  EROSION_CURVE,
  INTENSITY_CURVE,
  SIZE_OVER_LIFETIME_CURVE,
  U_OFFSET_CURVE,
  V_OFFSET_CURVE,
  VfxParams,
} from './unityCurves';
import { buildZipBlob, ZipEntryInput } from './zipBuilder';

export type ExportFormatId = 'threejs-ts' | 'html-embed' | 'json-spec';

export interface ExportArtifact {
  id: ExportFormatId;
  filename: string;
  label: string;
  description: string;
  content: string;
  mimeType: string;
}

export function generateJsonSpec(params: VfxParams): string {
  const payload = {
    effectName: 'yy_Shockwave_1_alpha_soft',
    sourceShader: 'UberFXSG',
    sourceMesh: 'UV_Distorted_PolarCord_InOut.fbx',
    parameters: {
      presetId: params.presetId,
      shapeId: params.shapeId,
      simulationSpeed: params.simulationSpeed,
      emissionRate: params.emissionRate,
      lifetime: params.lifetime,
      baseScale: params.baseScale,
      alignment: params.alignment,
      shader: {
        intensityScale: params.intensityScale,
        erosionMultiplier: params.erosionMultiplier,
        distortionIntensity: params.distortionIntensity,
        vSpeed: params.vSpeed,
        mainTiling: [params.mainTilingX, params.mainTilingY],
        primaryColor: params.primaryColor,
        secondaryColor: params.secondaryColor,
        colorBlend: params.colorBlend,
        softFadeFactor: 0.85,
        dissolveFadeRange: [-0.25, 1.0],
        alphaClipThreshold: 0.01,
      },
      backgroundColor: params.backgroundColor,
    },
    unityCurves: {
      sizeOverLifetime: SIZE_OVER_LIFETIME_CURVE,
      intensity: INTENSITY_CURVE,
      erosion: EROSION_CURVE,
      uOffset: U_OFFSET_CURVE,
      vOffset: V_OFFSET_CURVE,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function generateThreeJsModule(params: VfxParams): string {
  const cfg = {
    shapeId: params.shapeId,
    simulationSpeed: params.simulationSpeed,
    emissionRate: params.emissionRate,
    lifetime: params.lifetime,
    baseScale: params.baseScale,
    intensityScale: params.intensityScale,
    erosionMultiplier: params.erosionMultiplier,
    distortionIntensity: params.distortionIntensity,
    vSpeed: params.vSpeed,
    mainTilingX: params.mainTilingX,
    mainTilingY: params.mainTilingY,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    colorBlend: params.colorBlend,
    alignment: params.alignment,
  };

  return `import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { TGALoader } from 'three/addons/loaders/TGALoader.js';

/**
 * Self-contained Three.js port of yy_Shockwave_1_alpha_soft (UberFXSG).
 * Works immediately with procedural fallback textures/shapes, or pass
 * { assetBaseUrl: '/assets' } if you copied the exported assets/ folder.
 */
export type ShockwaveShapeId =
  | 'fbx-polar'
  | 'flat-ring'
  | 'cone-blast'
  | 'energy-dome'
  | 'vortex-spiral'
  | 'starburst-nova';

export interface ShockwaveConfig {
  shapeId: ShockwaveShapeId;
  simulationSpeed: number;
  emissionRate: number;
  lifetime: number;
  baseScale: number;
  intensityScale: number;
  erosionMultiplier: number;
  distortionIntensity: number;
  vSpeed: number;
  mainTilingX: number;
  mainTilingY: number;
  primaryColor: string;
  secondaryColor: string;
  colorBlend: number;
  alignment: 'ground' | 'unity';
  assetBaseUrl?: string;
}

export const DEFAULT_SHOCKWAVE_CONFIG: ShockwaveConfig = ${JSON.stringify(cfg, null, 2)};

interface Keyframe {
  time: number;
  value: number;
  inSlope: number;
  outSlope: number;
}

function evalHermite(keys: readonly Keyframe[], t: number): number {
  if (t <= keys[0].time) return keys[0].value;
  if (t >= keys[keys.length - 1].time) return keys[keys.length - 1].value;
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (t >= k0.time && t <= k1.time) {
      const dt = k1.time - k0.time;
      const u = (t - k0.time) / Math.max(1e-6, dt);
      const u2 = u * u;
      const u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * k0.value +
        (u3 - 2 * u2 + u) * dt * k0.outSlope +
        (-2 * u3 + 3 * u2) * k1.value +
        (u3 - u2) * dt * k1.inSlope
      );
    }
  }
  return keys[keys.length - 1].value;
}

const SIZE_CURVE: Keyframe[] = ${JSON.stringify(SIZE_OVER_LIFETIME_CURVE)};
const INTENSITY_CURVE: Keyframe[] = ${JSON.stringify(INTENSITY_CURVE)};
const EROSION_CURVE: Keyframe[] = ${JSON.stringify(EROSION_CURVE)};
const U_CURVE: Keyframe[] = ${JSON.stringify(U_OFFSET_CURVE)};
const V_CURVE: Keyframe[] = ${JSON.stringify(V_OFFSET_CURVE)};

function evalAlpha(t: number): number {
  const peak = 30388 / 65535;
  if (t <= peak) return Math.max(0, t / peak);
  return Math.max(0, 1 - (t - peak) / (1 - peak));
}

function makeFallbackTextures() {
  const mkTex = (draw: (ctx: CanvasRenderingContext2D, s: number) => void, clampV = false) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    draw(c.getContext('2d')!, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  };
  const mainTex = mkTex((ctx, s) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * s;
      const g = ctx.createLinearGradient(x, 0, x + s / 8, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, s / 8, s);
    }
  });
  const alphaOverride = mkTex((ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#000');
    g.addColorStop(0.2, '#fff');
    g.addColorStop(0.8, '#fff');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, true);
  const detailNoise = mkTex((ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = Math.floor((Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.5 + 0.5) * 200 + 30);
        const idx = (y * s + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  return { mainTex, alphaOverride, detailNoise };
}

function buildShockwaveGeometry(shapeId: ShockwaveShapeId): THREE.BufferGeometry {
  const radialSegs = 80;
  const ringSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iy = 0; iy <= ringSegs; iy++) {
    const v = iy / ringSegs;
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const t = u * Math.PI * 2;
      const ct = Math.cos(t), st = Math.sin(t);
      let x = 0, y = 0, z = 0, uvU = u;
      if (shapeId === 'cone-blast') {
        const r = 0.22 + v * 0.82;
        x = ct * r; y = st * r; z = v * 0.48;
      } else if (shapeId === 'energy-dome') {
        const phi = 0.18 + v * (Math.PI * 0.48 - 0.18);
        x = ct * Math.sin(phi) * 0.96; y = st * Math.sin(phi) * 0.96; z = Math.cos(phi) * 0.68;
      } else if (shapeId === 'vortex-spiral') {
        const r = 0.16 + v * 0.84;
        const tt = t + v * 0.85 * 1.35;
        x = Math.cos(tt) * r; y = Math.sin(tt) * r; z = Math.sin(v * Math.PI) * 0.06;
        uvU = u + v * 0.45;
      } else if (shapeId === 'starburst-nova') {
        const lobes = Math.cos(t * 8);
        const r = (0.2 + v * 0.72) * (1.0 + 0.18 * v * lobes);
        x = ct * r; y = st * r; z = 0.08 * v * lobes;
      } else {
        const r = 0.18 + v * 0.8;
        x = ct * r; y = st * r; z = Math.sin(v * Math.PI * 2) * 0.025;
      }
      positions.push(x, y, z);
      uvs.push(uvU, v);
    }
  }
  const stride = radialSegs + 1;
  for (let iy = 0; iy < ringSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix, b = a + stride, c = b + 1, d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createShockwaveEffect(
  parent: THREE.Object3D,
  overrides: Partial<ShockwaveConfig> = {}
) {
  const cfg: ShockwaveConfig = { ...DEFAULT_SHOCKWAVE_CONFIG, ...overrides };
  const group = new THREE.Group();
  parent.add(group);

  const fallback = makeFallbackTextures();
  const loadedTextures: THREE.Texture[] = [];
  let geometry: THREE.BufferGeometry = buildShockwaveGeometry(cfg.shapeId);
  let meshFlatAxis: 'xy' | 'xz' = 'xy';

  const makeMaterial = () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMainTex: { value: fallback.mainTex },
        uAlphaOverride: { value: fallback.alphaOverride },
        uDetailNoise: { value: fallback.detailNoise },
        uTime: { value: 0 },
        uMainTexST: { value: new THREE.Vector4(cfg.mainTilingX, cfg.mainTilingY, 0, 0) },
        uDetailNoiseST: { value: new THREE.Vector4(2, 2, 0, 0) },
        uDetailNoisePanning: { value: new THREE.Vector2(0, -0.05) },
        uVSpeed: { value: cfg.vSpeed },
        uCustomData: { value: new THREE.Vector4(10, 1.18, 0, 0.6) },
        uParticleColor: { value: new THREE.Vector4(1, 1, 1, 1) },
        uPrimaryColor: { value: new THREE.Color(cfg.primaryColor) },
        uSecondaryColor: { value: new THREE.Color(cfg.secondaryColor) },
        uColorBlend: { value: cfg.colorBlend },
        uDistortionIntensity: { value: cfg.distortionIntensity },
      },
      vertexShader: \`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      \`,
      fragmentShader: \`
        uniform sampler2D uMainTex;
        uniform sampler2D uAlphaOverride;
        uniform sampler2D uDetailNoise;
        uniform float uTime;
        uniform vec4 uMainTexST;
        uniform vec4 uDetailNoiseST;
        uniform vec2 uDetailNoisePanning;
        uniform float uVSpeed;
        uniform vec4 uCustomData;
        uniform vec4 uParticleColor;
        uniform vec3 uPrimaryColor;
        uniform vec3 uSecondaryColor;
        uniform float uColorBlend;
        uniform float uDistortionIntensity;
        varying vec2 vUv;

        void main() {
          vec2 noiseUv = vUv * uDetailNoiseST.xy + uDetailNoisePanning * uTime;
          float noiseVal = texture2D(uDetailNoise, noiseUv).r;
          float distortion = (noiseVal - 0.5) * uDistortionIntensity * 0.14;
          vec2 mainUv = vUv * uMainTexST.xy + vec2(uCustomData.z, uCustomData.w + uVSpeed * uTime) + vec2(distortion, distortion * 0.65);
          float mainValue = texture2D(uMainTex, mainUv).r;
          float alphaOverride = texture2D(uAlphaOverride, vUv).r;
          float vEdge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          float erosion = uCustomData.y * 0.5;
          float dissolve = smoothstep(erosion - 0.1125, erosion + 0.45, noiseVal * 0.65 + mainValue * 0.55);
          float alpha = clamp(mainValue * alphaOverride * mix(1.0, vEdge, 0.35) * dissolve * uParticleColor.a * 1.175, 0.0, 1.0);
          if (alpha < 0.01) discard;
          float intensity = max(0.1, uCustomData.x * 0.22);
          vec3 tint = mix(uPrimaryColor, uSecondaryColor, clamp(uColorBlend * (1.0 - mainValue * 0.45 + (1.0 - alphaOverride) * 0.4), 0.0, 1.0));
          vec3 rgb = tint * uParticleColor.rgb * (0.65 + mainValue * intensity);
          rgb = rgb / (1.0 + rgb * 0.28);
          gl_FragColor = vec4(rgb, alpha);
        }
      \`,
    });

  const pool = Array.from({ length: 16 }, () => {
    const mat = makeMaterial();
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.visible = false;
    group.add(mesh);
    return { active: false, age: 0, rot: 0, size: 0.8, mesh, mat };
  });

  if (cfg.assetBaseUrl) {
    const base = cfg.assetBaseUrl.replace(/\\/$/, '');
    new TGALoader().load(\`\${base}/Tx_Line_02_up_nomipmap.tga\`, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.generateMipmaps = false;
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      loadedTextures.push(tex);
      pool.forEach((p) => (p.mat.uniforms.uMainTex.value = tex));
    });
    const tl = new THREE.TextureLoader();
    tl.load(\`\${base}/Gradient_maker_double_Fade_tappered.png\`, (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      loadedTextures.push(tex);
      pool.forEach((p) => (p.mat.uniforms.uAlphaOverride.value = tex));
    });
    tl.load(\`\${base}/Tx_Noise_05.png\`, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      loadedTextures.push(tex);
      pool.forEach((p) => (p.mat.uniforms.uDetailNoise.value = tex));
    });
    if (cfg.shapeId === 'fbx-polar') {
      new FBXLoader().load(\`\${base}/UV_Distorted_PolarCord_InOut.fbx\`, (root) => {
      let found: THREE.BufferGeometry | null = null;
      root.traverse((c) => {
        if (!found && (c as THREE.Mesh).isMesh) found = (c as THREE.Mesh).geometry.clone();
      });
      if (!found) return;
      const g = found as THREE.BufferGeometry;
      g.computeBoundingBox();
      const s = new THREE.Vector3();
      g.boundingBox!.getSize(s);
      const scale = 2.0 / Math.max(s.x, s.y, s.z, 1e-4);
      g.scale(scale, scale, scale);
      g.center();
      g.computeBoundingBox();
      g.boundingBox!.getSize(s);
      meshFlatAxis = s.y < s.z ? 'xz' : 'xy';
      const old = geometry;
      geometry = g;
      pool.forEach((p) => (p.mesh.geometry = g));
        old.dispose();
      });
    }
  }

  let simTime = 0;
  let emitAcc = 0.75;

  const triggerBurst = () => {
    const slot = pool.find((p) => !p.active) || pool[0];
    slot.active = true;
    slot.age = 0;
    slot.rot = Math.random() * Math.PI * 2;
    slot.size = 0.7 + Math.random() * 0.12;
    slot.mesh.visible = true;
  };

  triggerBurst();

  const update = (deltaSeconds: number) => {
    const simDt = Math.min(deltaSeconds, 0.1) * cfg.simulationSpeed;
    simTime += simDt;
    emitAcc += simDt * cfg.emissionRate;
    if (emitAcc >= 1) {
      emitAcc -= 1;
      triggerBurst();
    }
    for (const p of pool) {
      if (!p.active) continue;
      p.age += simDt;
      const t = p.age / cfg.lifetime;
      if (t >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const s = p.size * evalHermite(SIZE_CURVE, t) * cfg.baseScale * 0.48;
      p.mesh.scale.setScalar(s);
      if (cfg.alignment === 'ground') {
        p.mesh.rotation.set(meshFlatAxis === 'xy' ? -Math.PI / 2 : 0, meshFlatAxis === 'xy' ? 0 : p.rot, meshFlatAxis === 'xy' ? p.rot : 0);
      } else {
        p.mesh.rotation.set(meshFlatAxis === 'xz' ? Math.PI / 2 : 0, meshFlatAxis === 'xz' ? p.rot : 0, meshFlatAxis === 'xz' ? 0 : p.rot);
      }
      p.mat.uniforms.uTime.value = simTime;
      p.mat.uniforms.uCustomData.value.set(
        evalHermite(INTENSITY_CURVE, t) * cfg.intensityScale,
        evalHermite(EROSION_CURVE, t) * 2.0 * cfg.erosionMultiplier,
        evalHermite(U_CURVE, t),
        evalHermite(V_CURVE, t) * 0.6
      );
      p.mat.uniforms.uParticleColor.value.set(1, 1, 1, evalAlpha(t));
    }
  };

  const dispose = () => {
    parent.remove(group);
    geometry.dispose();
    pool.forEach((p) => p.mat.dispose());
    fallback.mainTex.dispose();
    fallback.alphaOverride.dispose();
    fallback.detailNoise.dispose();
    loadedTextures.forEach((t) => t.dispose());
  };

  return { group, triggerBurst, update, dispose };
}
`;
}

export function generateHtmlEmbed(params: VfxParams): string {
  const cfg = {
    shapeId: params.shapeId,
    simulationSpeed: params.simulationSpeed,
    emissionRate: params.emissionRate,
    lifetime: params.lifetime,
    baseScale: params.baseScale,
    intensityScale: params.intensityScale,
    erosionMultiplier: params.erosionMultiplier,
    distortionIntensity: params.distortionIntensity,
    vSpeed: params.vSpeed,
    mainTilingX: params.mainTilingX,
    mainTilingY: params.mainTilingY,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    colorBlend: params.colorBlend,
    backgroundColor: params.backgroundColor,
    alignment: params.alignment,
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>yy_Shockwave_1_alpha_soft · Standalone WebGL Embed</title>
  <style>
    html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: ${params.backgroundColor}; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"
      }
    }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';

    const CFG = ${JSON.stringify(cfg, null, 2)};
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CFG.backgroundColor);

    const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.3, 1000);
    camera.position.set(0, CFG.alignment === 'ground' ? 3.1 : 0.05, 4.35);
    camera.lookAt(0, 0, 0);

    function makeTex(draw, clampV) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      draw(c.getContext('2d'), 128);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      t.needsUpdate = true;
      return t;
    }

    const mainTex = makeTex((ctx, s) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) {
        const x = (i / 8) * s;
        const g = ctx.createLinearGradient(x, 0, x + s / 8, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x, 0, s / 8, s);
      }
    });
    const alphaTex = makeTex((ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#000'); g.addColorStop(0.2, '#fff');
      g.addColorStop(0.8, '#fff'); g.addColorStop(1, '#000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    }, true);
    const noiseTex = makeTex((ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const v = Math.floor((Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.5 + 0.5) * 200 + 30);
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i+1] = img.data[i+2] = v; img.data[i+3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    });

    function buildShape(shapeId) {
      const radialSegs = 80, ringSegs = 16, pos = [], uvs = [], idx = [];
      for (let iy = 0; iy <= ringSegs; iy++) {
        const v = iy / ringSegs;
        for (let ix = 0; ix <= radialSegs; ix++) {
          const u = ix / radialSegs, t = u * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
          let x = 0, y = 0, z = 0, uvU = u;
          if (shapeId === 'cone-blast') { const r = 0.22 + v * 0.82; x = ct * r; y = st * r; z = v * 0.48; }
          else if (shapeId === 'energy-dome') { const phi = 0.18 + v * (Math.PI * 0.48 - 0.18); x = ct * Math.sin(phi) * 0.96; y = st * Math.sin(phi) * 0.96; z = Math.cos(phi) * 0.68; }
          else if (shapeId === 'vortex-spiral') { const r = 0.16 + v * 0.84, tt = t + v * 0.85 * 1.35; x = Math.cos(tt) * r; y = Math.sin(tt) * r; z = Math.sin(v * Math.PI) * 0.06; uvU = u + v * 0.45; }
          else if (shapeId === 'starburst-nova') { const lobes = Math.cos(t * 8), r = (0.2 + v * 0.72) * (1 + 0.18 * v * lobes); x = ct * r; y = st * r; z = 0.08 * v * lobes; }
          else { const r = 0.18 + v * 0.8; x = ct * r; y = st * r; z = Math.sin(v * Math.PI * 2) * 0.025; }
          pos.push(x, y, z); uvs.push(uvU, v);
        }
      }
      const stride = radialSegs + 1;
      for (let iy = 0; iy < ringSegs; iy++) for (let ix = 0; ix < radialSegs; ix++) {
        const a = iy * stride + ix, b = a + stride, c = b + 1, d = a + 1;
        idx.push(a, b, d, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    }

    const geo = buildShape(CFG.shapeId);
    const pool = Array.from({ length: 14 }, () => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: {
          uMainTex: { value: mainTex }, uAlphaOverride: { value: alphaTex }, uDetailNoise: { value: noiseTex },
          uTime: { value: 0 },
          uMainTexST: { value: new THREE.Vector4(CFG.mainTilingX, CFG.mainTilingY, 0, 0) },
          uVSpeed: { value: CFG.vSpeed },
          uCustomData: { value: new THREE.Vector4(10, 1.18, 0, 0.6) },
          uAlpha: { value: 1 },
          uPrimaryColor: { value: new THREE.Color(CFG.primaryColor) },
          uSecondaryColor: { value: new THREE.Color(CFG.secondaryColor) },
          uColorBlend: { value: CFG.colorBlend },
          uDistortion: { value: CFG.distortionIntensity }
        },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: \`
          uniform sampler2D uMainTex, uAlphaOverride, uDetailNoise;
          uniform float uTime, uVSpeed, uAlpha, uColorBlend, uDistortion;
          uniform vec4 uMainTexST, uCustomData;
          uniform vec3 uPrimaryColor, uSecondaryColor;
          varying vec2 vUv;
          void main() {
            float n = texture2D(uDetailNoise, vUv * 2.0 + vec2(0.0, -0.05) * uTime).r;
            float d = (n - 0.5) * uDistortion * 0.14;
            float m = texture2D(uMainTex, vUv * uMainTexST.xy + vec2(uCustomData.z, uCustomData.w + uVSpeed * uTime) + vec2(d, d * 0.65)).r;
            float ao = texture2D(uAlphaOverride, vUv).r;
            float er = uCustomData.y * 0.5;
            float dis = smoothstep(er - 0.1125, er + 0.45, n * 0.65 + m * 0.55);
            float a = clamp(m * ao * dis * uAlpha * 1.175, 0.0, 1.0);
            if (a < 0.01) discard;
            vec3 tint = mix(uPrimaryColor, uSecondaryColor, clamp(uColorBlend * (1.0 - m * 0.45 + (1.0 - ao) * 0.4), 0.0, 1.0));
            vec3 col = tint * (0.65 + m * max(0.1, uCustomData.x * 0.22));
            gl_FragColor = vec4(col / (1.0 + col * 0.28), a);
          }
        \`
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { active: false, age: 0, rot: 0, mesh, mat };
    });

    function spawn() {
      const p = pool.find((x) => !x.active) || pool[0];
      p.active = true; p.age = 0; p.rot = Math.random() * Math.PI * 2; p.mesh.visible = true;
    }
    spawn();
    window.addEventListener('click', spawn);

    let simTime = 0, acc = 0.75;
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1) * CFG.simulationSpeed;
      simTime += dt;
      acc += dt * CFG.emissionRate;
      if (acc >= 1) { acc -= 1; spawn(); }
      for (const p of pool) {
        if (!p.active) continue;
        p.age += dt;
        const t = p.age / CFG.lifetime;
        if (t >= 1) { p.active = false; p.mesh.visible = false; continue; }
        p.mesh.scale.setScalar((0.78 + 0.22 * t) * CFG.baseScale * 0.4);
        p.mesh.rotation.set(CFG.alignment === 'ground' ? -Math.PI / 2 : 0, 0, p.rot);
        p.mat.uniforms.uTime.value = simTime;
        p.mat.uniforms.uAlpha.value = t < 0.46 ? t / 0.46 : (1 - t) / 0.54;
        p.mat.uniforms.uCustomData.value.set(
          (1.0 - 0.72 * t) * CFG.intensityScale,
          (0.59 + 0.30 * t) * 2.0 * CFG.erosionMultiplier,
          t,
          (1.0 - 0.73 * t) * 0.6
        );
      }
      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  </script>
</body>
</html>`;
}

export function getExportArtifact(format: ExportFormatId, params: VfxParams): ExportArtifact {
  switch (format) {
    case 'threejs-ts':
      return {
        id: 'threejs-ts',
        filename: 'shockwaveEffect.ts',
        label: 'Three.js Module (.ts)',
        description: 'Drop-in TypeScript module for React, Vite, or Next.js Three.js scenes.',
        content: generateThreeJsModule(params),
        mimeType: 'text/typescript',
      };
    case 'html-embed':
      return {
        id: 'html-embed',
        filename: 'shockwave-embed.html',
        label: 'Standalone HTML (.html)',
        description: 'Zero-build single-file WebGL shockwave demo you can open or iframe anywhere.',
        content: generateHtmlEmbed(params),
        mimeType: 'text/html',
      };
    case 'json-spec':
      return {
        id: 'json-spec',
        filename: 'shockwave-config.json',
        label: 'Shader & Curves (.json)',
        description: 'Current preset values, UberFXSG shader uniforms, and Unity curve keyframes.',
        content: generateJsonSpec(params),
        mimeType: 'application/json',
      };
  }
}

const ASSET_FILES = [
  'UV_Distorted_PolarCord_InOut.fbx',
  'Tx_Line_02_up_nomipmap.tga',
  'Gradient_maker_double_Fade_tappered.png',
  'Tx_Noise_05.png',
  'Tapered_HorizontalGrad.png',
];

export async function buildFullBundleZip(params: VfxParams): Promise<Blob> {
  const readme = `# yy_Shockwave_1_alpha_soft — Export Bundle

## Files Included
- \`shockwaveEffect.ts\` — Ready-to-import Three.js TypeScript module with your tuned parameters baked in.
- \`shockwave-embed.html\` — Standalone single-file WebGL demo.
- \`shockwave-config.json\` — Serialized shader uniforms & Unity Hermite curve keyframes.
- \`assets/\` — Original Unity FBX mesh and textures.

## Quick Usage in Another Three.js App
1. Copy \`shockwaveEffect.ts\` into your app and copy \`assets/\` into your \`public/assets/\` folder.
2. Initialize and update in your render loop:
\`\`\`ts
import { createShockwaveEffect } from './shockwaveEffect';

const shockwave = createShockwaveEffect(scene, { assetBaseUrl: '/assets' });
// Inside animation loop:
shockwave.update(clock.getDelta());
// Trigger manual pulse:
shockwave.triggerBurst();
\`\`\`
`;

  const entries: ZipEntryInput[] = [
    { name: 'shockwaveEffect.ts', data: generateThreeJsModule(params) },
    { name: 'shockwave-embed.html', data: generateHtmlEmbed(params) },
    { name: 'shockwave-config.json', data: generateJsonSpec(params) },
    { name: 'README.md', data: readme },
  ];

  const fetched = await Promise.all(
    ASSET_FILES.map(async (file) => {
      try {
        const res = await fetch(`/assets/${file}`);
        if (!res.ok) return null;
        const buf = new Uint8Array(await res.arrayBuffer());
        return { name: `assets/${file}`, data: buf };
      } catch {
        return null;
      }
    })
  );

  for (const item of fetched) {
    if (item) entries.push(item);
  }

  return buildZipBlob(entries);
}
