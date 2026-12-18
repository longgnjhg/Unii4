import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VFX_PARAMS,
  ORIGINAL_UNITY_PARAMS,
  evaluateHermiteCurve,
  evaluateUnityAlpha,
  SIZE_OVER_LIFETIME_CURVE,
} from '../src/vfx/unityCurves';
import { getExportArtifact } from '../src/vfx/exportGenerators';

test('ORIGINAL_UNITY_PARAMS preserves exact untouched Unity material & prefab defaults', () => {
  assert.equal(ORIGINAL_UNITY_PARAMS.presetId, 'unity-original');
  assert.equal(ORIGINAL_UNITY_PARAMS.shapeId, 'fbx-polar');
  assert.equal(ORIGINAL_UNITY_PARAMS.distortionIntensity, 2.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.erosionMultiplier, 1.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.vSpeed, -1.2);
  assert.equal(ORIGINAL_UNITY_PARAMS.intensityScale, 10.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.simulationSpeed, 1.5);
  assert.equal(ORIGINAL_UNITY_PARAMS.emissionRate, 1.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.lifetime, 5.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.baseScale, 3.0);
  assert.equal(ORIGINAL_UNITY_PARAMS.alignment, 'unity');
});

test('DEFAULT_VFX_PARAMS keeps live studio preview defaults separate from ORIGINAL_UNITY_PARAMS', () => {
  assert.equal(DEFAULT_VFX_PARAMS.distortionIntensity, 2.2);
  assert.equal(DEFAULT_VFX_PARAMS.erosionMultiplier, 0.6);
  assert.equal(DEFAULT_VFX_PARAMS.vSpeed, -0.1);
  assert.equal(DEFAULT_VFX_PARAMS.alignment, 'ground');
});

test('Unity curve evaluators return expected boundary and midpoint values', () => {
  assert.ok(Math.abs(evaluateHermiteCurve(SIZE_OVER_LIFETIME_CURVE, 0) - 0.7860309) < 1e-6);
  assert.ok(Math.abs(evaluateHermiteCurve(SIZE_OVER_LIFETIME_CURVE, 1) - 1.0) < 1e-6);
  assert.equal(evaluateUnityAlpha(0), 0);
  assert.ok(evaluateUnityAlpha(30388 / 65535) > 0.99);
  assert.equal(evaluateUnityAlpha(1), 0);
});

test('getExportArtifact serializes ORIGINAL_UNITY_PARAMS across TS, HTML, and JSON exports', () => {
  const jsonArtifact = getExportArtifact('json-spec', ORIGINAL_UNITY_PARAMS);
  const parsed = JSON.parse(jsonArtifact.content);
  assert.equal(parsed.parameters.presetId, 'unity-original');
  assert.equal(parsed.parameters.shapeId, 'fbx-polar');
  assert.equal(parsed.parameters.alignment, 'unity');
  assert.equal(parsed.parameters.shader.distortionIntensity, 2.0);
  assert.equal(parsed.parameters.shader.erosionMultiplier, 1.0);
  assert.equal(parsed.parameters.shader.vSpeed, -1.2);

  const tsArtifact = getExportArtifact('threejs-ts', ORIGINAL_UNITY_PARAMS);
  assert.match(tsArtifact.content, /"distortionIntensity":\s*2/);
  assert.match(tsArtifact.content, /"erosionMultiplier":\s*1/);
  assert.match(tsArtifact.content, /"vSpeed":\s*-1\.2/);
  assert.match(tsArtifact.content, /"alignment":\s*"unity"/);

  const htmlArtifact = getExportArtifact('html-embed', ORIGINAL_UNITY_PARAMS);
  assert.match(htmlArtifact.content, /"distortionIntensity":\s*2/);
  assert.match(htmlArtifact.content, /"vSpeed":\s*-1\.2/);
  assert.match(htmlArtifact.content, /"alignment":\s*"unity"/);
});
