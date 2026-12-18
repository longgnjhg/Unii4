import * as THREE from 'three';

/**
 * WebGL GLSL ShaderMaterial porting Piloto Studio's UberFXSG.shadergraph
 * as configured in yy_Shockwave_1_alpha_soft.mat:
 * - _USEUVOFFSET (animated U/V stream + _v_speed)
 * - _DetailNoise distortion & soft dissolve erosion (_USESOFTALPHA)
 * - _USEALPHAOVERRIDE (Gradient_maker_double_Fade_tappered)
 * - _ALPHATEST_ON + transparent alpha blending, DoubleSide
 */
export function createUberFxMaterial(textures: {
  mainTex: THREE.Texture;
  alphaOverride: THREE.Texture;
  detailNoise: THREE.Texture;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uMainTex: { value: textures.mainTex },
      uAlphaOverride: { value: textures.alphaOverride },
      uDetailNoise: { value: textures.detailNoise },
      uTime: { value: 0 },
      uMainTexST: { value: new THREE.Vector4(5.0, 1.0, 0.0, 0.0) },
      uDetailNoiseST: { value: new THREE.Vector4(2.0, 2.0, 0.0, 0.0) },
      uDetailNoisePanning: { value: new THREE.Vector2(0.0, -0.05) },
      uVSpeed: { value: -0.1 },
      uUSpeed: { value: 0.0 },
      // x = Intensity, y = Erosion, z = U Offset, w = V Offset
      uCustomData: { value: new THREE.Vector4(10.0, 1.18, 0.0, 0.6) },
      uParticleColor: { value: new THREE.Vector4(1.0, 1.0, 1.0, 1.0) },
      uPrimaryColor: { value: new THREE.Color('#ffffff') },
      uSecondaryColor: { value: new THREE.Color('#2767b9') },
      uColorBlend: { value: 0.14 },
      uDistortionIntensity: { value: 2.2 },
      uSoftFadeFactor: { value: 0.85 },
      uDissolveFadeRange: { value: new THREE.Vector2(-0.25, 1.0) },
      uAlphaClipThreshold: { value: 0.01 },
      uWireframeDebug: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMainTex;
      uniform sampler2D uAlphaOverride;
      uniform sampler2D uDetailNoise;

      uniform float uTime;
      uniform vec4 uMainTexST;
      uniform vec4 uDetailNoiseST;
      uniform vec2 uDetailNoisePanning;
      uniform float uVSpeed;
      uniform float uUSpeed;
      uniform vec4 uCustomData;
      uniform vec4 uParticleColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uColorBlend;
      uniform float uDistortionIntensity;
      uniform float uSoftFadeFactor;
      uniform vec2 uDissolveFadeRange;
      uniform float uAlphaClipThreshold;
      uniform float uWireframeDebug;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      void main() {
        if (uWireframeDebug > 0.5) {
          vec2 cell = abs(fract(vUv * vec2(12.0, 4.0) - 0.5) - 0.5);
          float edge = 1.0 - smoothstep(0.0, 0.08, min(cell.x, cell.y));
          vec3 debugCol = mix(vec3(vUv.x, vUv.y, 0.25), vec3(0.22, 0.74, 0.97), edge * 0.85);
          gl_FragColor = vec4(debugCol, 0.85 * uParticleColor.a);
          return;
        }

        // 1. Sample detail noise with panning (mirrors UberFXSG _DetailNoise + _DetailNoisePanning)
        vec2 noiseUv = vUv * uDetailNoiseST.xy + uDetailNoiseST.zw + uDetailNoisePanning * uTime;
        vec4 noiseSample = texture2D(uDetailNoise, noiseUv);
        float noiseVal = noiseSample.r;

        // 2. UV distortion from noise + CustomData U/V offsets + _v_speed
        float distortion = (noiseVal - 0.5) * uDistortionIntensity * 0.14;
        vec2 animatedOffset = vec2(
          uCustomData.z + uUSpeed * uTime,
          uCustomData.w + uVSpeed * uTime
        );
        vec2 mainUv = vUv * uMainTexST.xy + uMainTexST.zw + animatedOffset + vec2(distortion, distortion * 0.65);

        // 3. Main streak/line texture (Tx_Line_02_up_nomipmap.tga)
        vec4 mainSample = texture2D(uMainTex, mainUv);
        float mainValue = mainSample.r;

        // 4. Tapered vertical alpha override (Gradient_maker_double_Fade_tappered.png)
        float alphaOverride = texture2D(uAlphaOverride, vUv).r;
        // Edge-taper safeguard in case texture wrap bleeds near borders
        float vEdge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float combinedMask = alphaOverride * mix(1.0, vEdge, 0.35);

        // 5. Soft Alpha / Erosion dissolve (mirrors _USESOFTALPHA + _Disolve_Fade_Range)
        float erosion = uCustomData.y * 0.5; // normalized around [0..1]
        float dissolveEdge = smoothstep(
          erosion + uDissolveFadeRange.x * 0.45,
          erosion + uDissolveFadeRange.y * 0.45,
          noiseVal * 0.65 + mainValue * 0.55
        );

        // 6. Final alpha & alpha clip
        float alpha = mainValue * combinedMask * dissolveEdge * uParticleColor.a;
        alpha = clamp(alpha * (0.75 + uSoftFadeFactor * 0.5), 0.0, 1.0);

        if (alpha < uAlphaClipThreshold) {
          discard;
        }

        // 7. HDR Intensity & color gradient (white core -> tinted edge)
        float intensity = max(0.1, uCustomData.x * 0.22);
        vec3 tint = mix(uPrimaryColor, uSecondaryColor, clamp(uColorBlend * (1.0 - mainValue * 0.45 + (1.0 - alphaOverride) * 0.4), 0.0, 1.0));
        vec3 finalRgb = tint * uParticleColor.rgb * (0.65 + mainValue * intensity);

        // Soft filmic compression so high HDR intensity blooms warmly without harsh clipping
        finalRgb = finalRgb / (1.0 + finalRgb * 0.28);

        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
  });
}

/**
 * Procedural fallback textures matching the exact character of Piloto Studio's assets
 * if an asset takes a frame to load.
 */
export function createFallbackTextures() {
  const mkCanvasTex = (size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const mainTex = mkCanvasTex(128, (ctx, s) => {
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

  const alphaOverride = mkCanvasTex(128, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#000000');
    g.addColorStop(0.2, '#ffffff');
    g.addColorStop(0.8, '#ffffff');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  alphaOverride.wrapT = THREE.ClampToEdgeWrapping;

  const detailNoise = mkCanvasTex(128, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = Math.floor(
          (Math.sin(x * 0.14) * Math.cos(y * 0.14) * 0.5 + 0.5) * 200 + 30
        );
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
