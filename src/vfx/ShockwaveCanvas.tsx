import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { TGALoader } from 'three/addons/loaders/TGALoader.js';
import { createArenaStage } from './arenaStage';
import {
  createShockwaveShapeGeometry,
  SHOCKWAVE_SHAPES,
  ShockwaveShapeId,
} from './shockwaveShapes';
import { createFallbackTextures, createUberFxMaterial } from './uberFxShader';
import {
  CameraPresetId,
  EROSION_CURVE,
  evaluateHermiteCurve,
  evaluateUnityAlpha,
  evaluateUnityColor,
  INTENSITY_CURVE,
  SIZE_OVER_LIFETIME_CURVE,
  U_OFFSET_CURVE,
  V_OFFSET_CURVE,
  VfxParams,
} from './unityCurves';

export interface SimulationStats {
  activeParticles: number;
  meshSource: string;
  elapsedTime: number;
}

interface ShockwaveCanvasProps {
  params: VfxParams;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  burstTrigger: number;
  onStatsUpdate?: (stats: SimulationStats) => void;
}

interface ParticleInstance {
  active: boolean;
  age: number;
  lifetime: number;
  startRotation: number;
  startSize: number;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

const MAX_PARTICLES = 18;
const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [0, 3.1, 4.35], target: [0, -0.05, 0] },
  unity: { pos: [0, 0.05, 4.09], target: [0, 0, 0] },
  top: { pos: [0, 5.2, 0.15], target: [0, 0, 0] },
  side: { pos: [4.6, 0.75, 0], target: [0, 0, 0] },
};

// Reusable math helpers outside render loop (zero GC)
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();
const _tmpBgColor = new THREE.Color();
const _tmpRgb: [number, number, number] = [1, 1, 1];

