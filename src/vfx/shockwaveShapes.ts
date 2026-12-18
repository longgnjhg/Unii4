import * as THREE from 'three';

export type ShockwaveShapeId =
  | 'fbx-polar'
  | 'flat-ring'
  | 'cone-blast'
  | 'energy-dome'
  | 'vortex-spiral'
  | 'starburst-nova';

export interface ShockwaveShapeMeta {
  id: ShockwaveShapeId;
  label: string;
  description: string;
}

export const SHOCKWAVE_SHAPES: readonly ShockwaveShapeMeta[] = [
  {
    id: 'fbx-polar',
    label: 'Polar FBX',
    description: 'Original UV_Distorted_PolarCord_InOut mesh',
  },
  {
    id: 'flat-ring',
    label: 'Ripple Ring',
    description: 'Flat polar annulus with radial wave',
  },
  {
    id: 'cone-blast',
    label: 'Shock Cone',
    description: 'Flared 3D impact funnel',
  },
  {
    id: 'energy-dome',
    label: 'Energy Dome',
    description: 'Hemispherical expanding barrier shell',
  },
  {
    id: 'vortex-spiral',
    label: 'Yin-Yang Vortex',
    description: 'Twisted spiral polar ribbon',
  },
  {
    id: 'starburst-nova',
    label: 'Starburst Nova',
    description: '8-point scalloped shockwave crown',
  },
];

/**
 * Generates polar-mapped 3D shockwave BufferGeometries lying in the XY plane
 * (matching Unity FBX orientation where Z is local height/normal).
 * u wraps 0..1 around azimuth, v runs 0..1 from inner to outer edge.
 */
export function createShockwaveShapeGeometry(shapeId: ShockwaveShapeId): THREE.BufferGeometry {
  const radialSegs = 80;
  const ringSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= ringSegs; iy++) {
    const v = iy / ringSegs;
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let x = 0;
      let y = 0;
      let z = 0;
      let uvU = u;
      const uvV = v;

      switch (shapeId) {
        case 'cone-blast': {
          const r = 0.22 + v * 0.82;
          x = cosT * r;
          y = sinT * r;
          z = v * 0.48;
          break;
        }
        case 'energy-dome': {
          const phi = 0.18 + v * (Math.PI * 0.48 - 0.18);
          const radius = 0.96;
          x = cosT * Math.sin(phi) * radius;
          y = sinT * Math.sin(phi) * radius;
          z = Math.cos(phi) * 0.68;
          break;
        }
        case 'vortex-spiral': {
          const r = 0.16 + v * 0.84;
          const twist = v * 0.85;
          const twistedTheta = theta + twist * 1.35;
          x = Math.cos(twistedTheta) * r;
          y = Math.sin(twistedTheta) * r;
          z = Math.sin(v * Math.PI) * 0.06;
          uvU = u + v * 0.45;
          break;
        }
        case 'starburst-nova': {
          const lobes = Math.cos(theta * 8);
          const r = (0.2 + v * 0.72) * (1.0 + 0.18 * v * lobes);
          x = cosT * r;
          y = sinT * r;
          z = 0.08 * v * lobes;
          break;
        }
        case 'flat-ring':
        case 'fbx-polar':
        default: {
          const r = 0.18 + v * 0.8;
          x = cosT * r;
          y = sinT * r;
          z = Math.sin(v * Math.PI * 2) * 0.025;
          break;
        }
      }

      positions.push(x, y, z);
      uvs.push(uvU, uvV);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < ringSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