export const ShockwaveCanvas: React.FC<ShockwaveCanvasProps> = ({
  params,
  cameraPreset,
  cameraTrigger,
  burstTrigger,
  onStatsUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const paramsRef = useRef<VfxParams>(params);
  paramsRef.current = params;

  const onStatsRef = useRef(onStatsUpdate);
  onStatsRef.current = onStatsUpdate;

  const cameraGoalRef = useRef<{
    active: boolean;
    preset: CameraPresetId;
  }>({ active: false, preset: cameraPreset });

  const spawnBurstRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cameraGoalRef.current = { active: true, preset: cameraPreset };
  }, [cameraPreset, cameraTrigger]);

  useEffect(() => {
    if (burstTrigger > 0 && spawnBurstRef.current) {
      spawnBurstRef.current();
    }
  }, [burstTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = new THREE.Color(paramsRef.current.backgroundColor);
    scene.background = initialBg;
    scene.fog = new THREE.FogExp2(initialBg.getHex(), 0.035);

    // Camera matching SampleScene.unity (fov: 34, near: 0.3, far: 1000)
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.3, 1000);
    const startPreset = CAMERA_PRESETS[cameraGoalRef.current.preset];
    camera.position.set(...startPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 12.0;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.update();

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    // Studio RoomEnvironment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Warm key + cool sky/ground HemisphereLight + subtle rim light
    const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    keyLight.position.set(3.5, 5.5, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-4.0, 2.5, -3.5);
    scene.add(rimLight);

    // Grounded 5-part arena stage
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const arena = createArenaStage(maxAnisotropy);
    arena.group.visible = paramsRef.current.showArena;
    scene.add(arena.group);

    // Load Unity textures + fallback
    const fallbackTex = createFallbackTextures();
    const loadedTextures: THREE.Texture[] = [];

    const texLoader = new THREE.TextureLoader();
    const tgaLoader = new TGALoader();

    const mainTexRef: { tex: THREE.Texture } = { tex: fallbackTex.mainTex };
    const alphaTexRef: { tex: THREE.Texture } = { tex: fallbackTex.alphaOverride };
    const noiseTexRef: { tex: THREE.Texture } = { tex: fallbackTex.detailNoise };

    // Cached FBX geometry + procedural shape geometry management
    let activeShapeId: ShockwaveShapeId = paramsRef.current.shapeId;
    let fbxGeometry: THREE.BufferGeometry | null = null;
    let fbxFlatAxis: 'xy' | 'xz' = 'xy';
    let proceduralGeometry: THREE.BufferGeometry | null = createShockwaveShapeGeometry(activeShapeId);
    let baseGeometry: THREE.BufferGeometry = proceduralGeometry;
    let meshFlatAxis: 'xy' | 'xz' = 'xy';
    const shapeLabel = (id: ShockwaveShapeId) =>
      SHOCKWAVE_SHAPES.find((s) => s.id === id)?.label ?? id;
    let meshSource: string =
      activeShapeId === 'fbx-polar' ? 'Polar Disk (Loading FBX)' : shapeLabel(activeShapeId);

    // Particle pool
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const particles: ParticleInstance[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = createUberFxMaterial({
        mainTex: mainTexRef.tex,
        alphaOverride: alphaTexRef.tex,
        detailNoise: noiseTexRef.tex,
      });
      const mesh = new THREE.Mesh(baseGeometry, mat);
      mesh.visible = false;
      mesh.renderOrder = 10 + i;
      fxGroup.add(mesh);

      particles.push({
        active: false,
        age: 0,
        lifetime: 5.0,
        startRotation: 0,
        startSize: 0.8,
        mesh,
        material: mat,
      });
    }

    const syncMaterialsTextures = () => {
      for (const p of particles) {
        p.material.uniforms.uMainTex.value = mainTexRef.tex;
        p.material.uniforms.uAlphaOverride.value = alphaTexRef.tex;
        p.material.uniforms.uDetailNoise.value = noiseTexRef.tex;
      }
    };

    // Load actual Piloto Studio textures from /assets/
    tgaLoader.load(
      '/assets/Tx_Line_02_up_nomipmap.tga',
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAnisotropy;
        tex.needsUpdate = true;
        loadedTextures.push(tex);
        mainTexRef.tex = tex;
        syncMaterialsTextures();
      },
      undefined,
      () => {
        // Keep fallback silently if load fails
      }
    );

    texLoader.load('/assets/Gradient_maker_double_Fade_tappered.png', (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
      loadedTextures.push(tex);
      alphaTexRef.tex = tex;
      syncMaterialsTextures();
    });

    texLoader.load('/assets/Tx_Noise_05.png', (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
      loadedTextures.push(tex);
      noiseTexRef.tex = tex;
      syncMaterialsTextures();
    });

    const applyShape = (shapeId: ShockwaveShapeId) => {
      activeShapeId = shapeId;
      if (shapeId === 'fbx-polar' && fbxGeometry) {
        if (proceduralGeometry) {
          proceduralGeometry.dispose();
          proceduralGeometry = null;
        }
        baseGeometry = fbxGeometry;
        meshFlatAxis = fbxFlatAxis;
        meshSource = 'FBX (UV_Distorted_PolarCord_InOut)';
      } else {
        const nextProc = createShockwaveShapeGeometry(shapeId);
        const oldProc = proceduralGeometry;
        proceduralGeometry = nextProc;
        baseGeometry = nextProc;
        meshFlatAxis = 'xy';
        meshSource = shapeId === 'fbx-polar' ? 'Procedural Polar Ring' : shapeLabel(shapeId);
        if (oldProc) oldProc.dispose();
      }
      for (const p of particles) {
        p.mesh.geometry = baseGeometry;
      }
    };

    // Load UV_Distorted_PolarCord_InOut.fbx
    let disposed = false;
    const fbxLoader = new FBXLoader();
    fbxLoader.load(
      '/assets/UV_Distorted_PolarCord_InOut.fbx',
      (fbxRoot) => {
        if (disposed) return;
        let foundGeo: THREE.BufferGeometry | null = null;
        fbxRoot.traverse((child) => {
          if (!foundGeo && (child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            if (m.geometry) {
              foundGeo = m.geometry.clone();
            }
          }
        });
        if (!foundGeo) return;

        const geo = foundGeo as THREE.BufferGeometry;
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
        const normScale = 2.0 / maxDim;
        geo.scale(normScale, normScale, normScale);
        geo.center();
        geo.computeBoundingBox();

        const normSize = new THREE.Vector3();
        geo.boundingBox!.getSize(normSize);
        fbxFlatAxis = normSize.y < normSize.z ? 'xz' : 'xy';
        fbxGeometry = geo;

        if (paramsRef.current.shapeId === 'fbx-polar') {
          applyShape('fbx-polar');
        }
      },
      undefined,
      () => {
        // Fallback procedural shape remains active if FBX load fails
      }
    );

    const spawnParticle = () => {
      const slot =
        particles.find((p) => !p.active) ||
        particles.reduce((oldest, curr) => (curr.age > oldest.age ? curr : oldest), particles[0]);
      slot.active = true;
      slot.age = 0;
      slot.lifetime = Math.max(0.5, paramsRef.current.lifetime);
      slot.startRotation = Math.random() * Math.PI * 2;
      slot.startSize = 0.7 + Math.random() * 0.12;
      slot.mesh.visible = true;
    };

    spawnBurstRef.current = () => {
      spawnParticle();
    };

    // Start with one active particle slightly progressed (after 0.25s startDelay) so first frame shows the shockwave
    spawnParticle();
    particles[0].age = 1.05;

    let simTime = 0;
    let emissionAccumulator = 0.75;
    let lastStatsEmit = 0;
    let frameId = 0;
    const clock = new THREE.Clock();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const updateSimulation = (rawDelta: number) => {
      const dt = Math.min(rawDelta, 0.1);
      const p = paramsRef.current;

      if (p.shapeId !== activeShapeId) {
        applyShape(p.shapeId);
      }

      // Sync background & arena visibility
      _tmpBgColor.set(p.backgroundColor);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_tmpBgColor, 1 - Math.exp(-8 * dt));
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(scene.background);
        }
      }
      arena.group.visible = p.showArena;

      // Smoothly damp camera preset transitions
      if (cameraGoalRef.current.active) {
        const goal = CAMERA_PRESETS[cameraGoalRef.current.preset];
        _targetCamPos.set(...goal.pos);
        _targetCtrlPos.set(...goal.target);
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, lambda, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetCtrlPos.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetCtrlPos.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetCtrlPos.z, lambda, dt);

        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.0005 &&
          controls.target.distanceToSquared(_targetCtrlPos) < 0.0005
        ) {
          cameraGoalRef.current.active = false;
        }
      }
      controls.update();

      // Advance ParticleSystem simulation
      const simDt = p.playing ? dt * p.simulationSpeed : 0;
      simTime += simDt;

      if (p.playing && p.emissionRate > 0) {
        emissionAccumulator += simDt * p.emissionRate;
        if (emissionAccumulator >= 1) {
          emissionAccumulator -= 1;
          spawnParticle();
        }
      }

      let activeCount = 0;
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (!pt.active) continue;

        pt.age += simDt;
        const normT = pt.age / pt.lifetime;
        if (normT >= 1.0) {
          pt.active = false;
          pt.mesh.visible = false;
          continue;
        }

        activeCount++;

        // SizeModule * startSize * transform.localScale
        const sizeCurveVal = evaluateHermiteCurve(SIZE_OVER_LIFETIME_CURVE, normT);
        const worldScale = pt.startSize * sizeCurveVal * p.baseScale * 0.48;
        pt.mesh.scale.setScalar(worldScale);

        // Orientation alignment: Ground XZ (ARPG) vs Unity XY (Prefab Front)
        if (p.alignment === 'ground') {
          if (meshFlatAxis === 'xy') {
            pt.mesh.rotation.set(-Math.PI / 2, 0, pt.startRotation);
          } else {
            pt.mesh.rotation.set(0, pt.startRotation, 0);
          }
        } else {
          if (meshFlatAxis === 'xz') {
            pt.mesh.rotation.set(Math.PI / 2, pt.startRotation, 0);
          } else {
            pt.mesh.rotation.set(0, 0, pt.startRotation);
          }
        }

        // ColorModule over lifetime
        evaluateUnityColor(normT, _tmpRgb);
        const alphaVal = evaluateUnityAlpha(normT);

        // CustomDataModule streams
        const intensity = evaluateHermiteCurve(INTENSITY_CURVE, normT) * p.intensityScale;
        const erosion = evaluateHermiteCurve(EROSION_CURVE, normT) * 2.0 * p.erosionMultiplier;
        const uOffset = evaluateHermiteCurve(U_OFFSET_CURVE, normT);
        const vOffset = evaluateHermiteCurve(V_OFFSET_CURVE, normT) * 0.6;

        const u = pt.material.uniforms;
        u.uTime.value = simTime;
        u.uMainTexST.value.set(p.mainTilingX, p.mainTilingY, 0, 0);
        u.uVSpeed.value = p.vSpeed;
        u.uCustomData.value.set(intensity, erosion, uOffset, vOffset);
        u.uParticleColor.value.set(_tmpRgb[0], _tmpRgb[1], _tmpRgb[2], alphaVal);
        u.uPrimaryColor.value.set(p.primaryColor);
        u.uSecondaryColor.value.set(p.secondaryColor);
        u.uColorBlend.value = p.colorBlend;
        u.uDistortionIntensity.value = p.distortionIntensity;
        u.uWireframeDebug.value = p.uvDebug ? 1.0 : 0.0;
      }

      if (onStatsRef.current && simTime - lastStatsEmit > 0.12) {
        lastStatsEmit = simTime;
        onStatsRef.current({
          activeParticles: activeCount,
          meshSource,
          elapsedTime: simTime,
        });
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = clock.getDelta();
      updateSimulation(delta);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      arena.dispose();
      if (proceduralGeometry) proceduralGeometry.dispose();
      if (fbxGeometry) fbxGeometry.dispose();
      particles.forEach((pt) => pt.material.dispose());
      fallbackTex.mainTex.dispose();
      fallbackTex.alphaOverride.dispose();
      fallbackTex.detailNoise.dispose();
      loadedTextures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" />;
};
